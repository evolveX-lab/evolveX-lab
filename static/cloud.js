/* The website's online side: Google/email login and the data behind the admin panel (Firebase).
   The pages keep talking to "/api/..."; on GitHub Pages those calls are answered here.
   Who may read or write what is enforced by firestore.rules, not by this file. */
(() => {
  if (!window.FIREBASE || !window.firebase) return;            // not set up yet: the plain website
  const BASE = window.STATIC, ADMIN = BASE.admin;
  window.CLOUD = true; window.LOGIN_URL = "login.html"; window.OUT = { email: BASE.email, whatsapp: BASE.whatsapp }; delete window.STATIC;
  firebase.initializeApp(window.FIREBASE);
  const auth = firebase.auth(), db = firebase.firestore();
  // some networks and ad blockers stall the normal connection: let Firestore fall back by itself
  db.settings?.({ experimentalAutoDetectLongPolling: true, merge: true });
  const quick = (promise, fallback) => Promise.race([promise.catch(() => fallback), new Promise(done => setTimeout(done, 3500, fallback))]);
  const now = () => firebase.firestore.FieldValue.serverTimestamp();
  const ready = new Promise(done => { const stop = auth.onAuthStateChanged(u => { stop(); done(u); }); });
  const isAdmin = u => !!u && u.emailVerified && (u.email || "").toLowerCase() === ADMIN;
  const page = location.pathname.split("/").pop().replace(".html", "") || "index";

  const clone = v => JSON.parse(JSON.stringify(v));
  let siteCache;
  const content = () => siteCache ||= db.doc("site/content").get().then(d => d.data() || {}, e => { siteCache = null; throw e; });
  // strict: for the admin's own editing, where showing the starting text instead of the saved one would lose it
  async function site(strict) {
    const saved = await (strict ? content() : quick(content(), {})), out = clone(BASE.site);
    for (const k of ["images", "team", "texts", "blocks"]) if (saved[k]) out[k] = saved[k];
    for (const k of ["company", "contact"]) if (saved[k]) out[k] = { ...out[k], ...saved[k] };
    return out;
  }
  const starting = () => BASE.data["/api/products"].map(p => ({ ...p, id: String(p.id) }));
  async function products(strict) {
    const saved = async () => {
      if (!(await content()).productsSaved) return starting();
      const all = await db.collection("products").get();
      return all.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => (a.n || 0) - (b.n || 0));
    };
    return strict ? saved() : quick(saved(), starting());
  }
  async function seedProducts() {        // the first edit copies the starting products into the database
    if ((await content()).productsSaved) return;
    const batch = db.batch();
    for (const [n, { id, ...p }] of BASE.data["/api/products"].entries()) batch.set(db.collection("products").doc(String(id)), { ...p, n });
    batch.set(db.doc("site/content"), { productsSaved: true }, { merge: true });
    await batch.commit(); siteCache = null;
  }
  async function plans() {
    const saved = await quick(db.doc("site/plans").get().then(d => d.data() || {}), {});
    return { ...clone(BASE.data["/api/plans"]), ...saved };
  }

  /* pictures are stored in the database itself (the free plan has no file storage), so they are made small */
  function shrink(file) {
    return new Promise((done, fail) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const scale = Math.min(1, 700 / Math.max(img.width, img.height)), c = document.createElement("canvas");
        c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        done(c.toDataURL("image/webp", 0.75));
      };
      img.onerror = () => fail(new Refused("That is not a picture")); img.src = url;
    });
  }

  class Refused extends Error { constructor(message, status = 400) { super(message); this.status = status; } }
  const need = (ok, message, status) => { if (!ok) throw new Refused(message, status); };
  const line = (v, n) => String(v ?? "").split(/\s+/).join(" ").trim().slice(0, n);
  const PHONE = /^(\+?88)?01[3-9]\d{8}$/;
  async function user() { await ready; need(auth.currentUser, "Please log in first", 401); return auth.currentUser; }
  async function admin() { const u = await user(); need(isAdmin(u), "Admin only", 403); return u; }
  const ordersOf = async (type) => (await db.collection("orders").where("type", "==", type).get()).docs
    .map(d => ({ ...d.data(), id: d.id })).filter(o => !o.hiddenByAdmin).sort((a, b) => (b.created?.seconds || 0) - (a.created?.seconds || 0));
  async function place(u, type, fields) {
    const ref = await db.collection("orders").add({ uid: u.uid, email: u.email, type, status: "pending", created: now(), ...fields });
    return { id: ref.id.slice(0, 6) };
  }
  const priceOf = (cfg, ids) => cfg.items.filter(i => (ids || []).includes(i.id));

  /* only what is over can be removed from a list; a message is never "in progress" */
  const over = o => o.type === "project" || ["delivered", "cancelled", "rejected"].includes(o.status);

  const STEPS = ["pending", "confirmed", "packed", "shipped", "delivered", "cancelled"];
  const count = v => Math.min(5, Math.max(1, parseInt(v, 10) || 1));      // a customer's number is never trusted
  /* what an order holds, with prices from the shop's own list (or as saved when the admin confirmed it) */
  async function view(o, catalogue, price, cfg) {
    let lines = [];
    if (o.type === "cart") lines = o.lines || (Array.isArray(o.items) ? o.items : []).map(i => {
      const p = catalogue.find(p => p.id === String(i?.id)), qty = count(i?.qty);
      return { title: p ? p.title : "Removed product", qty, price: p ? priced(p, price) : 0 };
    });
    else if (o.type === "robot") lines = [{ title: "DeskMATE", qty: count(o.qty), price: amount(price) }];
    else if (o.type === "plan") lines = priceOf(cfg, o.items).map(i => ({ title: i.name, qty: 1, price: i.price }));
    return { ...o, short: o.id.slice(0, 6), lines, total: o.total ?? lines.reduce((a, l) => a + l.price * l.qty, 0), estimate: o.total == null };
  }
  async function views(orders) {
    const [catalogue, s, cfg] = await Promise.all([products(), site(), plans()]);
    return Promise.all(orders.map(o => view(o, catalogue, s.company.price, cfg)));
  }
  async function cartOrder(body) {
    const u = await user(), name = line(body.name, 60), phone = line(body.phone, 15), address = line(body.address, 300), trx = line(body.trx, 30).toUpperCase();
    const catalogue = await products(true), cfg = await plans();
    const items = (Array.isArray(body.items) ? body.items : []).filter(i => catalogue.some(p => p.id === String(i?.id) && p.status !== "soon")).slice(0, 20).map(i => ({ id: String(i.id), qty: count(i.qty) }));
    need(items.length, "Your cart is empty"); need(name.length >= 2, "Enter your name"); need(PHONE.test(phone), "Enter a valid Bangladeshi mobile number"); need(address.length >= 10, "Enter the full address");
    const m = cfg.methods.find(m => m.id === body.method);
    need(!body.method || m, "Choose how you pay");
    if (m) need(/^[A-Z0-9\-]{6,30}$/.test(trx) && !/^\d{13,19}$/.test(trx), "Enter the Transaction ID from your payment message");
    const placed = await place(u, "cart", { items, name, phone, address, method: m ? m.name : "Cash on delivery", trx: m ? trx : "" });
    await quick(db.doc("profiles/" + u.uid).set({ name, phone, address }), null);
    return placed;
  }

  async function saveSite(d) {
    await admin();
    const saved = {};
    for (const k of ["company", "contact", "images", "team", "blocks"]) if (d[k]) saved[k] = d[k];
    if (d.texts) {
      saved.texts = {};
      for (const t of BASE.texts) {
        const v = d.texts[t.key]; if (!v) continue;
        const en = line(v.en, 600) || t.default_en, bn = line(v.bn, 600) || t.default_bn;
        if (en !== t.default_en || bn !== t.default_bn) saved.texts[t.key] = { en, bn };
      }
    }
    for (const m of saved.team || []) need(line(m.name, 80), "Every person needs a name");
    // each saved part replaces the old one completely
    await db.doc("site/content").set(saved, { mergeFields: Object.keys(saved) }); siteCache = null;
    return { ok: true };
  }

  async function route(method, url, body) {
    const [path] = url.split("?"), id = path.split("/").pop();
    if (path === "/api/shop") return { price: (await site()).company.price || "" };
    if (path === "/api/cart/order") return cartOrder(body);
    if (path === "/api/my/profile") {
      const u = await user(), ref = db.doc("profiles/" + u.uid);
      if (method === "GET") return (await ref.get()).data() || { name: u.displayName || "" };
      await ref.set({ name: line(body.name, 60), phone: line(body.phone, 15), address: line(body.address, 300) });
      return { ok: true };
    }
    if (path === "/api/my/orders") {
      const u = await user();
      const mine = (await db.collection("orders").where("uid", "==", u.uid).get()).docs.map(d => ({ ...d.data(), id: d.id }));
      return views(mine.filter(o => !o.hiddenByUser).sort((a, b) => (b.created?.seconds || 0) - (a.created?.seconds || 0)));
    }
    if (path === "/api/my/orders/delete") {
      const u = await user();
      const mine = (await db.collection("orders").where("uid", "==", u.uid).get()).docs.map(d => ({ ...d.data(), id: d.id }));
      // the shop keeps its record: the order only leaves this customer's history
      const gone = mine.filter(o => (body.ids || []).includes(o.id) && over(o));
      for (const o of gone) await db.collection("orders").doc(o.id).update({ hiddenByUser: true });
      return { removed: gone.length };
    }
    if (path === "/api/admin/delete") {
      await admin();
      let removed = 0;
      for (const id of body.ids || []) {
        const ref = db.collection("orders").doc(id), o = (await ref.get()).data();
        if (!o || !over(o)) continue;
        // an order the customer still has in their history is only put away; otherwise it is erased
        if (o.type === "project" || o.hiddenByUser) await ref.delete(); else await ref.update({ hiddenByAdmin: true });
        removed++;
      }
      return { removed };
    }
    if (path === "/api/cart/orders") { await admin(); return views(await ordersOf("cart")); }
    if (path.startsWith("/api/cart/orders/")) {
      await admin(); need(STEPS.includes(body.status), "Unknown status");
      const ref = db.collection("orders").doc(id), [o] = await views([{ ...(await ref.get()).data(), id }]);
      const total = /^\d+$/.test(String(body.total ?? "")) ? +body.total : o.total;
      // prices are written down now, so a later price change does not change this order
      await ref.update({ status: body.status, note: line(body.note, 200), total, lines: o.lines });
      return { ok: true };
    }
    if (path === "/api/site/photo") { await admin(); return { url: await shrink(body.get("photo")) }; }
    if (path === "/api/site" && method === "GET") {
      await admin(); const s = await site(true);
      return { ...s, texts: BASE.texts.map(t => ({ ...t, en: s.texts[t.key]?.en || t.default_en, bn: s.texts[t.key]?.bn || t.default_bn })) };
    }
    if (path === "/api/site") return saveSite(body);
    if (path === "/api/products" && method === "GET") return products(isAdmin(auth.currentUser));
    if (path === "/api/products") {
      await admin(); await seedProducts();
      const f = Object.fromEntries(body), photo = f.photo && f.photo.size ? await shrink(f.photo) : "";
      need(line(f.title, 80), "Check the fields");
      const row = { kind: f.kind, status: f.status, title: line(f.title, 80), title_bn: line(f.title_bn, 80), summary: String(f.summary || "").slice(0, 2000), summary_bn: String(f.summary_bn || "").slice(0, 2000), price: line(f.price, 30) };
      if (photo) row.image = photo;
      const ref = f.id ? db.collection("products").doc(f.id) : db.collection("products").doc();
      await ref.set(f.id ? row : { image: "", link: "", n: Date.now(), ...row }, { merge: true });
      return { ok: true };
    }
    if (path.startsWith("/api/products/")) { await admin(); await seedProducts(); await db.collection("products").doc(id).delete(); return { ok: true }; }
    if (path === "/api/plans" && method === "GET") return plans();
    if (path === "/api/plans") {
      await admin();
      const next = { updated: new Date().toISOString().slice(0, 10) }, ident = row => row.id || Math.random().toString(36).slice(2, 10);
      if (body.items) next.items = body.items.map(i => {
        need(line(i.name, 80) && ["server", "ai"].includes(i.group), "Every package needs a type and a name");
        need(/^\d+$/.test(i.price) && +i.price > 0, "Price must be a number in taka");
        return { id: ident(i), group: i.group, name: line(i.name, 80), price: +i.price, ram: +i.ram || 0, disk: +i.disk || 0, provider: line(i.provider, 40), note: line(i.note, 160) };
      });
      if (body.methods) next.methods = body.methods.map(m => {
        need(line(m.name, 30), "Every payment method needs a name");
        need(/^[0-9+\- ]{6,40}$/.test(line(m.number, 40)), "Check the number (digits only)");
        need(!/\b(cvv|cvc|pin|otp|password|passcode|expiry|exp date|valid thru)\b/i.test(`${m.name} ${m.holder} ${m.note}`), "Never publish a CVV, PIN, OTP, password or card expiry date");
        return { id: ident(m), name: line(m.name, 30), kind: m.kind, number: line(m.number, 40), holder: line(m.holder, 60), note: line(m.note, 160), logo: m.logo || "" };
      });
      await db.doc("site/plans").set(next, { merge: true });
      return { ok: true };
    }
    if (path === "/api/shop/order") {
      const u = await user(), name = line(body.name, 60), phone = line(body.phone, 15), address = line(body.address, 300);
      need(name.length >= 2, "Enter your name"); need(PHONE.test(phone), "Enter a valid Bangladeshi mobile number"); need(address.length >= 10, "Enter the full address");
      return place(u, "robot", { name, phone, address, qty: Math.min(5, Math.max(1, +body.qty || 1)) });
    }
    if (path === "/api/asks" && method === "POST") {
      const u = await user(), name = line(body.name, 60), phone = line(body.phone, 15), details = String(body.details || "").trim().slice(0, 1000);
      need(name.length >= 2 && PHONE.test(phone) && details.length >= 10, "Check name, mobile and details");
      return place(u, "project", { name, phone, details });
    }
    if (path === "/api/plans/order") {
      const u = await user(), cfg = await plans(), picked = priceOf(cfg, body.items), phone = line(body.phone, 15), trx = line(body.trx, 30).toUpperCase();
      need(picked.length, "Choose one server and/or one AI credit"); need(PHONE.test(phone), "Enter a valid Bangladeshi mobile number");
      const m = cfg.methods.find(m => m.id === body.method);
      if (cfg.methods.length) { need(m, "Choose how you paid"); need(/^[A-Z0-9\-]{6,30}$/.test(trx) && !/^\d{13,19}$/.test(trx), "Enter the Transaction ID from your payment message"); }
      return place(u, "plan", { items: picked.map(i => i.id), phone, method: m ? m.name : "", trx: m ? trx : "" });
    }
    if (path === "/api/shop/orders") { await admin(); return ordersOf("robot"); }
    if (path === "/api/asks") { await admin(); return ordersOf("project"); }
    if (path === "/api/plans/orders") {
      await admin(); const cfg = await plans();
      // the price is worked out here from today's packages, never taken from the customer
      return (await ordersOf("plan")).map(o => { const p = priceOf(cfg, o.items); return { ...o, name: o.email.split("@")[0], item: p.map(i => i.name).join(" + "), price: p.reduce((a, i) => a + i.price, 0) }; });
    }
    if (path.startsWith("/api/plans/orders/")) {
      await admin(); await db.collection("orders").doc(id).update({ status: body.status, ...(body.status === "active" ? { activatedAt: now() } : {}) });
      return { ok: true };
    }
    if (path === "/api/plans/mine") {
      const u = await user(), cfg = await plans();
      const mine = (await db.collection("orders").where("uid", "==", u.uid).get()).docs.map(d => ({ ...d.data(), id: d.id.slice(0, 6) })).filter(o => o.type === "plan")
        .map(o => { const p = priceOf(cfg, o.items); return { id: o.id, item: p.map(i => i.name).join(" + "), price: p.reduce((a, i) => a + i.price, 0), status: o.status, until: (o.activatedAt?.seconds || 0) + 30 * 86400 }; });
      const live = mine.find(o => o.status === "active" && o.until > Date.now() / 1000);
      return { plan: live?.item || "", until: live?.until || 0, orders: mine };
    }
    if (path === "/api/publish") return { connected: false };
    throw new Refused("Not found", 404);
  }

  const real = window.fetch.bind(window);
  window.fetch = async (url, options = {}) => {
    if (typeof url !== "string" || !url.startsWith("/api/")) return real(url, options);
    const reply = (status, data) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
    try {
      const body = typeof options.body === "string" ? JSON.parse(options.body) : options.body;
      // a database that does not answer must end in a message, not in a page that waits for ever
      let timer;
      const late = new Promise((_, fail) => timer = setTimeout(fail, 12000, { code: "no-answer" }));
      try { return reply(200, await Promise.race([route(options.method || "GET", url, body), late])); }
      finally { clearTimeout(timer); }
    } catch (e) {
      if (e.status === 401 && options.method === "POST") location.assign("login.html?next=" + page);
      return reply(e.status || 500, { detail: e.status ? e.message : `The database did not accept this (${e.code || e.message}).` });
    }
  };

  /* ---------- what the admin changed, put onto the page ---------- */
  const make = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) v && e.setAttribute(k, v); e.append(...kids); return e; };
  const both = (tag, en, bnText, cls) => { const e = make(tag, { class: cls }); e.dataset.en = en; e.dataset.bn = bnText || en; e.textContent = document.documentElement.lang === "bn" ? e.dataset.bn : en; return e; };
  const safe = v => /^(https?:\/\/|static\/|img\/|data:image\/)/.test(v || "") ? v : "";
  function member(m) {
    const card = make("div", { class: "card member" }), avatar = make("span", { class: "avatar" }, m.name.split(/\s+/).slice(0, 3).map(w => w[0]).join("").toUpperCase());
    if (safe(m.photo)) { const img = make("img", { src: m.photo, alt: m.name }); img.onerror = () => img.remove(); avatar.append(img); }
    card.append(avatar, both("p", m.role || "", m.role_bn, "role"), make("h3", {}, m.name));
    if (m.headline) card.append(make("p", { class: "headline" }, m.headline));
    if (m.bio) card.append(both("p", m.bio, m.bio_bn));
    const tags = String(m.tags || "").split(",").map(t => t.trim()).filter(Boolean);
    if (tags.length) card.append(make("p", { class: "tags" }, ...tags.map(t => make("span", {}, t))));
    if (m.email || m.phone) card.append(make("p", { class: "reach" }, ...[m.email && make("a", { href: "mailto:" + m.email }, m.email), m.phone && make("a", { href: "tel:" + m.phone }, m.phone)].filter(Boolean)));
    if (safe(m.link)) card.append(make("a", { class: "btn line", href: m.link, rel: "noopener" }, "Portfolio"));
    return card;
  }
  async function apply() {
    const s = await site(), saved = await quick(content(), {}), isBn = document.documentElement.lang === "bn";
    Object.assign(BRAND, { company: s.company.name, product: s.company.product, slogan: s.company.slogan });
    document.querySelectorAll("[data-brand]").forEach(e => e.textContent = BRAND[e.dataset.brand]);
    for (const [key, t] of Object.entries(s.texts)) document.querySelectorAll(`[data-k="${key}"]`).forEach(e => { e.dataset.en = t.en; e.dataset.bn = t.bn; e.textContent = isBn ? t.bn : t.en; });
    for (const [name, address] of Object.entries(s.images)) { const img = document.querySelector(`[data-pic="${name}"]`); if (img && safe(address)) img.src = address; }
    if (saved.team) {
      const team = document.querySelector("#founder .team");
      if (team) team.replaceChildren(...s.team.map(member));
    }
    if (saved.contact) {
      const c = s.contact, digits = c.whatsapp.replace(/\D/g, ""), wa = digits.startsWith("01") ? "88" + digits : digits;
      const links = [c.email && make("a", { href: "mailto:" + c.email }, c.email), c.phone && make("a", { href: "tel:" + c.phone }, c.phone), wa && make("a", { href: "https://wa.me/" + wa, rel: "noopener" }, "WhatsApp"),
        ...["facebook", "linkedin", "github", "youtube"].map(k => safe(c[k]) && make("a", { href: c[k], rel: "noopener" }, k[0].toUpperCase() + k.slice(1))), c.address && make("p", {}, c.address)].filter(Boolean);
      const box = document.querySelector("footer .cols > div:last-child");
      if (box) box.replaceChildren(box.firstElementChild, ...links);
      const reach = document.querySelector("#reachbox");
      if (reach) reach.replaceChildren(reach.firstElementChild, ...links.map(l => l.cloneNode(true)));
    }
    const main = document.querySelector("main");
    for (const b of s.blocks.filter(b => b.page === page)) main.append(make("section", { class: "doc" }, make("div", { class: "card" }, both("h2", b.title, b.title_bn), both("p", b.body, b.body_bn, "free"))));
  }

  /* login link in the menu, and the admin panel only for the admin */
  const link = make("a", { href: "login.html", id: "account" }, "Login");
  document.querySelector("nav #lang")?.before(link);
  auth.onAuthStateChanged(u => {
    link.href = !u ? "login.html" : isAdmin(u) ? "manage.html" : "account.html";
    link.textContent = !u ? "Login" : isAdmin(u) ? "Admin panel" : "My profile";
  });
  ready.then(u => {
    if (page === "manage" && !isAdmin(u)) location.replace(u ? "account.html" : "login.html?next=manage");
    // the admin account has one place of its own: no customer profile, no cart
    if (["account", "order"].includes(page) && isAdmin(u)) location.replace("manage.html");
  });
  if (page === "manage") document.body.classList.add("adminonly");
  apply();
  const google = () => auth.signInWithPopup(new firebase.auth.GoogleAuthProvider());
  window.cloud = { auth, db, ready, isAdmin, ADMIN, google };
})();
