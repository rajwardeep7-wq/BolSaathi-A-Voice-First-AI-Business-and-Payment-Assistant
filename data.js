/* BolSaathi — mock data store (prototype sample data) */
"use strict";

function todayAt(h, m) {
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.getTime();
}

function daysAgoAt(n, h, m) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(h, m, 0, 0);
  return d.getTime();
}

const DB = {
  user: {
    name: "Deep",
    shop: "Deep General Store",
    upiId: "deepstore@okaxis",
    maskedAccount: "****4821",
  },

  /* ---------- mock contact list ---------- */
  contacts: [
    { id: "c1", name: "Ramesh Kumar",   first: "ramesh",  phone: "98765 43210", upi: "rameshk@okhdfc", account: "****4821", tag: "Supplier"  },
    { id: "c2", name: "Ramesh Yadav",   first: "ramesh",  phone: "98123 45678", upi: "rameshy@oksbi",  account: "****9034", tag: "Customer" },
    { id: "c3", name: "Rahul",          first: "rahul",   phone: "99001 12233", upi: "rahul@okicici",  account: "****7712", tag: "Customer" },
    { id: "c4", name: "Priya Sharma",   first: "priya",   phone: "98200 44556", upi: "priyas@okaxis",  account: "****3390", tag: "Friend"    },
    { id: "c5", name: "Amit Traders",   first: "amit",    phone: "98310 77889", upi: "amitr@okbob",    account: "****1123", tag: "Supplier"  },
    { id: "c6", name: "Maaji",          first: "maaji",   phone: "94300 10101", upi: "maaji@okupi",    account: "****0001", tag: "Family"    },
    { id: "c7", name: "Sunita Devi",    first: "sunita",  phone: "91220 33445", upi: "sunitad@okaxis", account: "****5566", tag: "Customer" },
    { id: "c8", name: "Lakhan Yadav",   first: "lakhan",  phone: "90070 55667", upi: "lakhany@oksbi",  account: "****8899", tag: "Customer" },
  ],

  /* ---------- inventory ---------- */
  inventory: [
    { id: "i1", name: "Shirt (Cotton, Blue)", aliases: ["shirt", "shirts", "कमीज", "শার্ট"], qty: 14, price: 450, unit: "pcs" },
    { id: "i2", name: "Trousers",             aliases: ["trouser", "trousers", "pant", "pants", "पैंट", "প্যান্ট"], qty: 8, price: 600, unit: "pcs" },
    { id: "i3", name: "Saree (Cotton)",       aliases: ["saree", "sarees", "साड़ी", "শাড়ি"], qty: 5, price: 900, unit: "pcs" },
    { id: "i4", name: "Kurta",                aliases: ["kurta", "kurtas", "कुर्ता", "কুর্তা"], qty: 12, price: 500, unit: "pcs" },
    { id: "i5", name: "Dupatta",              aliases: ["dupatta", "dupattas", "दुपट्टা", "দোপাট্টা"], qty: 20, price: 150, unit: "pcs" },
    { id: "i6", name: "Kids T-shirt",         aliases: ["kids t-shirt", "kids tshirt", "t-shirt", "tshirt", "t shirts", "बच्चों की टी-शर्ट"], qty: 3, price: 250, unit: "pcs" },
  ],

  /* ---------- orders ---------- */
  orders: [
    { id: "o1", customer: "Rahul",   items: "2 shirts",        product: "Shirt (Cotton, Blue)", qty: 2, delivery: null, deliveryLabel: "Friday", status: "pending", created: daysAgoAt(0, 11, 20) },
    { id: "o2", customer: "Sunita Devi", items: "1 saree",     product: "Saree (Cotton)",       qty: 1, delivery: null, deliveryLabel: "Tomorrow", status: "pending", created: daysAgoAt(1, 17, 5) },
    { id: "o3", customer: "Lakhan Yadav", items: "3 kurtas",   product: "Kurta",                qty: 3, delivery: null, deliveryLabel: "Delivered", status: "done", created: daysAgoAt(2, 12, 40) },
  ],

  /* ---------- transactions (today + recent) ---------- */
  transactions: [
    { id: "t1", ts: todayAt(9, 40),  dir: "in",  label: "Sale — 1 shirt",        amount: 450, channel: "Cash" },
    { id: "t2", ts: todayAt(10, 15), dir: "in",  label: "Sale — 2 dupattas",     amount: 300, channel: "UPI" },
    { id: "t3", ts: todayAt(11, 5),  dir: "out", label: "Transport (thela)",     amount: 200, channel: "Cash" },
    { id: "t4", ts: todayAt(12, 30), dir: "in",  label: "Sale — 1 kurta",        amount: 500, channel: "UPI" },
    { id: "t5", ts: todayAt(13, 10), dir: "out", label: "Tea & snacks",          amount: 50,  channel: "Cash" },
    { id: "t6", ts: todayAt(15, 25), dir: "in",  label: "Sale — 1 trousers",     amount: 600, channel: "UPI" },
    { id: "t7", ts: todayAt(16, 45), dir: "in",  label: "Sale — Sunita (part)",  amount: 300, channel: "UPI" },
    { id: "t8", ts: daysAgoAt(1, 18, 0), dir: "out", label: "Wholesale vegetables", amount: 250, channel: "Cash" },
    { id: "t9", ts: daysAgoAt(1, 12, 0), dir: "in",  label: "Sale — saree",         amount: 900, channel: "UPI" },
  ],

  /* ---------- pending payments (who owes the user) ---------- */
  pending: [
    { id: "p1", name: "Rahul",         amount: 800,  sinceDays: 2, note: "3 shirts ka udhaar" },
    { id: "p2", name: "Sunita Devi",   amount: 450,  sinceDays: 5, note: "Saree ka balance" },
    { id: "p3", name: "Lakhan Yadav",  amount: 1200, sinceDays: 0, note: "Kurtas ka payment" },
  ],

  /* ---------- reminders ---------- */
  reminders: [
    { id: "r1", text: "Rahul ko Friday se pehle payment reminder", due: "Friday", done: false },
  ],

  /* ---------- suspicious collect requests (fraud demo) ---------- */
  collectRequests: [
    { id: "s1", from: "Unknown UPI: paytm.sbi.0987@ybl", amount: 2000, suspicious: true },
  ],
};

