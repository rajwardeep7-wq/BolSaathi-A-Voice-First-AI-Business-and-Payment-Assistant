/* BolSaathi — lightweight multilingual intent parser
   Handles: romanized Hindi (Hinglish), Bengali (Banglish + Bengali script),
   English, mixed-language sentences, word-form numbers ("paanch sau", "five hundred"). */
"use strict";

const NLP = (function () {

  /* ---------------- number words (Hindi + Bengali + English, merged) ---------------- */
  const NUM = {
    // English
    zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
    ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
    seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, twentyfive: 25, thirty: 30,
    forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
    hundred: 100, thousand: 1000, lakh: 100000, lac: 100000,
    // Hindi (romanized) + Bengali (romanized) — overlapping vocabulary
    ek: 1, do: 2, teen: 3, tin: 3, char: 4, chaar: 4, panch: 5, paanch: 5, punch: 5,
    chhe: 6, che: 6, chhoy: 6, saat: 7, sat: 7, aath: 8, aat: 8, nau: 9, noy: 9,
    das: 10, dos: 10, gyarah: 11, barah: 12, pandrah: 15, pandra: 15,
    bees: 20, kuri: 20, pachees: 25, pachchish: 25, tees: 30, trish: 30,
    chalis: 40, chollish: 40, pachas: 50, pachash: 50, pachaas: 50,
    saath: 60, sattar: 70, assi: 80, nabbe: 90,
    sau: 100, sho: 100, shata: 100,
    hazaar: 1000, hazar: 1000, hajar: 1000,
    lakh: 100000, lakho: 100000,
    // quantity-ish extras
    duto: 2, dui: 2, tinta: 3, charta: 4, ekta: 1,
  };

  const MONEY_WORDS = ["rupaye", "rupees", "rupay", "rupey", "rupya", "paisa", "paise", "taka", "tk", "rs", "₹"];
  const WEEKDAYS = {
    sunday: 0, somvar: 0, ravivar: 0, rabibar: 0, ronibar: 0,
    monday: 1, somvar1: 1, sombar: 1, monday2: 1,
    tuesday: 2, mangalvar: 2, mongalbar: 2,
    wednesday: 3, budhvar: 3, budhbar: 3,
    thursday: 4, guruvar: 4, brihospotibar: 4, brihaspatibar: 4,
    friday: 5, shukravar: 5, shukrabar: 5, shukrobar: 5,
    saturday: 6, shanivar: 6, sonibar: 6,
  };
  const DAY_KEYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const DAY_HI = { "रविवार": 0, "सोमवार": 1, "मंगलवार": 2, "बुधवार": 3, "गुरुवार": 4, "शुक्रवार": 5, "शनिवार": 6 };
  const DAY_BN = { "রবিবার": 0, "সোমবার": 1, "মঙ্গলবার": 2, "বুধবার": 3, "বৃহস্পতিবার": 4, "শুক্রবার": 5, "শনিবার": 6 };

  /* ---------------- helpers ---------------- */
  function normalize(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/(\d),(\d)/g, "$1$2")
      .replace(/[₹]/g, " ")
      .replace(/[?!.،]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function hasWord(text, word) {
    return new RegExp("(^|[^a-z0-9])" + word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "([^a-z0-9]|$)", "i").test(text);
  }

  /* Compose a value from a sequence of number-words: "paanch sau" → 500, "ek sau bees" → 120 */
  function composeNumbers(values) {
    let total = 0, cur = 0;
    for (const v of values) {
      if (v >= 100) {
        cur = (cur === 0 ? 1 : cur) * v;
      } else {
        if (cur >= 100) { total += cur; cur = 0; }
        cur += v;
      }
    }
    return total + cur;
  }

  /* Extract all amount candidates from text.
     Returns [{value, explicit, index}] — explicit = money word / ₹ nearby. */
  function extractAmounts(raw) {
    const text = " " + normalize(raw) + " ";
    const out = [];

    // digits: "500", "1,200" (comma already removed in normalize for digits pattern below)
    const digitRe = /(\d+(?:\.\d+)?)/g;
    let m;
    while ((m = digitRe.exec(text)) !== null) {
      const val = Math.round(parseFloat(m[1]));
      if (!isFinite(val) || val <= 0) continue;
      const before = text.slice(Math.max(0, m.index - 16), m.index);
      const after = text.slice(m.index + m[0].length, m.index + m[0].length + 16);
      const explicit = MONEY_WORDS.some((w) => before.includes(w) || after.includes(w)) || /rs\b/i.test(before);
      out.push({ value: val, explicit, index: m.index, source: "digits" });
    }

    // word numbers: scan tokens
    const tokens = normalize(raw).split(" ");
    const seq = [];
    tokens.forEach((t, i) => {
      const bare = t.replace(/[^a-z0-9]/g, "");
      if (bare in NUM) seq.push({ v: NUM[bare], i });
      else if (/^\d+$/.test(bare)) seq.push({ v: parseInt(bare, 10), i, digits: true });
    });

    // group consecutive number tokens
    let group = [];
    const flush = () => {
      if (!group.length) return;
      const vals = group.map((g) => g.v);
      const val = composeNumbers(vals);
      const firstIdx = group[0].i, lastIdx = group[group.length - 1].i;
      const before = tokens.slice(Math.max(0, firstIdx - 3), firstIdx).join(" ");
      const after = tokens.slice(lastIdx + 1, lastIdx + 4).join(" ");
      const explicit = MONEY_WORDS.some((w) => before.includes(w) || after.includes(w)) || group.some((g) => g.digits);
      if (val > 0) out.push({ value: val, explicit: explicit && !group.some((g) => g.digits) ? true : explicit, index: firstIdx, source: "words" });
      group = [];
    };
    seq.forEach((s, idx) => {
      const prev = seq[idx - 1];
      if (prev && s.i === prev.i + 1) group.push(s);
      else { flush(); group = [s]; }
    });
    flush();

    // dedupe by value keeping strongest flag
    const seen = new Map();
    for (const c of out) {
      const prev = seen.get(c.value);
      if (!prev || (c.explicit && !prev.explicit)) seen.set(c.value, c);
    }
    return Array.from(seen.values()).sort((a, b) => b.value - a.value);
  }

  function pickAmount(cands, intent) {
    if (!cands.length) return null;
    const explicit = cands.filter((c) => c.explicit);
    if (explicit.length) return explicit[0];
    // for payments prefer a "money-like" value; for qty-like flows caller uses pickQty
    if (intent === "PAY") {
      const moneyish = cands.find((c) => c.value >= 10);
      return moneyish || cands[0];
    }
    return cands[0];
  }

  function pickQty(cands, product) {
    if (!cands.length) return 1;
    // prefer small numbers (1–20) — typical quantities
    const small = cands.find((c) => c.value >= 1 && c.value <= 20);
    return small ? small.value : 1;
  }

  /* ---------------- contacts ---------------- */
  function findContacts(raw) {
    const text = " " + normalize(raw) + " ";
    const hits = [];
    for (const c of DB.contacts) {
      const full = c.name.toLowerCase();
      const parts = full.split(" ");
      if (text.includes(" " + full + " ") || text.includes(full)) {
        hits.push({ contact: c, exact: true });
        continue;
      }
      // first name / distinctive single token (length ≥ 4 to avoid noise)
      const first = c.first;
      if (first && first.length >= 4 && hasWord(text, first)) {
        hits.push({ contact: c, exact: false });
      }
    }
    // dedupe by contact id
    const seen = new Set();
    return hits.filter((h) => (seen.has(h.contact.id) ? false : (seen.add(h.contact.id), true)));
  }

  /* ---------------- products / qty ---------------- */
  function findProduct(raw) {
    const text = normalize(raw);
    for (const p of DB.inventory) {
      for (const a of p.aliases) {
        if (hasWord(text, a)) return p;
      }
      if (text.includes(p.name.toLowerCase())) return p;
    }
    return null;
  }

  /* ---------------- dates ---------------- */
  function parseDelivery(raw) {
    const text = normalize(raw);
    const now = new Date();

    if (hasWord(text, "aaj") || hasWord(text, "today") || text.includes("আজ")) {
      return { date: new Date(now), label: "Today" };
    }
    if (hasWord(text, "kal") || hasWord(text, "tomorrow") || text.includes("আগামীকাল") || text.includes("কাল")) {
      const d = new Date(now); d.setDate(d.getDate() + 1);
      return { date: d, label: "Tomorrow" };
    }
    if (hasWord(text, "parso") || hasWord(text, "day after tomorrow")) {
      const d = new Date(now); d.setDate(d.getDate() + 2);
      return { date: d, label: "Day after tomorrow" };
    }
    // weekday names
    for (const k of DAY_KEYS) {
      if (hasWord(text, k)) return weekdayNext(WEEKDAYS[k], k);
    }
    for (const [w, n] of Object.entries(DAY_HI)) if (text.includes(w)) return weekdayNext(n, w);
    for (const [w, n] of Object.entries(DAY_BN)) if (text.includes(w)) return weekdayNext(n, w);
    // romanized weekday
    const roman = { "somvar": 1, "mangalvar": 2, "budhvar": 3, "guruvar": 4, "shukravar": 5, "shanivar": 6, "ravivar": 0,
                    "sombar": 1, "mangalbar": 2, "budhbar": 3, "gurubar": 4, "shukrabar": 5, "sonibar": 6, "ronibar": 0 };
    for (const [w, n] of Object.entries(roman)) if (hasWord(text, w)) return weekdayNext(n, w);

    return null;
  }

  function weekdayNext(target, name) {
    const now = new Date();
    const diff = (target - now.getDay() + 7) % 7;
    const d = new Date(now);
    d.setDate(now.getDate() + (diff === 0 ? 7 : diff)); // next occurrence
    const label = name.charAt(0).toUpperCase() + name.slice(1);
    return { date: d, label: label.replace(/var|bar/gi, "").trim() || label };
  }

  /* ---------------- intent detection ---------------- */
  function detectIntent(raw) {
    const t = normalize(raw);

    // fraud / collect-request warning (checked early — safety first)
    const collect = hasWord(t, "collect") || t.includes("সংগ্রহ") || t.includes("collect request");
    const accept = hasWord(t, "accept") || hasWord(t, "approve") || hasWord(t, "manzur") || hasWord(t, "অনুমোদন") || hasWord(t, "মঞ্জুর");
    if (collect && accept) return { intent: "FRAUD", confidence: 0.98 };
    if (t.includes("collect request")) return { intent: "FRAUD", confidence: 0.95 };

    // confirmations
    if (/^(haan|han|ha|yes|yep|yup|ji haan|bilkul|correct|right|okay|ok|sure|done|haan ji|ঠিক আছে|হ্যাঁ|hmm)\b/.test(t)) {
      return { intent: "CONFIRM", confirm: "yes", confidence: 0.95 };
    }
    if (/^(nahi|na|no|nope|cancel|mat karo|rehnе|রদ্ধ|না|নয়)\b/.test(t) || /^(nahi haan)/.test(t)) {
      return { intent: "CONFIRM", confirm: "no", confidence: 0.95 };
    }

    // payment / send money
    if (/\b(bhejo|bhejna|bhej|bhejdo|send|transfer|pay now|payment karo|paisa bhejo|টাকা পাঠাও|জমা করো|বেঁচে দাও|পাঠাও)\b/.test(t)
        && !/\b(record|history|kitne|how much)\b/.test(t)) {
      return { intent: "PAY", confidence: 0.95 };
    }
    if (/\b(kisko|kise|who should i pay|payment)\b/.test(t) && /\b(bhejo|bhejna|dena|du)\b/.test(t)) {
      return { intent: "PAY", confidence: 0.9 };
    }

    // order add / update
    if (/\b(order|orders|ऑर्डर|আদেশ)\b/.test(t) && /\b(add|karo|banalo|update|likho|যোগ|ডাল|ডালো|जोड़)\b/.test(t)) {
      return { intent: "ORDER_ADD", confidence: 0.96 };
    }
    if (/\b(order|आदেশ)\b/.test(t) && /\b(banao|create|new|naya|নতুন)\b/.test(t)) return { intent: "ORDER_ADD", confidence: 0.9 };

    // earnings / today's income
    if (/\b(paise aaye|paisa aaye|kitne paise|kitna paisa|kitne rupaye|aaj kitna|aaj kamai|today.{0,12}(earn|income|came|received)|how much money came|daily earnings|কত টা টাকা|আজ কত|কমাই)\b/.test(t)) {
      return { intent: "ASK_EARNINGS", confidence: 0.95 };
    }

    // pending payments
    if (/\b(hasn't paid|has not paid|hasnt paid|kaun nahi pay|kaun nahi diya|pending payment|pending money|udhaar|udhar|who owes|বাকি আছে|কে দেয়নি|কে টাকা দেয়নি)\b/.test(t)) {
      return { intent: "ASK_PENDING", confidence: 0.95 };
    }

    // stock
    if (/\b(stock|inventory|kitna bacha|kitne product|products? (are )?left|how many products|बाकी|स्टॉক|স্টক|কত বাকি|মজুদ)\b/.test(t)) {
      return { intent: "ASK_STOCK", confidence: 0.95 };
    }

    // record expense
    if (/\b(kharch|kharcha|expense|spent|ব্যয়|খরচ)\b/.test(t) && !/\b(kitna|kitne|how much|কত)\b/.test(t)) {
      return { intent: "RECORD_EXPENSE", confidence: 0.92 };
    }
    if (/\b(kitna kharch|how much (did i )?spend|আজ কত খরচ)\b/.test(t)) return { intent: "ASK_EARNINGS", confidence: 0.8 };

    // record sale
    if (/\b(sale (record|karo|add)|record sale|becha|bikri|বিক্রি)\b/.test(t)) return { intent: "RECORD_SALE", confidence: 0.92 };

    // reminders
    if (/\b(remind|reminder|yaad dilao|মনে করিয়ে)\b/.test(t)) return { intent: "REMIND", confidence: 0.9 };

    // greeting / help
    if (/^(namaste|namaskar|namaskaram|hello|hi|hey|salaam|নমস্কার|হ্যালো)\b/.test(t)) return { intent: "GREET", confidence: 0.95 };
    if (/\b(help|madad|kya kar sakte|what can you do|কীভাবে|সাহায্য)\b/.test(t)) return { intent: "HELP", confidence: 0.9 };

    return { intent: "UNKNOWN", confidence: 0.3 };
  }

  /* ---------------- language detection ---------------- */
  function detectLang(raw) {
    const s = String(raw || "");
    if (/[\u0900-\u097F]/.test(s)) return "hi";       // Devanagari
    if (/[\u0980-\u09FF]/.test(s)) return "bn";       // Bengali script
    const t = normalize(s);
    const bnWords = ["ki", "hoyeche", "kothay", "taka", "amar", "tumi", "apni", "koro", "korte", "hobe", "na ki", "amake"];
    const hiWords = ["karo", "kijiye", "bhejo", "hai", "aap", "kya", "nahi", "haan", "rupaye", "batao", "kaise", "boliye", "matlab"];
    let bn = 0, hi = 0;
    for (const w of bnWords) if (hasWord(t, w)) bn++;
    for (const w of hiWords) if (hasWord(t, w)) hi++;
    if (bn > hi && bn > 0) return "bn";
    return "hi";
  }

  /* ---------------- main parse ---------------- */
  function parse(raw) {
    const detected = detectIntent(raw);
    const amounts = extractAmounts(raw);
    const contacts = findContacts(raw);
    const product = findProduct(raw);
    const delivery = parseDelivery(raw);

    let contact = null, ambiguous = [];
    if (contacts.length) {
      const exact = contacts.filter((c) => c.exact);
      if (exact.length === 1) contact = exact[0].contact;
      else if (exact.length > 1) { contact = exact[0].contact; ambiguous = exact.map((e) => e.contact); }
      else {
        const uniqFirst = new Map();
        contacts.forEach((c) => uniqFirst.set(c.contact.id, c.contact));
        const list = Array.from(uniqFirst.values());
        if (list.length === 1) contact = list[0];
        else if (list.length > 1) ambiguous = list;
      }
    }

    const intent = detected.intent;
    const amountCand = amounts;
    let amount = null, amountExplicit = false;
    if (intent === "PAY" || intent === "RECORD_EXPENSE" || intent === "RECORD_SALE") {
      const a = pickAmount(amountCand, intent);
      if (a) { amount = a.value; amountExplicit = !!a.explicit; }
    }

    // quantity only matters for orders
    let qty = null;
    if (intent === "ORDER_ADD") {
      qty = product ? pickQty(amountCand, product) : pickQty(amountCand, null);
    }

    // language of the utterance
    const lang = detectLang(raw);

    return {
      raw,
      intent,
      confidence: detected.confidence,
      confirm: detected.confirm || null,
      amount, amountExplicit, amountCandidates: amountCand,
      contact, ambiguousContacts: ambiguous,
      product, qty,
      delivery, deliveryLabel: delivery ? delivery.label : null,
      lang,
    };
  }

  return { parse, extractAmounts, detectLang, normalize, findContacts, findProduct, parseDelivery };
})();
