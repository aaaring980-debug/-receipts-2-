/*
 * ocr.js — reads text out of pictures (Tesseract.js) and PDFs (pdf.js).
 * Both libraries load from a CDN the first time they're needed, so the page stays fast.
 * Everything happens in the browser: pictures are never uploaded.
 */
(function () {
  "use strict";

  const CDN = "https://cdn.jsdelivr.net/npm/";
  const URLS = {
    tesseract: CDN + "tesseract.js@5.1.1/dist/tesseract.min.js",
    tessWorker: CDN + "tesseract.js@5.1.1/dist/worker.min.js",
    tessCore: CDN + "tesseract.js-core@5.1.1",
    pdf: CDN + "pdfjs-dist@3.11.174/build/pdf.min.js",
    pdfWorker: CDN + "pdfjs-dist@3.11.174/build/pdf.worker.min.js",
  };

  const LOAD_ERROR = "Couldn't load the text-reading tool. Check your internet connection and try again.";

  // ---------- script loading ----------
  const loaded = {};
  function loadScript(url) {
    if (!loaded[url]) {
      loaded[url] = new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = url;
        s.onload = resolve;
        s.onerror = () => { delete loaded[url]; reject(new Error(LOAD_ERROR)); };
        document.head.appendChild(s);
      });
    }
    return loaded[url];
  }

  // ---------- receipt languages ----------
  // Each choice loads that language's reading pack (plus English, for numbers and English words).
  // Codes are Tesseract language codes; packs download from the CDN the first time (about 2–15 MB each).
  const LANGUAGES = [
    ["eng", "English (and other Latin-alphabet receipts)"],
    ["spa", "Spanish (Spain, Mexico, Latin America)"], ["por", "Portuguese (Portugal, Brazil)"],
    ["fra", "French"], ["deu", "German"], ["ita", "Italian"], ["pol", "Polish"], ["nld", "Dutch / Flemish"],
    ["cat", "Catalan"], ["eus", "Basque"], ["glg", "Galician"], ["ltz", "Luxembourgish"],
    ["gle", "Irish"], ["cym", "Welsh"], ["mlt", "Maltese"],
    ["dan", "Danish"], ["swe", "Swedish"], ["nor", "Norwegian"], ["fin", "Finnish"], ["isl", "Icelandic"],
    ["est", "Estonian"], ["lav", "Latvian"], ["lit", "Lithuanian"],
    ["ces", "Czech"], ["slk", "Slovak"], ["hun", "Hungarian"], ["ron", "Romanian"], ["slv", "Slovenian"],
    ["hrv", "Croatian"], ["bos", "Bosnian"], ["srp_latn", "Serbian (Latin)"], ["srp", "Serbian (Cyrillic)"],
    ["mkd", "Macedonian"], ["sqi", "Albanian"], ["bul", "Bulgarian"], ["ell", "Greek"], ["tur", "Turkish"],
    ["rus", "Russian"], ["ukr", "Ukrainian"], ["bel", "Belarusian"],
    ["tha", "Thai"], ["hin", "Hindi"], ["chi_sim", "Chinese (Simplified)"], ["chi_tra", "Chinese (Traditional)"],
    ["jpn", "Japanese"], ["kor", "Korean"], ["vie", "Vietnamese"],
  ];
  const tessLangs = (code) => (!code || code === "eng" ? "eng" : code + "+eng");

  // ---------- Tesseract (one shared worker, one job at a time) ----------
  let workerPromise = null;
  let workerLangs = null;
  let progressCallback = null;

  function getWorker(langs) {
    if (workerPromise && workerLangs !== langs) {
      // Switching language: close the old reader and start one with the new pack.
      const old = workerPromise;
      workerPromise = null;
      old.then((w) => w.terminate()).catch(() => {});
    }
    if (!workerPromise) {
      workerLangs = langs;
      workerPromise = (async () => {
        await loadScript(URLS.tesseract);
        const worker = await window.Tesseract.createWorker(langs.split("+"), 1, {
          workerPath: URLS.tessWorker,
          corePath: URLS.tessCore,
          // No langPath: each language pack loads from cdn.jsdelivr.net/npm/@tesseract.js-data/<code>.
          logger: (m) => {
            if (progressCallback && m.status === "recognizing text") progressCallback(m.progress);
          },
        });
        await worker.setParameters({ preserve_interword_spaces: "1" });
        return worker;
      })();
      workerPromise.catch(() => { workerPromise = null; });
    }
    return workerPromise;
  }

  // Page-segmentation modes: 6 = one uniform block (keeps "item ..... price" rows together),
  // 4 = a single column of variable-size text (better for some narrow/messy receipts).
  let queue = Promise.resolve();
  function recognizeOnce(canvas, onProgress, psm, lang) {
    const job = queue.then(async () => {
      let worker;
      try { worker = await getWorker(tessLangs(lang)); } catch (e) { throw new Error(LOAD_ERROR); }
      progressCallback = onProgress || null;
      try {
        await worker.setParameters({ tessedit_pageseg_mode: String(psm) });
        const { data } = await worker.recognize(canvas);
        return { text: data.text || "", confidence: data.confidence, fromImage: true };
      } finally {
        progressCallback = null;
      }
    });
    queue = job.catch(() => {});
    return job;
  }

  // ---------- picture clean-up ----------
  // Finds the receipt paper in a photo (bright, colourless areas) and returns one strip per receipt,
  // so two receipts photographed side by side are read separately, and the table/background is cut off.
  function findReceiptStrips(canvas) {
    const W = canvas.width, H = canvas.height;
    const data = canvas.getContext("2d").getImageData(0, 0, W, H).data;
    const paper = new Float32Array(W);
    let rows = 0;
    for (let y = 0; y < H; y += 3) {
      rows++;
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4, r = data[i], g = data[i + 1], b = data[i + 2];
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        const sat = max ? ((max - min) * 255) / max : 0;
        if (max > 120 && sat < 60) paper[x]++;
      }
    }
    const strips = [];
    let start = -1;
    for (let x = 0; x <= W; x++) {
      const on = x < W && paper[x] / rows > 0.5;
      if (on && start < 0) start = x;
      if (!on && start >= 0) { if (x - start > W * 0.15) strips.push([start, x]); start = -1; }
    }
    if (!strips.length) return [[0, W]];
    // Trim ragged paper edges a little.
    return strips.map(([a, b]) => { const pad = Math.round((b - a) * 0.015); return [a + pad, b - pad]; });
  }

  // Turns a strip into crisp black-on-white text (adaptive threshold), which handles
  // grey paper, shadows, uneven light and the stripes you get photographing a screen.
  function cleanStrip(canvas, x0, x1, blockFraction, C) {
    const W = x1 - x0, H = canvas.height;
    const src = canvas.getContext("2d").getImageData(x0, 0, W, H).data;
    const gray = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) gray[i] = 0.299 * src[i * 4] + 0.587 * src[i * 4 + 1] + 0.114 * src[i * 4 + 2];

    // 5x5 Gaussian blur (separable 1-4-6-4-1).
    const k = [1, 4, 6, 4, 1], tmp = new Float32Array(W * H), blur = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let s = 0;
      for (let j = -2; j <= 2; j++) s += k[j + 2] * gray[y * W + Math.min(W - 1, Math.max(0, x + j))];
      tmp[y * W + x] = s / 16;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let s = 0;
      for (let j = -2; j <= 2; j++) s += k[j + 2] * tmp[Math.min(H - 1, Math.max(0, y + j)) * W + x];
      blur[y * W + x] = s / 16;
    }

    // Integral image for fast local averages.
    const integ = new Float64Array((W + 1) * (H + 1));
    for (let y = 1; y <= H; y++) {
      let row = 0;
      for (let x = 1; x <= W; x++) {
        row += blur[(y - 1) * W + (x - 1)];
        integ[y * (W + 1) + x] = integ[(y - 1) * (W + 1) + x] + row;
      }
    }
    const half = Math.max(7, Math.round((W * blockFraction) / 2));
    const out = document.createElement("canvas");
    out.width = W;
    out.height = H;
    const octx = out.getContext("2d");
    const img = octx.createImageData(W, H);
    for (let y = 0; y < H; y++) {
      const ya = Math.max(0, y - half), yb = Math.min(H, y + half + 1);
      for (let x = 0; x < W; x++) {
        const xa = Math.max(0, x - half), xb = Math.min(W, x + half + 1);
        const sum = integ[yb * (W + 1) + xb] - integ[ya * (W + 1) + xb] - integ[yb * (W + 1) + xa] + integ[ya * (W + 1) + xa];
        const mean = sum / ((xb - xa) * (yb - ya));
        const v = blur[y * W + x] > mean - C ? 255 : 0;
        const o = (y * W + x) * 4;
        img.data[o] = img.data[o + 1] = img.data[o + 2] = v;
        img.data[o + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);
    return out;
  }

  function plainStrip(canvas, x0, x1) {
    const out = document.createElement("canvas");
    out.width = x1 - x0;
    out.height = canvas.height;
    const ctx = out.getContext("2d");
    ctx.filter = "grayscale(1) contrast(1.4)";
    ctx.drawImage(canvas, x0, 0, x1 - x0, canvas.height, 0, 0, x1 - x0, canvas.height);
    return out;
  }

  const score = (text) => (window.ReceiptParser ? window.ReceiptParser.readingScore(text) : 0);

  // Ways to read each strip, best first. The first one whose numbers add up wins.
  const ATTEMPTS = [
    { clean: (c, a, b) => cleanStrip(c, a, b, 0.035, 15), psm: 6 },
    { clean: (c, a, b) => cleanStrip(c, a, b, 0.035, 15), psm: 4 },
    { clean: (c, a, b) => cleanStrip(c, a, b, 0.055, 25), psm: 6 },
    { clean: (c, a, b) => cleanStrip(c, a, b, 0.055, 25), psm: 4 },
    { clean: (c, a, b) => plainStrip(c, a, b), psm: 6 },
    { clean: (c, a, b) => plainStrip(c, a, b), psm: 4 },
  ];

  async function recognize(canvas, onProgress, lang) {
    const strips = findReceiptStrips(canvas);
    const total = strips.length * ATTEMPTS.length;
    let done = 0;
    const texts = [];
    let confSum = 0, confWeight = 0;
    for (const [a, b] of strips) {
      let best = null;
      const readings = [];
      for (const attempt of ATTEMPTS) {
        const res = await recognizeOnce(attempt.clean(canvas, a, b), (p) => onProgress && onProgress((done + p) / total), attempt.psm, lang);
        done++;
        res.score = score(res.text);
        readings.push(res.text);
        if (!best || res.score > best.score) best = res;
        if (best.score >= 20) break; // numbers add up: good enough
      }
      done = Math.ceil(done / ATTEMPTS.length) * ATTEMPTS.length;
      // Compare all the readings line by line to fix misread prices and drink names.
      texts.push(readings.length > 1 && window.ReceiptParser ? window.ReceiptParser.combineReadings(readings) : best.text);
      const weight = Math.max(1, best.text.trim().length);
      confSum += best.confidence * weight;
      confWeight += weight;
    }
    if (onProgress) onProgress(1);
    return { text: texts.join("\n\n"), confidence: confSum / confWeight, fromImage: true };
  }

  // ---------- images ----------
  async function fileToCanvas(file) {
    let bitmap;
    try {
      bitmap = await createImageBitmap(file);
    } catch (e) {
      throw new Error("This picture couldn't be opened. Try a screenshot, JPG or PNG (iPhone HEIC photos may not work in every browser).");
    }
    if (bitmap.width < 50 || bitmap.height < 50) throw new Error("This picture is too small to read.");

    // Scale small pictures up and huge ones down: Tesseract reads best around 1,200–2,000 px wide.
    let scale = 1;
    if (bitmap.width < 1200) scale = 1200 / bitmap.width;
    if (bitmap.width * scale > 2000) scale = 2000 / bitmap.width;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d", { willReadFrequently: true }).drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const thumb = makeThumb(bitmap);
    if (bitmap.close) bitmap.close();
    return { canvas, thumb };
  }

  function makeThumb(source) {
    const w = 120;
    const h = Math.max(1, Math.round((source.height / source.width) * w));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = Math.min(h, 240);
    c.getContext("2d").drawImage(source, 0, 0, w, h);
    return c.toDataURL("image/jpeg", 0.7);
  }

  // ---------- PDFs ----------
  // Rebuilds lines from a PDF's text layer (e-receipts usually have one, so no OCR needed).
  function linesFromTextContent(items) {
    const rows = [];
    items.forEach((it) => {
      if (!it.str || !it.str.trim()) return;
      const y = it.transform[5];
      let row = rows.find((r) => Math.abs(r.y - y) < 3);
      if (!row) { row = { y, parts: [] }; rows.push(row); }
      row.parts.push({ x: it.transform[4], w: it.width || 0, s: it.str, size: Math.hypot(it.transform[0], it.transform[1]) || 10 });
    });
    rows.sort((a, b) => b.y - a.y);
    return rows.map((r) => {
      r.parts.sort((a, b) => a.x - b.x);
      let out = "", end = null;
      r.parts.forEach((p) => {
        // A wide gap (like between an item and its price) becomes several spaces; a normal gap one space.
        if (end != null) out += p.x - end > p.size * 1.5 ? "   " : p.x - end > p.size * 0.1 ? " " : "";
        out += p.s;
        end = p.x + p.w;
      });
      return out;
    }).join("\n");
  }

  async function pdfToPages(file, lang) {
    try { await loadScript(URLS.pdf); } catch (e) { throw new Error("Couldn't load the PDF reader. Check your internet connection and try again."); }
    const pdfjs = window.pdfjsLib;
    pdfjs.GlobalWorkerOptions.workerSrc = URLS.pdfWorker;
    let pdf;
    try {
      pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    } catch (e) {
      throw new Error("This PDF couldn't be opened. It may be damaged or password-protected.");
    }
    const pages = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const text = linesFromTextContent((await page.getTextContent()).items);
      const viewport = page.getViewport({ scale: 2 });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
      const thumb = makeThumb(canvas);
      const hasTextLayer = /\d[.,]\d{2}/.test(text);
      pages.push({
        name: `${file.name || "PDF"} – page ${n}`,
        thumb,
        run: hasTextLayer
          ? async () => ({ text, confidence: null, fromImage: false })
          : (onProgress) => recognize(canvas, onProgress, lang),
      });
    }
    return pages;
  }

  /**
   * expand(file) -> Promise<[{ name, thumb, run(onProgress) -> Promise<{text, confidence, fromImage}> }]>
   * One entry per picture, or one per PDF page.
   */
  async function expand(file, lang) {
    const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name || "");
    if (isPdf) return pdfToPages(file, lang);
    if (file.type && !file.type.startsWith("image/")) {
      throw new Error(`"${file.name}" isn't a picture or PDF.`);
    }
    const { canvas, thumb } = await fileToCanvas(file);
    return [{
      name: file.name && file.name !== "image.png" ? file.name : "Pasted picture",
      thumb,
      run: (onProgress) => recognize(canvas, onProgress, lang),
    }];
  }

  window.ReceiptOCR = { expand, recognize, URLS, LANGUAGES };
})();
