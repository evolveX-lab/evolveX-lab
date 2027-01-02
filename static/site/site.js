const $ = s => document.querySelector(s), store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };
let bn = store("lang") === "bn";
document.documentElement.dataset.theme = store("theme") || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
function language() {
  document.documentElement.lang = bn ? "bn" : "en";
  document.querySelectorAll("[data-bn]").forEach(e => { e.dataset.en ??= e.textContent; e.textContent = bn ? e.dataset.bn : e.dataset.en; });
  $("#lang").textContent = bn ? "English" : "বাংলা";
  document.dispatchEvent(new Event("lang"));
}
$("#lang").onclick = () => { bn = !bn; store("lang", bn ? "bn" : "en"); language(); };
$("#theme").onclick = () => { const d = document.documentElement.dataset; d.theme = d.theme === "dark" ? "light" : "dark"; store("theme", d.theme); };
language();
const menu = $("#menu");
if (menu) menu.onclick = () => menu.setAttribute("aria-expanded", menu.closest("nav").classList.toggle("open"));
document.querySelectorAll("nav a").forEach(a => a.addEventListener("click", () => a.closest("nav").classList.remove("open")));
/* cart: kept in this browser only, as {product id: quantity} */
const cart = {
  read: () => { try { return JSON.parse(store("cart")) || {}; } catch { return {}; } },
  set(id, qty) { const all = this.read(); if (qty > 0) all[id] = Math.min(5, qty); else delete all[id]; store("cart", JSON.stringify(all)); this.show(); },
  add(id) { this.set(id, (this.read()[id] || 0) + 1); },
  clear() { store("cart", "{}"); this.show(); },
  show() { const n = $("#cartcount"); if (n) n.textContent = Object.values(this.read()).reduce((a, q) => a + q, 0); },
};
cart.show();
addEventListener("storage", () => cart.show());
/* a price is free text ("৳ 5,000"): the first number in it, 0 when there is none */
const amount = v => { const m = String(v || "").replace(/[০-৯]/g, d => "০১২৩৪৫৬৭৮৯".indexOf(d)).match(/\d[\d,]*/); return m ? +m[0].replace(/,/g, "") : 0; };
const isRobot = p => /(^|\/)robot(\.html)?$/.test(p.link || "");
const priced = (p, robotPrice) => amount(p.price) || (isRobot(p) ? amount(robotPrice) : 0);
const money = n => "৳ " + n.toLocaleString("en-IN");
if ("serviceWorker" in navigator && (window.STATIC || window.CLOUD)) navigator.serviceWorker.register("sw.js").catch(() => {});

