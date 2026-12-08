/*
 * ai.js — optional built-in AI that runs entirely inside the browser (no AI company, nothing sent anywhere).
 *
 * It uses WebLLM (https://github.com/mlc-ai/web-llm) to run an open-source language model, Qwen 2.5,
 * on this computer's graphics chip (WebGPU). The first time it's turned on, the model is downloaded
 * from Hugging Face (an open-source model library) and kept in the browser's storage for next time.
 * Receipts are never sent anywhere: only the model files are downloaded.
 *
 * The AI is only asked about items the word list in drinks.js doesn't recognise.
 */
(function () {
  "use strict";

  const WEBLLM_URL = "https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm";
  const MODELS = [
    { id: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC", label: "Standard: about 1 GB download, most computers" },
    { id: "Qwen2.5-3B-Instruct-q4f16_1-MLC", label: "Smarter: about 2 GB download, needs a stronger computer" },
  ];

  let engine = null;
  let loading = null;
  let loadedModel = null;

  // Can this browser run it? (Needs WebGPU: recent Chrome or Edge on a computer.)
  async function supported() {
    if (!("gpu" in navigator)) {
      return { ok: false, reason: "This browser can't run the built-in AI. It needs WebGPU, which recent Chrome or Edge on a computer have." };
    }
    try {
      const adapter = await navigator.gpu.requestAdapter();
      if (!adapter) return { ok: false, reason: "This computer's graphics chip isn't available to the browser, so the built-in AI can't run here." };
    } catch (e) {
      return { ok: false, reason: "The built-in AI couldn't start on this computer's graphics chip." };
    }
    return { ok: true };
  }

  // Downloads (first time) and starts the model. onProgress(fraction 0–1, text).
  function load(modelId, onProgress) {
    if (engine && loadedModel === modelId) return Promise.resolve(engine);
    if (loading && loading.modelId === modelId) return loading.promise;
    const promise = (async () => {
      const check = await supported();
      if (!check.ok) throw new Error(check.reason);
      let webllm;
      try {
        webllm = await import(WEBLLM_URL);
      } catch (e) {
        throw new Error("Couldn't download the built-in AI program. Check your internet connection and try again.");
      }
      if (engine) { try { await engine.unload(); } catch (e) { /* ignore */ } engine = null; }
      const e = await webllm.CreateMLCEngine(modelId, {
        initProgressCallback: (r) => onProgress && onProgress(r.progress || 0, r.text || ""),
      });
      engine = e;
      loadedModel = modelId;
      return e;
    })();
    loading = { modelId, promise };
    promise.catch(() => {}).finally(() => { if (loading && loading.promise === promise) loading = null; });
    return promise;
  }

  async function isDownloaded(modelId) {
    try {
      const webllm = await import(WEBLLM_URL);
      return await webllm.hasModelInCache(modelId);
    } catch (e) {
      return false;
    }
  }

  const SYSTEM = [
    "You check restaurant, bar and shop receipts for alcohol charges, for expense claims.",
    "Receipts can be in any language or script and use brand names, abbreviations, slang or typos from text recognition.",
    "For each numbered line, decide if it is an ALCOHOLIC DRINK (beer, wine, cider, spirits, cocktails, sake, soju, liquor, a bottle/glass/pint of something alcoholic).",
    "Clues: beer/wine/spirit brands and breweries, cocktail names, grape varieties, drink sizes (oz, ml, cl, pint, glass, bottle, peg, jug), the venue, and nearby items.",
    "Food, soft drinks, coffee, tea, juice, water, mocktails, 'non-alcoholic'/'0.0' drinks, fees and discounts are NOT alcohol.",
    "Dishes cooked with alcohol (beer-battered fish, vodka pasta, rum cake) are food, NOT alcohol.",
    "Answer \"a\" for alcohol, \"n\" for not alcohol, or \"u\" only if you truly cannot tell. Give a reason of at most 6 English words.",
    "Reply with JSON only.",
  ].join(" ");

  const SCHEMA = JSON.stringify({
    type: "object",
    properties: {
      items: {
        type: "array",
        items: {
          type: "object",
          properties: { n: { type: "integer" }, v: { type: "string", enum: ["a", "n", "u"] }, why: { type: "string" } },
          required: ["n", "v", "why"],
        },
      },
    },
    required: ["items"],
  });

  /**
   * classify(names, context) -> Promise<[{ status: "alcohol"|"food"|"unsure", reason }]>, same order as names.
   * names: item names to decide. context: { venue, others: names of the receipt's other items }.
   */
  async function classify(names, context) {
    if (!engine) throw new Error("The built-in AI isn't turned on.");
    const out = [];
    for (let start = 0; start < names.length; start += 20) {
      const chunk = names.slice(start, start + 20);
      const prompt =
        (context && context.venue ? `Venue / receipt header: ${context.venue}\n` : "") +
        (context && context.others && context.others.length ? `Other items on the same receipt (for context): ${context.others.slice(0, 30).join("; ")}\n` : "") +
        `Lines to decide:\n${chunk.map((n, i) => `${i + 1}. ${n}`).join("\n")}\n\n` +
        `Return {"items":[{"n":1,"v":"a|n|u","why":"..."}, ...]} with one entry for each of the ${chunk.length} lines.`;
      const reply = await engine.chat.completions.create({
        messages: [{ role: "system", content: SYSTEM }, { role: "user", content: prompt }],
        temperature: 0,
        max_tokens: 60 + chunk.length * 40,
        response_format: { type: "json_object", schema: SCHEMA },
      });
      let parsed = [];
      try {
        parsed = JSON.parse(reply.choices[0].message.content).items || [];
      } catch (e) {
        parsed = [];
      }
      chunk.forEach((_, i) => {
        const hit = parsed.find((p) => Number(p.n) === i + 1);
        const why = hit && hit.why ? String(hit.why).slice(0, 60) : "";
        if (!hit || hit.v === "u") out.push({ status: "unsure", reason: why ? `AI unsure: ${why}` : "AI couldn't tell" });
        else out.push({ status: hit.v === "a" ? "alcohol" : "food", reason: `AI: ${why || (hit.v === "a" ? "alcoholic drink" : "not alcohol")}` });
      });
    }
    return out;
  }

  window.ReceiptAI = {
    MODELS,
    supported,
    load,
    isDownloaded,
    classify,
    isReady: () => !!engine,
    loadedModel: () => loadedModel,
    // For automatic tests only: plug in a stand-in engine with the same chat.completions.create shape.
    useEngineForTesting: (e, id) => { engine = e; loadedModel = id || "test"; },
  };
})();
