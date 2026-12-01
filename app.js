/* BolSaathi — voice-first conversation engine + UI */
"use strict";

(function () {

  /* ================= state ================= */
  const state = {
    view: "home",
    langMode: "hi",          // hi | en | bn  (response language)
    mode: "idle",            // idle | confirm | clarify
    pending: null,           // action awaiting confirmation
    partial: null,           // partially-filled command being clarified
    attempts: 0,             // consecutive failed interpretations
    listening: false,
    firstGreet: true,
  };

  const LANGS = [
    { id: "hi", label: "हिन्दी ▾", recog: "hi-IN", tts: "hi-IN" },
    { id: "en", label: "English ▾", recog: "en-IN", tts: "en-IN" },
    { id: "bn", label: "বাংলা ▾", recog: "bn-IN", tts: "bn-IN" },
  ];

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  /* ================= i18n (short, simple sentences) ================= */
  function L(hi, en, bn) {
    if (state.langMode === "en") return en;
    if (state.langMode === "bn") return bn;
    return hi;
  }

  function fmtMoney(n) {
    return "₹" + Number(n).toLocaleString("en-IN");
  }

  function fmtTime(ts) {
    const d = new Date(ts);
    let h = d.getHours(), m = String(d.getMinutes()).padStart(2, "0");
    const ap = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    return h + ":" + m + " " + ap;
  }

  function relDay(ts) {
    if (Store.isToday(ts)) return fmtTime(ts);
    const d = new Date(ts);
    return d.getDate() + " " + d.toLocaleString("en-IN", { month: "short" }) + ", " + fmtTime(ts);
  }

  /* ================= chat rendering ================= */
  const chat = $("#chat");

  function scrollChat() {
    chat.scrollTop = chat.scrollHeight;
  }

  function addUserMsg(text) {
    const el = document.createElement("div");
    el.className = "msg user";
    el.innerHTML = '<div class="bubble"></div>';
    el.querySelector(".bubble").textContent = text;
    chat.appendChild(el);
    scrollChat();
  }

  function addBotMsg(text, opts) {
    opts = opts || {};
    const el = document.createElement("div");
    el.className = "msg bot" + (opts.tone ? " tone-" + opts.tone : "");
    const b = document.createElement("div");
    b.className = "bubble";
    b.textContent = text;
    el.appendChild(b);
    if (opts.card) {
      const c = document.createElement("div");
      c.className = "card inner-card " + (opts.cardClass || "");
      c.innerHTML = opts.card;
      el.appendChild(c);
    }
    if (opts.actions && opts.actions.length) {
      const row = document.createElement("div");
      row.className = "msg-actions";
      opts.actions.forEach((a) => {
        const btn = document.createElement("button");
        btn.className = "act-btn " + (a.kind || "");
        btn.textContent = a.label;
        btn.addEventListener("click", () => a.onClick());
        row.appendChild(btn);
      });
      el.appendChild(row);
    }
    chat.appendChild(el);
    scrollChat();
    return el;
  }

  /* ================= speech (TTS) ================= */
  let voices = [];
  function loadVoices() {
    try { voices = window.speechSynthesis ? window.speechSynthesis.getVoices() : []; } catch (e) { voices = []; }
  }
  if (window.speechSynthesis) {
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }

  function speak(text, langId) {
    if (!window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      const code = (LANGS.find((l) => l.id === langId) || LANGS[0]).tts;
      const u = new SpeechSynthesisUtterance(text);
      u.lang = code;
      u.rate = 1.0;
      u.pitch = 1.0;
      const v = voices.find((v) => v.lang && v.lang.replace("_", "-").toLowerCase() === code.toLowerCase())
            || voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(code.slice(0, 2)));
      if (v) u.voice = v;
      window.speechSynthesis.speak(u);
    } catch (e) { /* preview may block TTS — text still shows */ }
  }

  /* Reply helper: bot message + speech, language matched to setting */
  function say(hi, en, bn, opts) {
    const text = L(hi, en, bn);
    addBotMsg(text, opts);
    speak(text, state.langMode);
    return text;
  }

  /* ================= toast ================= */
  let toastTimer = null;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add("hidden"), 2600);
  }

  /* ================= view routing ================= */
  function setView(v) {
    state.view = v;
    $$(".view").forEach((s) => s.classList.add("hidden"));
    const el = document.getElementById("view-" + v);
    if (el) el.classList.remove("hidden");
    $$(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === v));
    renderAll();
    window.scrollTo(0, 0);
    $("#main").scrollTop = 0;
  }

  /* ================= dashboard rendering ================= */
  function renderStats() {
    const t = Store.todayTotals();
    const low = DB.inventory.filter((p) => p.qty <= 5);
    const pendingOrders = DB.orders.filter((o) => o.status === "pending");
    $("#stats").innerHTML = `
      <div class="stat in">
        <span class="stat-label">आज आया / Today in</span>
        <strong>${fmtMoney(t.inn)}</strong>
        <small>${L("सेल + पेमेंट", "Sales + payments", "বিক্রি + পেমেন্ট")}</small>
      </div>
      <div class="stat out">
        <span class="stat-label">खरच / Spent</span>
        <strong>${fmtMoney(t.out)}</strong>
        <small>${L("आज का खर्च", "Today's expenses", "আজের খরচ")}</small>
      </div>
      <div class="stat warn">
        <span class="stat-label">बकाया / Owed to you</span>
        <strong>${fmtMoney(Store.pendingTotal())}</strong>
        <small>${DB.pending.length} ${L("लोग", "people", "জন")}</small>
      </div>
      <div class="stat ${low.length ? "danger" : "ok"}">
        <span class="stat-label">स्टॉक अलर्ट</span>
        <strong>${low.length}</strong>
        <small>${L("कम स्टॉक आइटम", "low-stock items", "কম স্টক আইটেম")}</small>
      </div>`;
  }

  function txRow(t) {
    return `<div class="row">
      <span class="row-icon ${t.dir}">${t.dir === "in" ? "↓" : "↑"}</span>
      <span class="row-main"><strong>${t.label}</strong><small>${relDay(t.ts)} · ${t.channel}</small></span>
      <span class="row-amt ${t.dir}">${t.dir === "in" ? "+" : "−"}${fmtMoney(t.amount)}</span>
    </div>`;
  }

  function renderTx() {
    $("#recentTx").innerHTML = Store.recentTx(4).map(txRow).join("") ||
      `<div class="empty">${L("आज अभी कोई लेनदेन नहीं", "No transactions yet today", "আজ এখনো কোন লেনদেন নেই")}</div>`;
    $("#allTx").innerHTML = Store.recentTx(30).map(txRow).join("");
    const t = Store.todayTotals();
    $("#payStrip").innerHTML = `
      <div class="strip in"><small>Today in</small><strong>${fmtMoney(t.inn)}</strong></div>
      <div class="strip out"><small>Today out</small><strong>${fmtMoney(t.out)}</strong></div>
      <div class="strip"><small>Net</small><strong>${fmtMoney(t.inn - t.out)}</strong></div>`;
  }

  function renderPending() {
    $("#pendingRows").innerHTML = DB.pending.map((p) => `
      <div class="row">
        <span class="row-icon person">${p.name.charAt(0)}</span>
        <span class="row-main"><strong>${p.name}</strong><small>${p.note} · ${p.sinceDays === 0 ? "aaj" : p.sinceDays + " din"} purana</small></span>
        <span class="row-amt in">${fmtMoney(p.amount)}</span>
        <button class="mini-btn" data-remind="${p.name}">Remind</button>
      </div>`).join("") ||
      `<div class="empty">Sab hisaab saaf hai!</div>`;
  }

  function renderOrders() {
    $("#orderRows").innerHTML = DB.orders.map((o) => `
      <div class="row order">
        <span class="row-icon order-ic">📦</span>
        <span class="row-main">
          <strong>${o.customer} — ${o.items}</strong>
          <small>Delivery: ${o.deliveryLabel || "—"} · ${o.status === "pending" ? "pending" : "delivered"}</small>
        </span>
        <span class="pill ${o.status}">${o.status === "pending" ? "Pending" : "Done"}</span>
      </div>`).join("") ||
      `<div class="empty">Koi order nahi. Boliye — "Order add karo".</div>`;

    $("#reminderRows").innerHTML = DB.reminders.map((r) => `
      <div class="row">
        <span class="row-icon bell">⏰</span>
        <span class="row-main"><strong>${r.text}</strong><small>Due: ${r.due}</small></span>
        <span class="pill ${r.done ? "done" : "pending"}">${r.done ? "Done" : "Set"}</span>
      </div>`).join("") || `<div class="empty">Koi reminder nahi.</div>`;
  }

  function renderStock() {
    $("#stockRows").innerHTML = DB.inventory.map((p) => {
      const pct = Math.min(100, Math.round((p.qty / 20) * 100));
      const low = p.qty <= 5;
      return `<div class="row stock">
        <span class="row-main">
          <strong>${p.name}</strong>
          <small>${fmtMoney(p.price)} · ${p.qty} ${p.unit} left</small>
          <span class="bar"><span class="bar-fill ${low ? "low" : ""}" style="width:${pct}%"></span></span>
        </span>
        <span class="pill ${low ? "low" : "ok"}">${low ? "Low" : "OK"}</span>
      </div>`;
    }).join("");
  }

  function renderContactsSheet() {
    $("#fbContacts").innerHTML = DB.contacts.slice(0, 6).map((c) =>
      `<button class="big-btn" data-say="${c.name} ko bhejo">${c.name.split(" ")[0]}</button>`).join("");
  }

  function renderAll() {
    renderStats();
    renderTx();
    renderPending();
    renderOrders();
    renderStock();
    renderContactsSheet();
  }

  /* ================= clarification helpers ================= */
  function askAmount(partial) {
    state.mode = "clarify";
    state.partial = partial;
    say(
      "Kitne rupaye bhejne hain? Neeche se chuniye ya boliye.",
      "How much money should I send? Choose below or speak.",
      "কত টাকা পাঠাতে হবে? নিচ থেকে বেছে নিন বা বলুন।",
      {
        actions: [
          { label: "₹100", onClick: () => handleUtterance("100 rupaye bhejo") },
          { label: "₹500", onClick: () => handleUtterance("500 rupaye bhejo") },
          { label: "₹1,000", onClick: () => handleUtterance("1000 rupaye bhejo") },
          { label: "₹5,000", onClick: () => handleUtterance("5000 rupaye bhejo") },
        ],
      }
    );
  }

  function askContact(partial) {
    state.mode = "clarify";
    state.partial = partial;
    const buttons = DB.contacts.slice(0, 5).map((c) => ({
      label: c.name.split(" ")[0],
      onClick: () => handleUtterance(c.name + " ko bhejo"),
    }));
    say(
      "Kisko bhejna hai? Contact chuniye.",
      "Who should I send it to? Pick a contact.",
      "কাকে পাঠাতে হবে? কন্টাক্ট বেছে নিন।",
      { actions: buttons }
    );
  }

  function askAmbiguity(partial) {
    state.mode = "clarify";
    state.partial = partial;
    const list = partial.ambiguousContacts;
    const names = list.map((c) => c.name).join(" ya ");
    const buttons = list.map((c) => ({
      label: c.name,
      onClick: () => handleUtterance(c.name + " ko bhejo"),
    }));
    say(
      names + "? Kaun sa wala?",
      names + "? Which one?",
      names + "? কোনটা?",
      { actions: buttons }
    );
  }

  function askOrderField(partial) {
    state.mode = "clarify";
    state.partial = partial;
    if (!partial.customer) {
      const buttons = ["Rahul", "Sunita Devi", "Lakhan Yadav", "Priya Sharma"].map((n) => ({
        label: n.split(" ")[0],
        onClick: () => handleUtterance(n + " ke liye order add karo"),
      }));
      say(
        "Kis customer ka order hai? Boliye ya chuniye.",
        "Whose order is this? Speak or pick.",
        "কার অর্ডার? বলুন বা বেছে নিন।",
        { actions: buttons }
      );
      return;
    }
    if (!partial.product) {
      const buttons = DB.inventory.slice(0, 5).map((p) => ({
        label: p.name.split(" (")[0],
        onClick: () => handleUtterance(partial.customer + " ke liye " + p.name.split(" (")[0].toLowerCase() + " ka order add karo"),
      }));
      say(
        "Kaun sa product? Chuniye.",
        "Which product? Pick one.",
        "কোন পণ্য? বেছে নিন।",
        { actions: buttons }
      );
      return;
    }
    if (!partial.qty) {
      const buttons = [1, 2, 3, 5].map((n) => ({
        label: String(n),
        onClick: () => handleUtterance(partial.customer + " ke liye " + n + " " + partial.product.name.split(" (")[0].toLowerCase() + " order add karo"),
      }));
      say(
        "Kitne pieces? Chuniye.",
        "How many pieces? Pick a number.",
        "কতটা? একটা সংখ্যা বেছে নিন।",
        { actions: buttons }
      );
      return;
    }
    if (!partial.deliveryLabel) {
      const buttons = ["Aaj", "Kal", "Friday"].map((d) => ({
        label: d,
        onClick: () => handleUtterance(partial.customer + " ke liye " + partial.qty + " " + partial.product.name.split(" (")[0].toLowerCase() + " order add karo, " + d + " delivery"),
      }));
      say(
        "Delivery kab? Aaj, Kal ya Friday?",
        "Delivery when? Today, tomorrow or Friday?",
        "ডেলিভারি কবে? আজ, কাল না শুক্রবার?",
        { actions: buttons }
      );
      return;
    }
    // all fields present → confirm
    confirmOrder(partial);
  }

  /* ================= confirmations ================= */
  function confirmPay(p) {
    state.mode = "confirm";
    state.pending = { type: "pay", step: 1, data: p };
    const c = p.contact;
    const big = p.amount > 5000;
    const text =
      L(`${fmtMoney(p.amount)} ${c.name} ko bhejne hain? Haan ya nahi?`,
        `Send ${fmtMoney(p.amount)} to ${c.name}? Yes or no?`,
        `${c.name} কে ${fmtMoney(p.amount)} পাঠাতে হবে? হ্যাঁ নাকি না?`);
    const card = `
      <div class="pay-card">
        <div class="pay-row"><span>To</span><strong>${c.name}</strong></div>
        <div class="pay-row"><span>Amount</span><strong class="big-amt">${fmtMoney(p.amount)}</strong></div>
        <div class="pay-row"><span>Linked account</span><strong>${c.account} · ${c.upi}</strong></div>
        <div class="pay-row"><span>From</span><strong>${DB.user.shop} (${DB.user.maskedAccount})</strong></div>
        ${big ? `<div class="warn-strip">⚠ ${L("₹5,000 से ज़्यादा है — ध्यान से दोबारा confirm करें।", "Above ₹5,000 — please double-check.", "₹৫,০০০ এর বেশি — ভালো করে আবার নিশ্চিত করুন।")}</div>` : ""}
      </div>`;
    addBotMsg(text, {
      card,
      actions: [
        { label: L("Haan, bhejo ✓", "Yes, send ✓", "হ্যাঁ, পাঠাও ✓", ), kind: "yes", onClick: () => handleUtterance("haan") },
        { label: L("Nahi ✕", "No ✕", "না ✕"), kind: "no", onClick: () => handleUtterance("nahi") },
      ],
    });
    speak(text, state.langMode);
  }

  function confirmOrder(p) {
    state.mode = "confirm";
    state.pending = { type: "order", step: 1, data: p };
    const qty = p.qty || 1;
    const pname = p.product.name.split(" (")[0];
    const text = L(
      `${p.customer} ke liye ${qty} ${pname.toLowerCase()} ka order — delivery ${p.deliveryLabel}. Save karein?`,
      `Order for ${p.customer}: ${qty} ${pname}${qty > 1 ? "s" : ""}, delivery ${p.deliveryLabel}. Save it?`,
      `${p.customer} এর জন্য ${qty} ${pname} — ডেলিভারি ${p.deliveryLabel}। সেভ করব?`
    );
    const p2 = p.product;
    const card = `
      <div class="pay-card">
        <div class="pay-row"><span>Customer</span><strong>${p.customer}</strong></div>
        <div class="pay-row"><span>Item</span><strong>${qty} × ${p2.name}</strong></div>
        <div class="pay-row"><span>Delivery</span><strong>${p.deliveryLabel}</strong></div>
        <div class="pay-row"><span>Stock after save</span><strong>${Math.max(0, p2.qty - qty)} ${p2.unit}</strong></div>
        <div class="pay-row"><span>Value</span><strong>${fmtMoney(qty * p2.price)}</strong></div>
      </div>`;
    addBotMsg(text, {
      card,
      actions: [
        { label: L("Haan, save ✓", "Yes, save ✓", "হ্যাঁ, সেভ ✓"), kind: "yes", onClick: () => handleUtterance("haan") },
        { label: L("Nahi ✕", "No ✕", "না ✕"), kind: "no", onClick: () => handleUtterance("nahi") },
      ],
    });
    speak(text, state.langMode);
  }

  /* ================= simulated UPI PIN ================= */
  let pinBuffer = "";
  function openPin() {
    pinBuffer = "";
    updatePinDots();
    $("#pinModal").classList.remove("hidden");
  }
  function closePin() {
    $("#pinModal").classList.add("hidden");
  }
  function updatePinDots() {
    $$("#pinDots span").forEach((d, i) => d.classList.toggle("on", i < pinBuffer.length));
  }

  function onPinComplete() {
    closePin();
    const p = state.pending;
    if (!p || p.type !== "pay") return;
    say(
      "Payment ho rahi hai…",
      "Making the payment…",
      "পেমেন্ট হচ্ছে…",
      {}
    );
    setTimeout(() => executePayment(p.data), 1400);
  }

  function executePayment(p) {
    const c = p.contact;
    const t = Store.addTransaction("out", `Payment — ${c.name}`, p.amount, "UPI (simulated)");
    state.mode = "idle";
    state.pending = null;
    const text = L(
      `${fmtMoney(p.amount)} ${c.name} ko bhej diya. Transaction ID UPI${Date.now().toString().slice(-9)}.`,
      `Sent ${fmtMoney(p.amount)} to ${c.name}. Transaction ID UPI${Date.now().toString().slice(-9)}.`,
      `${c.name} কে ${fmtMoney(p.amount)} পাঠানো হয়েছে। ট্রানজ্যাকশন আইডি UPI${Date.now().toString().slice(-9)}।`
    );
    const card = `
      <div class="success-card">
        <div class="success-check">✓</div>
        <strong>${L("Payment successful", "Payment successful", "পেমেন্ট সফল")}</strong>
        <div class="pay-row"><span>To</span><strong>${c.name}</strong></div>
        <div class="pay-row"><span>Amount</span><strong>${fmtMoney(p.amount)}</strong></div>
        <div class="pay-row"><span>UPI Ref</span><strong>UPI${Date.now().toString().slice(-9)}</strong></div>
        <div class="pay-row"><span>Status</span><strong class="ok-text">Success</strong></div>
      </div>`;
    addBotMsg(text, { card, tone: "good" });
    speak(text, state.langMode);
    toast(L("Payment successful ✓", "Payment successful ✓", "পেমেন্ট সফল ✓"));
    renderAll();
  }

  /* ================= intent handlers ================= */
  function handleConfirmAnswer(p) {
    const pending = state.pending;
    if (!pending) { state.mode = "idle"; return; }

    if (p.confirm === "yes") {
      if (pending.type === "pay") {
        if (pending.step === 1 && pending.data.amount > 5000) {
          // extra confirmation for high-value payments
          pending.step = 2;
          const text = L(
            `Yeh ${fmtMoney(pending.data.amount)} hai — pakka bhejna hai? Ek baar aur haan boliye.`,
            `This is ${fmtMoney(pending.data.amount)} — are you sure? Say yes one more time.`,
            `এটা ${fmtMoney(pending.data.amount)} — নিশ্চিত? আরেকবার হ্যাঁ বলুন।`
          );
          addBotMsg(text, {
            actions: [
              { label: L("Haan, pakka ✓", "Yes, sure ✓", "হ্যাঁ, নিশ্চিত ✓"), kind: "yes", onClick: () => handleUtterance("haan") },
              { label: L("Rok do ✕", "Stop ✕", "থামাও ✕"), kind: "no", onClick: () => handleUtterance("nahi") },
            ],
          });
          speak(text, state.langMode);
          return;
        }
        openPin();
        return;
      }
      if (pending.type === "order") { executeOrder(pending.data); return; }
      if (pending.type === "record") { executeRecord(pending.data); return; }
    }

    if (p.confirm === "no") {
      state.mode = "idle";
      state.pending = null;
      say(
        "Theek hai, kuch nahi kiya. Boliye, kya karna hai?",
        "Okay, nothing was done. Tell me what to do next.",
        "ঠিক আছে, কিছু হয়নি। বলুন, কী করতে হবে?"
      );
      return;
    }

    // not a yes/no — treat as a fresh command
    state.pending = null;
    state.mode = "idle";
    route(p, true);
  }

  function executeOrder(p) {
    const qty = p.qty || 1;
    const order = Store.addOrder({
      customer: p.customer,
      product: p.product.name,
      items: `${qty} ${p.product.name.split(" (")[0].toLowerCase()}${qty > 1 ? "s" : ""}`,
      qty,
      delivery: p.delivery ? p.delivery.date.toISOString() : null,
      deliveryLabel: p.deliveryLabel || "Soon",
    });
    Store.addReminder(`${p.customer} ka order deliver karo — ${order.items}`, order.deliveryLabel);
    state.mode = "idle";
    state.pending = null;

    const left = (Store.findProduct(p.product.name) || {}).qty;
    const text = L(
      `Order save ho gaya. ${p.customer} ke liye ${order.items}, delivery ${order.deliveryLabel}. Stock ab ${left} hai. Reminder bhi set kar diya.`,
      `Order saved. ${order.items} for ${p.customer}, delivery ${order.deliveryLabel}. Stock is now ${left}. Reminder set too.`,
      `অর্ডার সেভ হয়েছে। ${p.customer} এর জন্য ${order.items}, ডেলিভারি ${order.deliveryLabel}। স্টক এখন ${left}। রিমাইন্ডারও দেওয়া হয়েছে।`
    );
    const card = `
      <div class="order-card">
        <div class="pay-row"><span>Order</span><strong>#${order.id.toUpperCase()}</strong></div>
        <div class="pay-row"><span>Customer</span><strong>${p.customer}</strong></div>
        <div class="pay-row"><span>Items</span><strong>${order.items}</strong></div>
        <div class="pay-row"><span>Delivery</span><strong>${order.deliveryLabel}</strong></div>
        <div class="pay-row"><span>Stock left</span><strong>${left}</strong></div>
        <div class="pay-row"><span>Reminder</span><strong>Set ✓</strong></div>
      </div>`;
    addBotMsg(text, { card, tone: "good" });
    speak(text, state.langMode);
    toast(L("Order saved ✓", "Order saved ✓", "অর্ডার সেভ ✓"));
    renderAll();
  }

  function executeRecord(p) {
    state.mode = "idle";
    state.pending = null;
    if (p.recordType === "expense") {
      Store.addTransaction("out", p.label || "Expense", p.amount, "Cash");
      const text = L(
        `${fmtMoney(p.amount)} kharch record ho gaya. Aaj ka kharch ab ${fmtMoney(Store.todayTotals().out)} hai.`,
        `Expense of ${fmtMoney(p.amount)} recorded. Today's spend is now ${fmtMoney(Store.todayTotals().out)}.`,
        `${fmtMoney(p.amount)} খরচ রেকর্ড হয়েছে। আজের খরচ এখন ${fmtMoney(Store.todayTotals().out)}।`
      );
      addBotMsg(text, { tone: "good" });
      speak(text, state.langMode);
    } else {
      Store.addTransaction("in", p.label || "Sale recorded", p.amount, "UPI");
      const text = L(
        `${fmtMoney(p.amount)} ki sale record ho gayi. Aaj ki kamai ab ${fmtMoney(Store.todayTotals().inn)} hai.`,
        `Sale of ${fmtMoney(p.amount)} recorded. Today's income is now ${fmtMoney(Store.todayTotals().inn)}.`,
        `${fmtMoney(p.amount)} বিক্রি রেকর্ড হয়েছে। আজের আয় এখন ${fmtMoney(Store.todayTotals().inn)}।`
      );
      addBotMsg(text, { tone: "good" });
      speak(text, state.langMode);
    }
    renderAll();
  }

  /* ================= ask handlers ================= */
  function handleAskEarnings() {
    const t = Store.todayTotals();
    const count = DB.transactions.filter((x) => Store.isToday(x.ts) && x.dir === "in").length;
    const text = L(
      `Aaj ${fmtMoney(t.inn)} aaye hain — ${count} payments. Kharch ${fmtMoney(t.out)}. Net kamai ${fmtMoney(t.inn - t.out)}.`,
      `Today you received ${fmtMoney(t.inn)} across ${count} payments. Spend is ${fmtMoney(t.out)}. Net ${fmtMoney(t.inn - t.out)}.`,
      `আজ ${fmtMoney(t.inn)} এসেছে — ${count}টি পেমেন্ট। খরচ ${fmtMoney(t.out)}। নিট ${fmtMoney(t.inn - t.out)}।`
    );
    const card = `
      <div class="pay-card">
        <div class="pay-row"><span>Money in</span><strong class="ok-text">${fmtMoney(t.inn)}</strong></div>
        <div class="pay-row"><span>Sales</span><strong>${fmtMoney(t.sales)}</strong></div>
        <div class="pay-row"><span>Expenses</span><strong class="bad-text">${fmtMoney(t.out)}</strong></div>
        <div class="pay-row"><span>Net today</span><strong>${fmtMoney(t.inn - t.out)}</strong></div>
      </div>`;
    addBotMsg(text, { card });
    speak(text, state.langMode);
  }

  function handleAskPending() {
    if (!DB.pending.length) {
      say("Sab logon ne paisa de diya. Koi bakaaya nahi.", "Everyone has paid. Nothing pending.", "সবার টাকা এসেছে। কিছু বাকি নেই।");
      return;
    }
    const lines = DB.pending.map((p) => `${p.name} — ${fmtMoney(p.amount)} (${p.sinceDays === 0 ? "aaj" : p.sinceDays + " din"})`);
    const text = L(
      `${DB.pending.length} logon ka paisa baaki hai: ${lines.join(", ")}.`,
      `${DB.pending.length} people owe you: ${lines.join(", ")}.`,
      `${DB.pending.length} জনের টাকা বাকি: ${lines.join(", ")}।`
    );
    const card = `<div class="pay-card">${DB.pending.map((p) => `
      <div class="pay-row"><span>${p.name}</span><strong>${fmtMoney(p.amount)} <small class="muted">(${p.sinceDays}d)</small></strong></div>`).join("")}
      <div class="pay-row total"><span>Total owed</span><strong>${fmtMoney(Store.pendingTotal())}</strong></div>
    </div>`;
    addBotMsg(text, { card, actions: DB.pending.slice(0, 3).map((p) => ({
      label: `Remind ${p.name.split(" ")[0]}`,
      onClick: () => remind(p.name),
    })) });
    speak(text, state.langMode);
  }

  function handleAskStock() {
    const low = DB.inventory.filter((p) => p.qty <= 5);
    const text = L(
      low.length
        ? `Stock: ${DB.inventory.map((p) => p.name.split(" (")[0] + " " + p.qty).join(", ")}. ${low.length} cheez kam hai!`
        : `Stock theek hai: ${DB.inventory.map((p) => p.name.split(" (")[0] + " " + p.qty).join(", ")}.`,
      low.length
        ? `Stock: ${DB.inventory.map((p) => p.name.split(" (")[0] + " " + p.qty).join(", ")}. ${low.length} item(s) running low!`
        : `Stock looks fine: ${DB.inventory.map((p) => p.name.split(" (")[0] + " " + p.qty).join(", ")}.`,
      low.length
        ? `স্টক: ${DB.inventory.map((p) => p.name.split(" (")[0] + " " + p.qty).join(", ")}। ${low.length}টি আইটেম কম!`
        : `স্টক ঠিক আছে: ${DB.inventory.map((p) => p.name.split(" (")[0] + " " + p.qty).join(", ")}।`
    );
    const card = `<div class="pay-card">${DB.inventory.map((p) => `
      <div class="pay-row"><span>${p.name}</span><strong class="${p.qty <= 5 ? "bad-text" : ""}">${p.qty} ${p.unit}</strong></div>`).join("")}</div>`;
    addBotMsg(text, { card });
    speak(text, state.langMode);
  }

  function handleFraud() {
    state.mode = "idle";
    state.pending = null;
    const text = L(
      "Yeh paise maangne wala request hai, bhejne wala nahi. Dhyan se!",
      "This request ASKS you to pay money — it does not send you money. Be careful!",
      "এটা টাকা চাওয়ার অনুরোধ, টাকা পাঠানোর নয়। সাবধান!"
    );
    const card = `
      <div class="fraud-card">
        <div class="fraud-ic">🛑</div>
        <strong>${L("Collect request detected", "Collect request detected", "কালেক্ট রিকোয়েস্ট পাওয়া গেছে")}</strong>
        <p>${L(
          "Ye request aap se paisa maang rahi hai. Isko kabhi accept mat kariye. BolSaathi ise khud approve nahi karega.",
          "This request is asking YOU for money. Never accept it. BolSaathi will never approve it automatically.",
          "এই অনুরোধটি আপনার কাছ থেকে টাকা চায়। কখনো গ্রহণ করবেন না। BolSaathi এটা নিজে অনুমোদন করবে না।"
        )}</p>
        <div class="fraud-demo">From: paytm.sbi.0987@ybl · Amount: ${fmtMoney(2000)}</div>
      </div>`;
    addBotMsg(text, {
      card, tone: "bad",
      actions: [{ label: L("Samajh gaya ✓", "Got it ✓", "বুঝেছি ✓"), kind: "yes", onClick: () => toast(L("Bahut accha — stay alert!", "Good — stay alert!", "ভালো — সতর্ক থাকুন!")) }],
    });
    speak(text, state.langMode);
  }

  function remind(name) {
    Store.addReminder(`Payment reminder — ${name}`, "Aaj");
    renderAll();
    const text = L(`${name} ko reminder bhej diya (demo).`, `Reminder sent to ${name} (demo).`, `${name} কে রিমাইন্ডার পাঠানো হয়েছে (ডেমো)।`);
    toast(text);
    addBotMsg(text, { tone: "good" });
    speak(text, state.langMode);
  }

  /* ================= main routing ================= */
  function route(p, isRetry) {
    switch (p.intent) {
      case "CONFIRM":
        handleConfirmAnswer(p);
        return;

      case "FRAUD":
        handleFraud();
        return;

      case "GREET": {
        say(
          "Namaste! Main BolSaathi hoon. Boliye — payment bhejo, order add karo, ya aaj ka hisaab bataun?",
          "Hello! I'm BolSaathi. Tell me — send a payment, add an order, or hear today's summary?",
          "নমস্কার! আমি BolSaathi। বলুন — পেমেন্ট পাঠান, অর্ডার দিন, না আজের হিসাব শুনুন।"
        );
        return;
      }

      case "HELP":
        setView("help");
        say(
          "Ye rahi kuch baatein. Screen par dekhiye — mic daba kar seedha boliye bhi sakte hain.",
          "Here's what I can do. See the screen — or just tap the mic and speak.",
          "এগুলো করা যায়। স্ক্রিন দেখুন — অথবা মাইক চেপে সরাসরি বলুন।"
        );
        return;

      case "ASK_EARNINGS": handleAskEarnings(); return;
      case "ASK_PENDING":  handleAskPending();  return;
      case "ASK_STOCK":    handleAskStock();    return;

      case "RECORD_EXPENSE":
      case "RECORD_SALE": {
        const type = p.intent === "RECORD_EXPENSE" ? "expense" : "sale";
        if (p.amount && p.amountExplicit) {
          state.mode = "confirm";
          state.pending = { type: "record", step: 1, data: { recordType: type, amount: p.amount, label: type === "expense" ? "Expense (voice)" : "Sale (voice)" } };
          const text = L(
            `${fmtMoney(p.amount)} ${type === "expense" ? "kharch" : "sale"} record karein?`,
            `Record ${fmtMoney(p.amount)} as ${type}?`,
            `${fmtMoney(p.amount)} ${type === "expense" ? "খরচ" : "বিক্রি"} রেকর্ড করব?`
          );
          addBotMsg(text, {
            actions: [
              { label: "Haan ✓", kind: "yes", onClick: () => handleUtterance("haan") },
              { label: "Nahi ✕", kind: "no", onClick: () => handleUtterance("nahi") },
            ],
          });
          speak(text, state.langMode);
        } else {
          state.mode = "clarify";
          state.partial = { recordType: type };
          say(
            type === "expense" ? "Kitna kharch hua? Boliye ya chuniye." : "Kitni sale hui? Boliye ya chuniye.",
            type === "expense" ? "How much was spent? Speak or pick." : "How much was the sale? Speak or pick.",
            type === "expense" ? "কত খরচ হয়েছে? বলুন বা বেছে নিন।" : "কত বিক্রি হয়েছে? বলুন বা বেছে নিন।",
            {
              actions: [100, 250, 500, 1000].map((n) => ({
                label: fmtMoney(n),
                onClick: () => handleUtterance(`${n} rupaye ${type === "expense" ? "kharch hua" : "sale hui"}`),
              })),
            }
          );
        }
        return;
      }

      case "REMIND": {
        const c = p.contact || (p.ambiguousContacts && p.ambiguousContacts[0]);
        if (c) remind(c.name);
        else {
          say(
            "Kisko reminder bhejna hai? Boliye ya chuniye.",
            "Who should I remind? Speak or pick.",
            "কাকে রিমাইন্ডার পাঠাতে হবে? বলুন বা বেছে নিন।",
            { actions: DB.pending.slice(0, 3).map((x) => ({ label: x.name.split(" ")[0], onClick: () => remind(x.name) })) }
          );
        }
        return;
      }

      case "PAY": {
        const partial = Object.assign({}, p, { amount: p.amount, contact: p.contact, ambiguousContacts: p.ambiguousContacts });
        if (partial.ambiguousContacts && partial.ambiguousContacts.length > 1 && !partial.amountExplicit && !partial.amount) {
          // ambiguous names without amount — clarify name first
        }
        if (partial.ambiguousContacts && partial.ambiguousContacts.length > 1) {
          // only block if contact not uniquely resolved
          if (!partial.contact) { askAmbiguity(partial); return; }
          // contact resolved via exact match but others share first name — fine, exact wins
        }
        if (!partial.contact && partial.ambiguousContacts && partial.ambiguousContacts.length > 1) { askAmbiguity(partial); return; }
        if (!partial.amount && partial.contact) { askAmount(partial); return; }
        if (!partial.contact && !partial.amount) { askContact(partial); return; }
        if (!partial.contact) { askContact(partial); return; }
        if (!partial.amount) { askAmount(partial); return; }
        if (partial.amountExplicit || partial.amount >= 1) confirmPay(partial);
        return;
      }

      case "ORDER_ADD": {
        const partial = {
          customer: p.contact ? p.contact.name : null,
          product: p.product,
          qty: p.qty,
          delivery: p.delivery,
          deliveryLabel: p.deliveryLabel,
        };
        // If a first-name ambiguity exists for order customer, pick first (orders are lower-risk) — still ask if unclear
        if (!partial.customer && p.ambiguousContacts && p.ambiguousContacts.length) partial.customer = p.ambiguousContacts[0].name;
        if (!partial.customer || !partial.product || !partial.qty || !partial.deliveryLabel) {
          askOrderField(partial);
          return;
        }
        confirmOrder(partial);
        return;
      }

      case "UNKNOWN":
      default: {
        state.attempts += 1;
        if (state.attempts >= 2) {
          state.attempts = 0;
          say(
            "Maaf kijiye, samajh nahi aaya. Neeche ke bade buttons se chuniye, ya shabd dobara boliye.",
            "Sorry, I didn't understand. Use the big buttons below, or please try again.",
            "মাফ করবেন, বুঝতে পারিনি। নিচের বড় বোতাম থেকে বেছে নিন বা আবার বলুন।",
            { tone: "warn" }
          );
          openFallback();
        } else {
          say(
            "Maaf kijiye, dobara boliye. Amount aur naam clear boliye.",
            "Sorry, please repeat. Say the amount and name clearly.",
            "মাফ করবেন, আবার বলুন। পরিমাণ ও নাম স্পষ্ট বলুন।",
            { tone: "warn" }
          );
        }
        return;
      }
    }
  }

  /* ================= clarification continuation ================= */
  function tryContinuePartial(p) {
    const partial = state.partial;
    if (!partial) return false;

    if (partial.recordType) {
      const a = p.amount || (p.amountCandidates[0] && p.amountCandidates[0].value);
      if (a) {
        state.mode = "confirm";
        state.pending = { type: "record", step: 1, data: { recordType: partial.recordType, amount: a, label: partial.recordType === "expense" ? "Expense (voice)" : "Sale (voice)" } };
        state.partial = null;
        const text = L(`${fmtMoney(a)} record karein?`, `Record ${fmtMoney(a)}?`, `${fmtMoney(a)} রেকর্ড করব?`);
        addBotMsg(text, {
          actions: [
            { label: "Haan ✓", kind: "yes", onClick: () => handleUtterance("haan") },
            { label: "Nahi ✕", kind: "no", onClick: () => handleUtterance("nahi") },
          ],
        });
        speak(text, state.langMode);
        return true;
      }
      return false;
    }

    // fill amount
    if (!partial.amount && p.amount) partial.amount = p.amount;
    if (!partial.amount && p.amountCandidates.length) {
      const c = p.amountCandidates[0];
      partial.amount = c.value;
    }
    // fill / resolve contact
    if (!partial.contact && p.contact) partial.contact = p.contact;
    if (!partial.contact && p.ambiguousContacts && p.ambiguousContacts.length) {
      partial.ambiguousContacts = p.ambiguousContacts;
      partial.contact = null;
    }
    // fill order fields
    if (partial.customer !== undefined) {
      if (!partial.customer && p.contact) partial.customer = p.contact.name;
      if (!partial.customer && p.ambiguousContacts && p.ambiguousContacts.length) partial.customer = p.ambiguousContacts[0].name;
      if (!partial.product && p.product) partial.product = p.product;
      if (!partial.qty && p.qty) partial.qty = p.qty;
      if (!partial.deliveryLabel && p.deliveryLabel) { partial.delivery = p.delivery; partial.deliveryLabel = p.deliveryLabel; }
      const missing = !partial.customer || !partial.product || !partial.qty || !partial.deliveryLabel;
      if (missing) { askOrderField(partial); return true; }
      state.partial = null;
      confirmOrder(partial);
      return true;
    }

    // payment continuation
    if (!partial.contact && partial.ambiguousContacts && partial.ambiguousContacts.length) {
      askAmbiguity(partial);
      return true;
    }
    if (!partial.contact) { askContact(partial); return true; }
    if (!partial.amount) { askAmount(partial); return true; }
    state.partial = null;
    confirmPay(partial);
    return true;
  }

  /* ================= utterance entry ================= */
  function handleUtterance(raw, confidence) {
    const text = String(raw || "").trim();
    if (!text) return;
    closeFallback();
    addUserMsg(text);

    const p = NLP.parse(text);

    // low-confidence speech → ask to repeat (never guess money)
    if (typeof confidence === "number" && confidence < 0.55 && p.intent !== "CONFIRM" && p.intent !== "FRAUD") {
      state.attempts += 1;
      say(
        "Maaf kijiye, thoda saaf nahi sunayi diya. Dobara boliye.",
        "Sorry, I couldn't hear that clearly. Please say it again.",
        "মাফ করবেন, স্পষ্ট শুনা যায়নি। আবার বলুন।",
        { tone: "warn" }
      );
      return;
    }

    if (state.mode === "confirm" && p.intent === "CONFIRM") {
      state.attempts = 0;
      handleConfirmAnswer(p);
      return;
    }
    if (state.mode === "confirm" && p.intent !== "CONFIRM") {
      // user said something else — drop pending and route fresh
      state.pending = null;
      state.mode = "idle";
    }

    if (state.mode === "clarify") {
      const continued = tryContinuePartial(p);
      if (continued) { state.attempts = 0; return; }
      // couldn't fill anything — ask again
      state.attempts += 1;
      if (state.attempts >= 2) {
        state.attempts = 0;
        say(
          "Maaf kijiye, samajh nahi aaya. Buttons se chuniye.",
          "Sorry, I didn't get that. Please use the buttons.",
          "মাফ করবেন, বুঝতে পারিনি। বোতাম থেকে বেছে নিন।",
          { tone: "warn" }
        );
        openFallback();
      } else {
        say(
          "Dobara boliye — ya neeche se chuniye.",
          "Please try again — or pick from below.",
          "আবার বলুন — অথবা নিচ থেকে বেছে নিন।",
          { tone: "warn" }
        );
      }
      return;
    }

    state.attempts = 0;
    route(p, false);
  }

  /* ================= speech recognition ================= */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;
  let recLang = "hi-IN";

  function currentRecogLang() {
    return (LANGS.find((l) => l.id === state.langMode) || LANGS[0]).recog;
  }

  function setMicState(mode) {
    const btn = $("#micBtn");
    const label = $("#micLabel");
    const live = $("#liveTranscript");
    btn.classList.toggle("listening", mode === "listening");
    btn.classList.toggle("working", mode === "working");
    if (mode === "listening") {
      label.textContent = L("Suniye…", "Listening…", "শুনছি…");
      label.classList.remove("hidden");
      live.classList.remove("hidden");
      $("#liveText").textContent = L("Boliye…", "Speak now…", "বলুন…");
    } else if (mode === "working") {
      label.textContent = L("Soch rahi hoon…", "Thinking…", "ভাবছি…");
      label.classList.remove("hidden");
      live.classList.add("hidden");
    } else {
      label.classList.add("hidden");
      live.classList.add("hidden");
    }
  }

  function initRecog() {
    if (!SR) return null;
    const r = new SR();
    r.lang = currentRecogLang();
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 1;

    r.onstart = () => {
      state.listening = true;
      setMicState("listening");
    };
    r.onresult = (ev) => {
      let interim = "", final = "", conf = 1;
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (res.isFinal) {
          final += res[0].transcript;
          conf = typeof res[0].confidence === "number" && res[0].confidence > 0 ? res[0].confidence : 1;
        } else {
          interim += res[0].transcript;
        }
      }
      if (interim) $("#liveText").textContent = interim;
      if (final) {
        setMicState("working");
        setTimeout(() => handleUtterance(final.trim(), conf), 150);
      }
    };
    r.onerror = (ev) => {
      state.listening = false;
      setMicState("idle");
      if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
        showPreviewBanner();
        openFallback();
        $("#typeInput").focus();
      } else if (ev.error === "no-speech" || ev.error === "audio-capture") {
        say(
          "Kuch nahi sunayi diya. Mic ke paas aake, phir se boliye.",
          "I couldn't hear anything. Move closer to the mic and try again.",
          "কিছু শোনা যায়নি। মাইকের কাছে এসে আবার বলুন।",
          { tone: "warn" }
        );
      } else if (ev.error === "aborted") {
        // user cancelled — silent
      } else {
        toast(L("Mic problem — neeche likh kar bhi bol sakte hain.", "Mic issue — you can also type below.", "মাইক সমস্যা — নিচে লিখেও বলতে পারেন।"));
      }
    };
    r.onend = () => {
      state.listening = false;
      if (!$("#micBtn").classList.contains("working")) setMicState("idle");
    };
    return r;
  }

  function toggleMic() {
    if (!SR) {
      showPreviewBanner();
      openFallback();
      $("#typeInput").focus();
      toast(L("Preview me mic block ho sakta hai — buttons ya typing use karein.", "Mic may be blocked in preview — use buttons or typing.", "প্রিভিউয়ে মাইক বন্ধ থাকতে পারে — বোতাম বা টাইপ ব্যবহার করুন।"));
      return;
    }
    if (state.listening) {
      try { rec && rec.stop(); } catch (e) {}
      return;
    }
    try {
      if (!rec) rec = initRecog();
      rec.lang = currentRecogLang();
      rec.start();
    } catch (e) {
      // already started
      try { rec.stop(); } catch (e2) {}
      setTimeout(() => { try { rec.start(); } catch (e3) {} }, 300);
    }
  }

  /* ================= fallback sheet ================= */
  function openFallback() { $("#fallback").classList.remove("hidden"); }
  function closeFallback() { $("#fallback").classList.add("hidden"); }

  function showPreviewBanner() {
    $("#previewBanner").classList.remove("hidden");
  }

  /* ================= boot ================= */
  function greet() {
    const t = Store.todayTotals();
    $("#greetTitle").textContent = L(
      "Namaste! Boliye, kya karna hai?",
      "Namaste! Tell me what you'd like to do.",
      "নমস্কার! বলুন, কী করতে হবে?"
    );
    $("#greetSub").textContent = L(
      `Aaj ${fmtMoney(t.inn)} aaye hain. Mic dabaiye ya buttons chuniye.`,
      `You've received ${fmtMoney(t.inn)} today. Tap the mic or pick a button.`,
      `আজ ${fmtMoney(t.inn)} এসেছে। মাইক চাপুন বা বোতাম বেছে নিন।`
    );
    addBotMsg(L(
      "Namaste! Boliye, kya karna hai? Jaise — “Ramesh ko 500 rupaye bhejo”.",
      "Namaste! Tell me what to do. For example — “Send ₹500 to Ramesh”.",
      "নমস্কার! বলুন কী করতে হবে। যেমন — “রমেশকে ৫০০ টাকা পাঠাও”।"
    ));
  }

  function bindUI() {
    // mic
    $("#micBtn").addEventListener("click", toggleMic);

    // quick chips
    $("#chips").addEventListener("click", (e) => {
      const b = e.target.closest("[data-say]");
      if (b) handleUtterance(b.dataset.say);
    });

    // fallback sheet
    $("#fallback").addEventListener("click", (e) => {
      const b = e.target.closest("[data-say]");
      if (b) handleUtterance(b.dataset.say);
    });
    $("#fallbackClose").addEventListener("click", closeFallback);

    // typing bar
    $("#typeForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const v = $("#typeInput").value;
      $("#typeInput").value = "";
      if (v.trim()) handleUtterance(v);
    });

    // nav
    $("#bottomnav").addEventListener("click", (e) => {
      const b = e.target.closest(".nav-btn");
      if (b) setView(b.dataset.view);
    });
    document.addEventListener("click", (e) => {
      const g = e.target.closest("[data-goto]");
      if (g) setView(g.dataset.goto);
      const r = e.target.closest("[data-remind]");
      if (r) remind(r.dataset.remind);
    });

    // language pill
    $("#langBtn").addEventListener("click", () => {
      const i = LANGS.findIndex((l) => l.id === state.langMode);
      state.langMode = LANGS[(i + 1) % LANGS.length].id;
      $("#langBtn").textContent = (LANGS.find((l) => l.id === state.langMode)).label;
      if (rec) { try { rec.lang = currentRecogLang(); } catch (e) {} }
      greet();
      renderAll();
      toast(L("Language: हिन्दी — English aur বাংলা bhi chalega.", "Language: English — Hindi and Bengali also work.", "ভাষা: বাংলা — হিন্দি ও ইংরেজিও চলবে।"));
    });

    // PIN keypad
    $("#keypad").addEventListener("click", (e) => {
      const b = e.target.closest("[data-k]");
      if (!b) return;
      const k = b.dataset.k;
      if (k === "clear") pinBuffer = "";
      else if (k === "back") pinBuffer = pinBuffer.slice(0, -1);
      else if (pinBuffer.length < 4) pinBuffer += k;
      updatePinDots();
      if (pinBuffer.length === 4) setTimeout(onPinComplete, 250);
    });
    $("#pinCancel").addEventListener("click", () => {
      closePin();
      state.mode = "idle";
      state.pending = null;
      say(
        "Payment cancel kar diya. Koi paisa nahi gaya.",
        "Payment cancelled. No money was sent.",
        "পেমেন্ট বাতিল করা হয়েছে। কোনো টাকা যায়নি।"
      );
    });

    // detect mic support for banner
    if (!SR) showPreviewBanner();
    else {
      // feature probe: preview frames often block mic
      if (window.self !== window.top) showPreviewBanner();
    }
  }

  function boot() {
    bindUI();
    renderAll();
    setView("home");
    greet();
    setMicState("idle");
    // welcome nudge after a beat
    setTimeout(() => {
      if (chat.children.length <= 1) {
        addBotMsg(L(
          "Aap “Aaj kitne paise aaye?” ya “Order add karo” bol kar shuru kar sakte hain.",
          "Try saying “How much money came in today?” or “Add an order”.",
          "বলে শুরু করুন — “আজ কত টাকা এসেছে?” বা “অর্ডার যোগ করো”।"
        ));
      }
    }, 2500);
  }

  document.addEventListener("DOMContentLoaded", boot);
})();