const H = { "X-Requested-With": "deskmate" };
const get = u => window.STATIC ? Promise.resolve(STATIC.data[u] ?? null) : fetch(u).then(r => r.ok ? r.json() : null);
/* GitHub Pages has no server: an order goes to the company by WhatsApp or email, sent by the customer */
function sendOut(msg, title, fields) {
  const text = `${BRAND.company} - ${title}\n` + Object.entries(fields).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join("\n");
  const to = window.STATIC || window.OUT;
  const url = to.whatsapp ? `https://wa.me/${to.whatsapp}?text=${encodeURIComponent(text)}` : `mailto:${to.email}?subject=${encodeURIComponent(BRAND.company + " - " + title)}&body=${encodeURIComponent(text)}`;
  const a = el("a", bn ? "মেসেজটি পাঠাতে এখানে চাপুন" : "Tap here to send your message", "btn"); a.href = url; if (to.whatsapp) { a.target = "_blank"; a.rel = "noopener"; }
  msg.replaceChildren(a); a.click();
}
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const say = (bnText, en, tag = "h3") => { const e = el(tag, bn ? bnText || en : en); e.dataset.en = en; e.dataset.bn = bnText || en; return e; };
if ($("#list-product")) Promise.all([get("/api/products"), get("/api/shop")]).then(([list, shop]) => (list || []).forEach(p => {
  const c = el("div", "", "card");
  if (p.kind === "product") { const [en, b] = { available: ["Order now", "অর্ডার করুন"], soon: ["Coming soon", "শীঘ্রই"] }[p.status] || ["Pre-order", "প্রি-অর্ডার"];
    const tag = say(b, en, "span"); tag.className = "badge"; c.append(tag); }
  const open = (node, cls) => { if (!p.link) return node; const a = el("a", "", cls); a.href = p.link; a.append(node); return a; };
  if (p.image) { const i = el("img"); i.src = p.image; i.alt = p.title; c.append(open(i, "pic")); }
  c.append(open(say(p.title_bn, p.title), "title"), say(p.summary_bn, p.summary, "p"));
  if (priced(p, shop?.price)) c.append(el("p", money(priced(p, shop?.price)), "price"));
  const row = el("div", "", "actions");
  if (p.kind === "product" && p.status !== "soon") {
    const add = say("কার্টে যোগ করুন", "Add to cart", "button"); add.type = "button"; add.className = "btn add";
    add.onclick = () => { cart.add(String(p.id)); add.textContent = bn ? "যোগ হয়েছে ✓" : "Added ✓"; };
    row.append(add);
  }
  if (p.link) { const more = say("বিস্তারিত", "Details", "a"); more.className = "btn line"; more.href = p.link; row.append(more); }
  c.append(row);
  $("#list-" + p.kind).append(c);
}));
const addRobot = $("#addrobot");
if (addRobot) Promise.all([get("/api/products"), get("/api/shop")]).then(([list, shop]) => {
  const p = (list || []).find(isRobot), price = p ? priced(p, shop?.price) : amount(shop?.price);
  if (price) { $("#price").textContent = money(price); $("#price").hidden = false; }
});
if (addRobot) addRobot.onclick = async () => {
  const p = (await get("/api/products") || []).find(isRobot);
  if (!p || p.status === "soon") return addRobot.textContent = bn ? "এখনো অর্ডার নেওয়া হচ্ছে না" : "Not open for orders yet";
  cart.add(String(p.id)); addRobot.textContent = bn ? "যোগ হয়েছে ✓" : "Added ✓";
};
const ask = $("#ask");
if (ask) ask.onsubmit = async e => {
  e.preventDefault();
  // without an account the message goes by WhatsApp or email: nobody has to sign up just to ask
  if (window.STATIC || (window.CLOUD && !cloud.auth.currentUser)) return sendOut(ask.querySelector("[role=status]"), "Message", Object.fromEntries(new FormData(ask)));
  const r = await fetch("/api/asks", { method: "POST", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(ask))) });
  ask.querySelector("[role=status]").textContent = r.ok ? (bn ? "পেয়েছি, যোগাযোগ করব।" : "Received. We will contact you.") : (await r.json()).detail;
  if (r.ok) ask.reset();
};
/* #products / #contact / #buy: menu-r uchchota mape, ar content pore load hole abar thik jaygay jay */
const navBar = document.querySelector("nav");
const navSize = () => { if (!navBar.classList.contains("open")) document.documentElement.style.setProperty("--nav", navBar.offsetHeight + "px"); };
addEventListener("resize", navSize); navSize();
let touched = false;
for (const t of ["wheel", "touchstart", "keydown", "mousedown"]) addEventListener(t, () => touched = true, { passive: true });
const settle = () => { if (!touched && location.hash.length > 1) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" }); };
if (location.hash) { addEventListener("load", settle); const watch = new ResizeObserver(settle); watch.observe(document.querySelector("main")); setTimeout(() => watch.disconnect(), 5000); }
// a photo that cannot be loaded leaves the initials (no inline handlers: the page's security policy forbids them)
document.querySelectorAll("img[data-optional]").forEach(i => { if (i.complete && !i.naturalWidth) i.remove(); else i.onerror = () => i.remove(); });
