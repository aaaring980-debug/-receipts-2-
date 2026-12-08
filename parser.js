/*
 * parser.js — turns pasted receipt text into structured data.
 * Works in the browser (window.ReceiptParser) and in Node (require) so it can be tested.
 *
 * Edit ALCOHOL_KEYWORDS / NOT_ALCOHOL_KEYWORDS below to tune what gets auto-detected.
 */
(function (root) {
  "use strict";

  // Word lists live in drinks.js so they're easy to edit.
  const D = typeof module !== "undefined" && module.exports ? require("./drinks.js") : root.ReceiptDrinks;
  const ALCOHOL_KEYWORDS = D.ALCOHOL;
  const NOT_ALCOHOL_KEYWORDS = D.FOOD.concat(D.SOFT_DRINKS); // kept for older code that reads it

  // ---------- text matching in any language ----------
  // Lower-case and drop accents on Latin/Greek/Cyrillic letters, so "Bière" = "biere", "Wódka" = "wodka".
  function norm(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/ł/g, "l").replace(/ß/g, "ss").replace(/ø/g, "o").replace(/æ/g, "ae").replace(/œ/g, "oe")
      .replace(/đ/g, "d").replace(/ı/g, "i").replace(/[’‘`´]/g, "'").normalize("NFC");
  }
  // Thai, Chinese, Japanese and Korean don't put spaces between words, so match those anywhere.
  const NO_SPACE_SCRIPT = /[฀-๿぀-ヿ㐀-鿿가-힯ᄀ-ᇿ豈-﫿]/;
  const LETTER = "[\\p{L}\\p{M}\\p{N}]";
  const wordRe = {};

  function escapeRe(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function hasWord(text, word) {
    const w = norm(word);
    if (!w) return false;
    if (NO_SPACE_SCRIPT.test(w)) return norm(text).includes(w);
    if (!wordRe[w]) wordRe[w] = new RegExp(`(?<!${LETTER})${escapeRe(w)}(?!${LETTER})`, "u");
    return wordRe[w].test(norm(text));
  }

  // Edit distance between two short strings (how many letters differ).
  function distance(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 99;
    const d = [];
    for (let i = 0; i <= a.length; i++) { d[i] = [i]; }
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++)
      for (let j = 1; j <= b.length; j++)
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }

  const tokens = (s) => norm(s).split(/[^\p{L}\p{M}\p{N}'&]+/u).filter(Boolean);

  // Matches a keyword exactly, or with one wrong letter for longer Latin-alphabet words
  // ("Wieat" = "wheat"), so text read from blurry pictures still matches.
  const FUZZY_OK = new Set(D.FUZZY.map(norm));

  function matches(name, keyword, fuzzy) {
    if (hasWord(name, keyword)) return true;
    if (fuzzy === false || (fuzzy !== true && !FUZZY_OK.has(norm(keyword)))) return false;
    const kw = tokens(keyword), words = tokens(name);
    if (!kw.length || !words.length || !/^[a-z0-9' &]+$/.test(kw.join(" "))) return false;
    if (kw.length === 1) return kw[0].length >= 5 && words.some((w) => w.length >= 4 && w[0] === kw[0][0] && distance(w, kw[0]) <= 1);
    // Several words (e.g. a remembered item name): allow about one wrong letter in five.
    const phrase = kw.join(" ");
    for (let i = 0; i + kw.length <= words.length; i++) {
      const window = words.slice(i, i + kw.length).join(" ");
      if (distance(window, phrase) <= Math.max(1, Math.floor(phrase.length / 5))) return true;
    }
    return false;
  }

  // Drink sizes: "6oz", "9 oz", "330ml", "50cl", "0.5L", "1/2 l", "30 ml peg" (and misreads like "60z", "Gaz").
  function hasDrinkSize(name) {
    const first = tokens(name).slice(0, 2);
    if (first.some((t) => /^\d{1,2}\s?(oz|0z|o2|02)$/.test(t) || (/^[0-9gqbs§][a-z0-9]{0,2}z$/.test(t) && t.length <= 4))) return true;
    return /(^|[^\p{L}\p{N}])(\d{1,2}\s?oz|\d{2,4}\s?ml|\d{1,3}\s?cl|0[.,]\d{1,2}\s?l|1\/2\s?l|\d[.,]?\d?\s?ltr?)(?![\p{L}])/iu.test(norm(name));
  }

  const firstMatch = (name, list, fuzzy) => list.find((w) => w && matches(name, w, fuzzy));

  /**
   * classifyItem(name, extraKeywords, extraExclusions) -> { status: "alcohol"|"food"|"unknown", reason }
   * Order: your own corrections, then "non-alcoholic" markers, then food, then alcohol, then soft drinks.
   */
  function classifyItem(name, extraKeywords, extraExclusions) {
    let w;
    if ((w = firstMatch(name, extraExclusions || [], true))) return { status: "food", reason: `you said "${w}" isn't alcohol` };
    if ((w = firstMatch(name, extraKeywords || [], true))) return { status: "alcohol", reason: `you said "${w}" is alcohol` };
    if ((w = firstMatch(name, D.NON_ALCOHOLIC, false))) return { status: "food", reason: `"${w}" means no alcohol` };
    if ((w = firstMatch(name, D.FOOD))) return { status: "food", reason: `food word: "${w}"` };
    if ((w = firstMatch(name, ALCOHOL_KEYWORDS))) return { status: "alcohol", reason: `drink word: "${w}"` };
    if (hasDrinkSize(name)) return { status: "alcohol", reason: "drink size (oz/ml/cl)" };
    if ((w = firstMatch(name, D.SOFT_DRINKS, false))) return { status: "food", reason: `soft drink: "${w}"` };
    return { status: "unknown", reason: "not in the word list" };
  }

  function isAlcohol(name, extraKeywords, extraExclusions) {
    return classifyItem(name, extraKeywords, extraExclusions).status === "alcohol";
  }

  // ---------- prices ----------
  // Currency signs/codes that can sit before or after a price.
  const CUR = "(?:[$€£¥₹฿₩₱₽₺₴₫]|rs\\.?|inr|zł|zl|pln|eur|mxn|usd|cad|thb|jpy|krw|kč|kc|czk|ft|huf|lei|ron|kn|kr|sek|nok|dkk|chf|руб\\.?|грн|лв|jmd|j\\$|円|원|元|บาท)";
  // A number: 1,234.56 / 1.234,56 / 1 234,56 / 1,23,456.00 (India) / 12.50 / 12,50 / 1200
  const NUM = "(\\d{1,3}(?:,\\d{2})+,\\d{3}|\\d{1,3}(?:[.,\\u00a0\\u202f' ]\\d{3})+|\\d+)(?:[.,](\\d{2}))?";
  const TAIL = "\\s*(?:[A-Za-z]{1,3}|[*#©®])?\\s*$";
  const PRICE_END = new RegExp(`(-)?\\(?\\s*(?:(?<!\\p{L})${CUR})?\\s*${NUM}\\)?\\s*${CUR}?${TAIL}`, "iu");
  const PRICE_ONLY = new RegExp(`^\\s*(-)?\\(?\\s*${CUR}?\\s*${NUM}\\)?\\s*${CUR}?${TAIL}`, "iu");
  const HAS_CUR = new RegExp(CUR, "iu");

  /**
   * findPrice(line, allowWhole) -> { amount, index } or null.
   * Prices normally need 2 decimals ("12.50", "12,50"). With allowWhole (receipts in yen, won, etc.)
   * whole numbers like "1,200" or "¥800" count too.
   */
  function findPrice(line, allowWhole) {
    const m = line.match(PRICE_END);
    if (!m) return null;
    let whole = m[2];
    const cents = m[3];
    const lead = m[0].length - m[0].trimStart().length;
    let index = m.index + lead;
    // Space-grouped thousands ("1 234,56") only count with a decimal comma; otherwise
    // "Wings 10 120.00" would be read as 10,120.00. Keep just the last group then.
    if (/[\s  ']/.test(whole)) {
      const decimalComma = cents != null && line.charAt(m.index + m[0].lastIndexOf(cents) - 1) === ",";
      if (!decimalComma) {
        const kept = whole.split(/[\s  ']/).pop();
        index = m.index + m[0].lastIndexOf(kept, m[0].lastIndexOf(whole) + whole.length);
        const pre = line.slice(0, index).match(new RegExp(`${CUR}\\s*$`, "iu"));
        if (pre) index -= pre[0].length;
        whole = kept;
      }
    }
    if (cents == null && !allowWhole && !/[¥₩円원]/.test(m[0])) return null;
    let amount = parseFloat(whole.replace(/[^\d]/g, "") + (cents != null ? "." + cents : ""));
    if (cents == null && amount < 10) return null; // a lone small number is a quantity or code, not a price
    if (m[1] || /^\s*\(.*\)/.test(line.slice(index))) amount = -amount;
    return { amount, index };
  }

  // ---------- what kind of line is it? (many languages) ----------
  function wordsRe(list) {
    const spaced = list.filter((w) => !NO_SPACE_SCRIPT.test(w));
    const unspaced = list.filter((w) => NO_SPACE_SCRIPT.test(w));
    const re = new RegExp(`(?<!${LETTER})(?:${spaced.join("|")})(?!${LETTER})`, "iu");
    return (t) => re.test(t) || unspaced.some((w) => t.includes(w));
  }
  const IS_PAYMENT = wordsRe([
    "visa", "mastercard", "master card", "amex", "american express", "debit", "credit", "cash", "change", "card",
    "payment", "paid", "tender", "interac", "auth", "approved", "approval", "chip", "contactless",
    "efectivo", "tarjeta", "pago", "pagado", "cambio", "vuelto", "carte", "especes", "rendu", "monnaie",
    "karte", "ec-karte", "kreditkarte", "bezahlt", "ruckgeld", "gegeben", "bar gegeben", "gegeben bar", "ec cash", "gotowka", "karta", "reszta", "platnosc",
    "contanti", "carta", "resto", "pagamento", "dinheiro", "cartao", "troco", "pinnen", "contant",
    "наличные", "сдача", "карта", "оплата", "готівка", "μετρητα", "καρτα", "nakit", "kart", "para ustu",
    "เงินสด", "เงินทอน", "บัตร", "現金", "お釣り", "釣銭", "お預り", "クレジット", "现金", "找零", "刷卡", "현금", "거스름돈", "카드",
    "नकद", "कार्ड", "upi", "paytm", "gpay", "phonepe",
  ]);
  const IS_META = wordsRe([
    "table", "tbl", "guest", "guests", "pax", "covers", "cust", "server", "cashier", "check", "chk", "trans", "ref",
    "invoice", "receipt", "order", "ticket", "folio", "bill no", "tel", "phone", "fax", "date", "time", "gstin",
    "fssai", "rfc", "nif", "cif", "nip", "vat no", "vat reg", "tax id", "abn", "mesa", "comensales", "mesero",
    "camarero", "fecha", "hora", "factura", "tisch", "datum", "uhrzeit", "rechnung", "bon", "tavolo", "coperti",
    "data", "ora", "scontrino", "stolik", "stol", "kelner", "paragon", "rachunek", "godz", "couverts", "serveur",
    "heure", "facture", "sprzedaz opodatkowana", "sprzed\\. opod\\.", "opodatkowana", "nr sys", "kasa", "สาขา", "โต๊ะ", "ใบเสร็จ", "伝票", "テーブル", "卓", "桌", "台号", "테이블", "दिनांक", "बिल",
  ]);
  const IS_SUBTOTAL = wordsRe([
    "sub\\s*-?\\s*total", "net\\s*total", "food\\s*&?\\s*bev(?:erage)?\\s*total", "subtotal", "sous[-\\s]total",
    "zwischensumme", "zwischensume", "totale parziale", "subtotale", "imponibile", "base imponible", "importe neto",
    "suma czesciowa", "subtotaal", "netto", "netto summe", "valor parcial", "промежуточный итог", "μερικο συνολο",
    "ara toplam", "小計", "小计", "소계", "ยอดรวมย่อย", "उप योग", "उपयोग",
  ]);
  const IS_TIP = wordsRe([
    "tip", "tips", "gratu\\w*", "grat", "g?r?atu[il1]ty", "service charge", "service chg", "svc chg", "service fee",
    "sc", "propina", "propinas", "servicio", "cargo por servicio", "pourboire", "service compris", "trinkgeld",
    "bedienung", "mancia", "servizio", "napiwek", "serwis", "oplata serwisowa", "gorjeta", "taxa de servico",
    "fooi", "drikkepenge", "dricks", "drikkepenger", "чаевые", "обслуживание", "φιλοδωρημα", "bahsis", "servis",
    "ค่าบริการ", "サービス料", "服务费", "봉사료", "सेवा शुल्क",
  ]);
  const IS_TAX = wordsRe([
    "tax", "taxes", "[gbhpqs6][s5]t", "vat", "sales tax", "liquor tax", "cgst", "sgst", "igst", "utgst", "cess",
    "service tax", "gct", "iva", "i\\.v\\.a\\.?", "ieps", "impuesto", "impuestos", "tva", "taxe", "mwst", "mws?t\\.?",
    "ust", "umsatzsteuer", "ptu", "podatek", "btw", "moms", "mva", "alv", "dph", "afa", "dds", "kdv", "fpa", "φπα",
    "ндс", "пдв", "ддс", "imposto", "ภาษี", "ภาษีมูลค่าเพิ่ม", "消費税", "税", "税金", "增值税", "부가세", "세금", "कर",
  ]);
  const IS_TOTAL = wordsRe([
    "total", "totals", "amount", "amt", "balance", "grand total", "importe", "a pagar", "total a pagar", "montant",
    "a payer", "net a payer", "gesamt", "summe", "zu zahlen", "betrag", "totale", "da pagare", "razem", "suma",
    "do zaplaty", "totaal", "te betalen", "celkem", "celkom", "osszesen", "итого", "всего", "к оплате", "разом",
    "συνολο", "toplam", "รวม", "รวมทั้งสิ้น", "ยอดรวม", "ยอดชำระ", "合計", "合计", "总计", "총액", "합계", "कुल", "कुल योग",
  ]);
  const IS_DISCOUNT = wordsRe([
    "discount", "promo", "coupon", "comp", "void", "descuento", "remise", "rabatt", "sconto", "rabat", "upust",
    "desconto", "korting", "скидка", "εκπτωση", "indirim", "ส่วนลด", "割引", "折扣", "할인", "छूट",
  ]);

  function classify(name) {
    const n = norm(name);
    if (IS_PAYMENT(n)) return "payment";
    if (IS_SUBTOTAL(n)) return "subtotal";
    if (IS_TIP(n)) return "tip";
    if (IS_TAX(n)) return "tax";
    if (IS_TOTAL(n)) return "total";
    if (IS_DISCOUNT(n)) return "discount";
    if (IS_META(n)) return "meta";
    return "item";
  }

  function parsePercent(name) {
    const m = name.match(/(\d+(?:[.,]\d+)?)\s*%/);
    return m ? parseFloat(m[1].replace(",", ".")) : null;
  }

  function cleanName(raw) {
    let name = raw
      .replace(/[|"“”‘’©®§~=_<>;\\]+/g, " ")
      .replace(/^[^\p{L}\p{N}+>*]+/u, "")
      .replace(/^(?:\S{1,4}\s+){1,2}(?=\d{1,2}[.)]?\s+\p{L})/u, "") // junk before a quantity: "ys 1 Curried Carrot"
      .replace(/^([a-z]{1,2}[.)]?\s+)+(?=[A-Z0-9])/, "") // short lowercase junk at the start: "ae Okami"
      .replace(/(\s+[a-z]{1,2}\.?)+$/i, "") // short junk at the end: "Okami oe"
      .replace(/[\s.\-_:$,@x×*]+$/i, "")
      .replace(/\s+/g, " ")
      .trim();
    let qty = 1;
    const q = name.match(/^(\d{1,2})[.)]?\s*(?:x|@|×)?\s+(.+)$/i) || name.match(/^(\d{1,2})\s*[x×]\s*(.+)$/i);
    if (q && !/^\d+\s*(oz|ml|cl|l)\b/i.test(name)) {
      qty = parseInt(q[1], 10);
      name = q[2].trim();
    }
    // "Pierogi 2 x 14,00" (quantity and unit price after the name)
    const after = name.match(/^(.*\S)\s+(\d{1,3})\s*[x×*]\s*\S*\d+[.,]\d{2}$/i);
    if (after) { qty = parseInt(after[2], 10); name = after[1]; }
    // unit-price bits like "@ 7.50" or "x 3,50"
    name = name.replace(/\s*(@|x|×)\s*\S*\d+[.,]\d{2}\s*(ea|each|c\/u|szt)?$/i, "").trim();
    return { name: name, qty: qty };
  }

  const HAS_LETTER = /\p{L}/u;

  // Which currency the receipt is in (for display only). Returns { symbol, after } e.g. { symbol: "zł", after: true }.
  // [pattern for the sign/code, symbol to show, shown after the number?]
  const CURRENCIES = [
    ["J\\$|JMD", "J$", false], ["\\$|MXN|USD|CAD|AUD", "$", false], ["€|EUR", "€", false], ["£|GBP", "£", false],
    ["₹|Rs\\.?|INR", "₹", false], ["฿|บาท|THB", "฿", false], ["¥|円|JPY", "¥", false], ["元|CNY|RMB", "¥", false],
    ["₩|원|KRW", "₩", false], ["zł|PLN", "zł", true], ["₽|руб\\.?|RUB", "₽", true], ["грн|₴|UAH", "₴", true],
    ["Kč|CZK", "Kč", true], ["Ft|HUF", "Ft", true], ["lei|RON", "lei", true], ["CHF", "CHF", false],
    ["kr|SEK|NOK|DKK", "kr", true], ["₺|TRY", "₺", false], ["₫|VND", "₫", true], ["₱|PHP", "₱", false],
  ];
  // Counts each currency sign that sits right next to a number ("$12.50", "12,50 zł", "PLN 87,00")
  // and picks the most common, so a stray "FT" in misread text doesn't decide it.
  function detectCurrency(text) {
    let best = null, bestCount = 0;
    CURRENCIES.forEach(([pat, symbol, after], i) => {
      const re = new RegExp(`(?<![\\p{L}])(?:${pat})\\s{0,3}\\d|\\d\\s{0,3}(?:${pat})(?![\\p{L}])`, "gu");
      const count = (String(text).match(re) || []).length;
      // "J$" also contains "$": let J$ win when present.
      if (count > bestCount || (count === bestCount && count > 0 && i === 0)) { best = { symbol, after }; bestCount = count; }
    });
    return best || { symbol: "$", after: false };
  }
  function formatMoney(n, currency) {
    const c = currency || { symbol: "$" };
    const noCents = ["¥", "₩", "₫"].includes(c.symbol) && Math.abs(n - Math.round(n)) < 0.005;
    const num = noCents ? Math.round(Math.abs(n)).toLocaleString("en-US") : Math.abs(n).toFixed(2);
    const sign = n < 0 ? "-" : "";
    return c.after ? `${sign}${num} ${c.symbol}` : `${sign}${c.symbol}${num}`;
  }

  /**
   * parse(text, options) -> { items, subtotal, taxes, tips, total, detectedTaxRate, detectedTipRate,
   *                           taxIncluded, alcoholOnlyTax, ignored }
   * options.extraKeywords / options.extraExclusions: arrays of strings from the UI.
   * Prices normally have 2 decimals; receipts in yen/won/etc. (no decimals at all) are detected automatically.
   */
  function parse(text, options) {
    const normal = parseWith(text, options || {}, false);
    if (normal.items.length >= 2) return normal;
    // Whole-number prices only for currencies that don't use cents (yen, won, dong, forint, rupiah, pesos in Chile/Colombia),
    // so stray numbers on blurry pictures or card slips aren't mistaken for items.
    if (!/[¥₩₫円원]|合計|合计|小計|小计|합계|(?<![\p{L}])(JPY|KRW|VND|IDR|HUF|CLP|COP|ISK|Rp|Ft)(?![\p{L}])/u.test(String(text))) return normal;
    const whole = parseWith(text, options || {}, true);
    if (whole.items.length > normal.items.length) { whole.wholeNumbers = true; return whole; }
    return normal;
  }

  function parseWith(text, options, allowWhole) {
    const rawLines = String(text || "").replace(/\t/g, "  ").split(/\r?\n/);
    const lines = [];
    const priceOnly = (l) => PRICE_ONLY.test(l) && findPrice(l, allowWhole);

    // Merge "name" lines whose price sits alone on the next line...
    for (let i = 0; i < rawLines.length; i++) {
      const line = rawLines[i].trim();
      if (!line) continue;
      const next = (rawLines[i + 1] || "").trim();
      // ...but not when the line already ends in a number ("INVOICE 1179") or is a header line.
      if (!findPrice(line, allowWhole) && next && priceOnly(next) && HAS_LETTER.test(line) && !/\d\s*$/.test(line) &&
          classify(line) !== "meta" && classify(line) !== "payment") {
        lines.push(line + "  " + next);
        i++;
      } else {
        lines.push(line);
      }
    }

    const result = { items: [], subtotal: null, taxes: [], tips: [], total: null, ignored: [] };
    let id = 0;
    let modifierParent = null;

    let subtotalLine = -1;
    lines.forEach((line, lineNo) => {
      const price = findPrice(line, allowWhole);
      if (!price) {
        result.ignored.push(line);
        return;
      }
      const amount = price.amount;
      const before = line.slice(0, price.index).trim();
      if (!HAS_LETTER.test(before)) {
        result.ignored.push(line);
        return;
      }
      const kind = classify(before);
      if (kind === "payment" || kind === "meta") return result.ignored.push(line);
      if (kind === "subtotal") {
        result.subtotalCount = (result.subtotalCount || 0) + 1;
        subtotalLine = lineNo;
        return (result.subtotal = result.subtotal == null ? amount : result.subtotal + amount);
      }
      if (kind === "total") {
        if (subtotalLine >= 0 && result.totalAfterSubtotal == null) result.totalAfterSubtotal = amount;
        result.totalCount = (result.totalCount || 0) + 1;
        // Several receipts joined together: add their totals; otherwise keep the first total line.
        return (result.total = result.total == null ? amount : (result.subtotalCount || 0) > 1 ? result.total + amount : result.total);
      }
      if (kind === "tax") return result.taxes.push({ label: before, amount: amount, percent: parsePercent(before) });
      if (kind === "tip") return result.tips.push({ label: before, amount: amount, percent: parsePercent(before) });

      const c = cleanName(before);
      if (!HAS_LETTER.test(c.name)) return result.ignored.push(line);
      // Lines starting with "+" are usually modifiers ("+ double shot") — they follow the item above.
      const isModifier = /^[+>*]/.test(before) && modifierParent;
      const cls = isModifier
        ? { status: modifierParent.status, reason: "add-on to the item above" }
        : kind === "discount"
        ? { status: "food", reason: "discount" }
        : classifyItem(c.name, options.extraKeywords, options.extraExclusions);
      const item = {
        raw: line, line: lineNo, afterSubtotal: subtotalLine >= 0 && result.totalAfterSubtotal == null,
        id: id++, name: c.name.replace(/^[+>*]\s*/, ""), qty: c.qty, amount: amount, kind: kind,
        status: cls.status, reason: cls.reason, source: "list", alcohol: cls.status === "alcohol",
      };
      result.items.push(item);
      if (!isModifier) modifierParent = item;
    });

    // A line between the subtotal and the total whose label couldn't be read ("OT $13.15")
    // is the tax if subtotal + that amount = total.
    const after = result.items.filter((it) => it.afterSubtotal);
    const totalToCheck = result.totalAfterSubtotal != null ? result.totalAfterSubtotal : result.total;
    if (result.subtotal != null && totalToCheck != null && !result.taxes.length && after.length) {
      const tax = after.find((it) => Math.abs(result.subtotal + it.amount - totalToCheck) < 0.02);
      if (tax) {
        result.taxes.push({ label: "Tax (label unreadable)", amount: tax.amount, percent: null });
        result.items = result.items.filter((it) => it !== tax);
      }
    }
    result.items.forEach((it) => { delete it.afterSubtotal; delete it.line; });
    // (it.raw is kept: it's the original line, used when combining several readings)

    const itemSum = result.items.reduce((s, it) => s + it.amount, 0);
    const base = result.subtotal != null ? result.subtotal : itemSum;
    const tipSum = result.tips.reduce((s, t) => s + t.amount, 0);

    // Taxes charged on alcohol only (e.g. "VAT on liquor" next to CGST/SGST on Indian receipts).
    const isAlcoholTax = (t) => /liquor|alcoh|licor|spirits|excise|bar\b|beverage tax|vat on liq/i.test(norm(t.label));
    const alcoholTaxes = result.taxes.filter(isAlcoholTax);
    const generalTaxes = result.taxes.filter((t) => !isAlcoholTax(t));
    const taxSum = result.taxes.reduce((s, t) => s + t.amount, 0);
    const generalSum = generalTaxes.reduce((s, t) => s + t.amount, 0);
    result.alcoholOnlyTax = round2(alcoholTaxes.reduce((s, t) => s + t.amount, 0));

    result.currency = detectCurrency(text);
    result.itemSum = round2(itemSum);
    result.taxSum = round2(taxSum);
    result.tipSum = round2(tipSum);
    result.lineCount = lines.length;

    // Tax already included in the prices (VAT/IVA/MwSt receipts): the total equals the items.
    result.taxIncluded = !!(taxSum > 0.05 && result.total != null &&
      (Math.abs(result.total - base - tipSum) < 0.05 || Math.abs(result.total - itemSum - tipSum) < 0.05));

    // Prefer the percentage printed on the receipt ("GST 5%"); otherwise work it out from the amounts.
    const printed = generalTaxes.length && generalTaxes.every((t) => t.percent != null);
    const foodBase = result.alcoholOnlyTax > 0
      ? result.items.filter((it) => it.status !== "alcohol").reduce((s, it) => s + it.amount, 0)
      : base;
    result.detectedTaxRate = result.taxIncluded
      ? null
      : printed && (result.subtotalCount || 0) <= 1 && new Set(generalTaxes.map((t) => t.percent)).size === generalTaxes.length
      ? round2(generalTaxes.reduce((s, t) => s + t.percent, 0))
      : generalTaxes.length && foodBase > 0
      ? round2((generalSum / foodBase) * 100)
      : null;
    const tipPct = result.tips.find((t) => t.percent != null);
    result.detectedTipRate = tipPct
      ? tipPct.percent
      : result.tips.length && base > 0
      ? round2((tipSum / base) * 100)
      : null;
    return result;
  }

  /**
   * calculate(items, { taxRate, tipRate, tipOnTax }) -> breakdown for selected vs. the rest.
   * taxRate / tipRate are percentages (5 = 5%).
   */
  function calculate(items, opts) {
    const taxRate = (Number(opts.taxRate) || 0) / 100;
    const tipRate = (Number(opts.tipRate) || 0) / 100;
    const alcoholOnlyTax = Number(opts.alcoholOnlyTax) || 0; // e.g. liquor VAT: all of it goes to the alcohol
    function part(list, isAlcohol) {
      const subtotal = list.reduce((s, it) => s + it.amount, 0);
      const tax = alcoholOnlyTax > 0 && isAlcohol ? (list.length ? alcoholOnlyTax : 0) : subtotal * taxRate;
      const tip = (opts.tipOnTax ? subtotal + tax : subtotal) * tipRate;
      return {
        count: list.length,
        subtotal: round2(subtotal),
        tax: round2(tax),
        tip: round2(tip),
        total: round2(subtotal + tax + tip),
      };
    }
    return {
      selected: part(items.filter((it) => it.alcohol), true),
      rest: part(items.filter((it) => !it.alcohol), false),
      all: (() => { const a = part(items.filter((it) => it.alcohol), true), b = part(items.filter((it) => !it.alcohol), false);
        return { count: a.count + b.count, subtotal: round2(a.subtotal + b.subtotal), tax: round2(a.tax + b.tax), tip: round2(a.tip + b.tip), total: round2(a.total + b.total) }; })(),
    };
  }

  function round2(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  /**
   * normalizeOcrText(text) — fixes common mistakes made when reading text from a picture.
   */
  function normalizeOcrText(text) {
    return String(text || "")
      .split(/\r?\n/)
      .map((line) =>
        line
          .replace(/[|]/g, " ")
          .replace(/(\d[.,]\s?\d{2})[\s\-~°.,:;'"!_)\]]+$/, "$1") // stray marks after a price: "$10.00 - |"
          .replace(/(\d)[oO](?=\d)/g, "$1" + "0") // 1O.50 -> 10.50
          .replace(/(\d)[oO](?=[.,]\d{2}\b)/g, "$1" + "0") // 1O.50 -> 10.50
          .replace(/(\d)\s*[.,]\s+(\d{2})\b/g, "$1.$2") // 16. 50 -> 16.50
          .replace(/(\d)\s+[.,](\d{2})\b/g, "$1.$2") // 16 .50 -> 16.50
          .replace(/^([^\d]*[a-z][^\d]*?\s)(\d{1,4}) (\d{2})\s*$/i, "$1$2.$3") // "Ale 16 50" -> "Ale 16.50"
          .replace(/(^|\s)[S§](\d+\.\d{2})\b/g, "$1$$$2") // S16.50 -> $16.50
          .replace(/\s+$/, "")
      )
      .join("\n");
  }

  /**
   * assessQuality(parsed, { confidence, fromImage }) -> { level: "ok"|"warn"|"error", title, messages, tips }
   * Decides whether the receipt was read well enough to trust.
   */
  function assessQuality(parsed, opts) {
    opts = opts || {};
    const rank = { ok: 0, warn: 1, error: 2 };
    let level = "ok";
    const messages = [];
    const bump = (l) => { if (rank[l] > rank[level]) level = l; };
    const fmt = (n) => "$" + n.toFixed(2);
    let checked = false;

    const c = opts.confidence;
    if (opts.fromImage && c != null) {
      if (c < 45) { bump("error"); messages.push(`The picture is very hard to read (only ${Math.round(c)}% sure of the text).`); }
      else if (c < 70) { bump("warn"); messages.push(`Parts of the picture were hard to read (${Math.round(c)}% sure of the text).`); }
    }

    if ((parsed.subtotalCount || 0) > 1) {
      bump("warn");
      messages.push(`This looks like ${parsed.subtotalCount} different receipts joined together. If so, choose "separate receipt" so each one gets its own tax and tip.`);
    }

    if (!parsed.items.length) {
      bump("error");
      messages.push(parsed.lineCount
        ? "No prices could be found. It may not be a receipt, or the prices didn't come through."
        : "No text could be found.");
    } else {
      if (parsed.subtotal != null) {
        if (Math.abs(parsed.subtotal - parsed.itemSum) > 0.01) {
          bump("warn");
          messages.push(`The items add up to ${fmt(parsed.itemSum)}, but the receipt's subtotal says ${fmt(parsed.subtotal)}. A line may be missing or misread.`);
        } else checked = true;
      }
      if (parsed.total != null) {
        const base = parsed.subtotal != null ? parsed.subtotal : parsed.itemSum;
        const withoutTip = base + parsed.taxSum;
        const withTip = withoutTip + parsed.tipSum;
        const included = parsed.taxIncluded && Math.abs(parsed.total - base - parsed.tipSum) < 0.05;
        if (!included && Math.abs(parsed.total - withTip) > 0.05 && Math.abs(parsed.total - withoutTip) > 0.05) {
          bump("warn");
          messages.push(`The receipt's total (${fmt(parsed.total)}) doesn't match the items plus tax${parsed.tipSum ? " and tip" : ""} (${fmt(withTip)}).`);
        } else checked = true;
      }
      if (parsed.subtotal == null && parsed.total == null) {
        bump("warn");
        messages.push("No subtotal or total was found, so the numbers couldn't be double-checked.");
      }
      // "Unusually high" is relative to the other prices (yen, rupees and pesos have big numbers).
      const sorted = parsed.items.map((it) => Math.abs(it.amount)).sort((x, y) => x - y);
      const median = sorted[Math.floor(sorted.length / 2)] || 0;
      const big = parsed.items.filter((it) => Math.abs(it.amount) >= 100 && Math.abs(it.amount) > 8 * median);
      if (big.length) {
        bump("warn");
        messages.push(`Some prices look unusually high (${big.map((i) => i.name + " " + fmt(i.amount)).join(", ")}). Check that a decimal point wasn't missed.`);
      }
    }

    const titles = {
      ok: checked ? "Receipt read, and the numbers add up" : "Receipt read",
      warn: "Receipt read, but please double-check it",
      error: "Couldn't read this receipt",
    };
    const tips = opts.fromImage && level !== "ok"
      ? [
          "Make sure the whole receipt is in the picture, flat and straight.",
          "Use bright, even light with no shadows or glare.",
          "Crop out the table or background around the receipt.",
          "Or open \"Text we read\" and fix the lines by hand.",
        ]
      : [];
    return { level, title: titles[level], messages, tips };
  }

  /**
   * readingScore(text) — how believable one reading of a receipt is: priced lines, summary lines,
   * and big bonuses when the items add up to the printed subtotal.
   */
  function readingScore(text, options) {
    const r = parse(normalizeOcrText(text), options);
    let s = r.items.length + 2 * ((r.subtotal != null) + r.taxes.length + r.tips.length + (r.total != null));
    if (r.subtotal != null && r.items.length && Math.abs(r.subtotal - r.itemSum) < 0.02) s += 20;
    else if (r.subtotal == null && r.total != null && r.items.length && Math.abs(r.total - r.tipSum - r.itemSum) < 0.02) s += 20;
    if (r.total != null && r.subtotal != null && Math.abs(r.total - r.subtotal - r.taxSum) < 0.06) s += 5;
    return s;
  }

  // Lines up the items of two readings (same price and/or similar name, in the same order).
  function alignItems(a, b) {
    const sim = (x, y) => {
      let s = Math.abs(x.amount - y.amount) < 0.005 ? 2 : 0;
      const n1 = x.name.toLowerCase(), n2 = y.name.toLowerCase();
      if (Math.abs(n1.length - n2.length) <= 3 && distance(n1.slice(0, 12), n2.slice(0, 12)) <= 4) s += 1;
      return s;
    };
    const n = a.length, m = b.length, dp = [];
    for (let i = 0; i <= n; i++) dp.push(new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--)
      for (let j = m - 1; j >= 0; j--) {
        const s = sim(a[i], b[j]);
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1], s > 0 ? s + dp[i + 1][j + 1] : 0);
      }
    const pairs = [];
    let i = 0, j = 0;
    while (i < n && j < m) {
      const s = sim(a[i], b[j]);
      if (s > 0 && dp[i][j] === s + dp[i + 1][j + 1]) { pairs.push([a[i], b[j]]); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
      else j++;
    }
    return pairs;
  }

  /**
   * combineReadings(texts, options) -> text
   * Several readings of the same picture: starts from the most believable one, then
   *  - fixes a price when another reading's price makes the items add up to the subtotal
   *  - uses another reading's name when that one is recognisably a drink ("Wheat" vs "Meat").
   */
  function combineReadings(texts, options) {
    const readings = texts.map((t) => {
      const text = normalizeOcrText(t);
      return { text, r: parse(text, options), score: readingScore(t, options) };
    });
    readings.sort((x, y) => y.score - x.score);
    const best = readings[0];
    if (!best) return "";
    const lines = best.text.split("\n");
    const replaceLine = (item, name, amount) => {
      const idx = lines.indexOf(item.raw);
      if (idx < 0) return;
      lines[idx] = `${item.qty > 1 ? item.qty + " " : ""}${name}   ${amount.toFixed(2)}`;
      item.raw = lines[idx];
    };

    let sum = best.r.itemSum;
    // What the items should add up to: the subtotal, or the total when no tax/tip is added on top.
    const br = best.r;
    const target = br.subtotal != null ? br.subtotal
      : br.total != null && (br.taxIncluded || (!br.taxSum && !br.tipSum)) ? br.total - (br.tipSum || 0) : null;
    readings.slice(1).forEach((other) => {
      alignItems(best.r.items, other.r.items).forEach(([a, b]) => {
        if (target != null && Math.abs(sum - target) >= 0.02 && Math.abs(a.amount - b.amount) >= 0.005 &&
            Math.abs(sum - a.amount + b.amount - target) < 0.02) {
          sum = sum - a.amount + b.amount;
          a.amount = b.amount;
          replaceLine(a, a.name, b.amount);
        }
        if (!a.alcohol && b.alcohol && Math.abs(a.amount - b.amount) < 0.005) {
          a.alcohol = true;
          a.name = b.name;
          replaceLine(a, b.name, a.amount);
        }
      });
    });
    return lines.join("\n");
  }

  const api = { parse, formatMoney, detectCurrency, findPrice, classify, classifyItem, norm, readingScore, combineReadings, calculate, isAlcohol, normalizeOcrText, assessQuality, ALCOHOL_KEYWORDS, NOT_ALCOHOL_KEYWORDS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ReceiptParser = api;
})(typeof window !== "undefined" ? window : globalThis);