/* Mutations used by the voice flows */
const Store = {
  _seq: 100,
  uid(prefix) { return prefix + (++this._seq); },

  isToday(ts) {
    const a = new Date(ts), b = new Date();
    return a.getDate() === b.getDate() && a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear();
  },

  todayTotals() {
    let inn = 0, out = 0, sales = 0, expenses = 0;
    for (const t of DB.transactions) {
      if (!this.isToday(t.ts)) continue;
      if (t.dir === "in") { inn += t.amount; if (/sale/i.test(t.label)) sales += t.amount; }
      else { out += t.amount; expenses += t.amount; }
    }
    return { inn, out, sales, expenses };
  },

  recentTx(n) {
    return DB.transactions.slice().sort((a, b) => b.ts - a.ts).slice(0, n);
  },

  addTransaction(dir, label, amount, channel) {
    const t = { id: this.uid("t"), ts: Date.now(), dir, label, amount, channel: channel || "Cash" };
    DB.transactions.push(t);
    return t;
  },

  findProduct(name) {
    const n = (name || "").toLowerCase();
    for (const p of DB.inventory) {
      if (p.name.toLowerCase().includes(n) && n.length >= 3) return p;
      for (const a of p.aliases) if (n.includes(a) || a.includes(n)) return p;
    }
    return null;
  },

  addOrder(o) {
    const order = Object.assign({ id: this.uid("o"), status: "pending", created: Date.now() }, o);
    DB.orders.unshift(order);
    if (order.product) {
      const p = this.findProduct(order.product);
      if (p && order.qty) p.qty = Math.max(0, p.qty - order.qty);
    }
    return order;
  },

  addReminder(text, due) {
    const r = { id: this.uid("r"), text, due: due || "Soon", done: false };
    DB.reminders.unshift(r);
    return r;
  },

  pendingTotal() {
    return DB.pending.reduce((s, p) => s + p.amount, 0);
  },
};
