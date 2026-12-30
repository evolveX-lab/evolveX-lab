const $ = s => document.querySelector(s), store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };
let bn = store("lang") === "bn";
document.documentElement.dataset.theme = store("theme") || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
function language() {
  document.documentElement.lang = bn ? "bn" : "en";
  document.querySelectorAll("[data-bn]").forEach(e => { e.dataset.en ??= e.textContent; e.textContent = bn ? e.dataset.bn : e.dataset.en; });
  $("#lang").textContent = bn ? "English" : "বাংলা";
}
$("#lang").onclick = () => { bn = !bn; store("lang", bn ? "bn" : "en"); language(); };
$("#theme").onclick = () => { const d = document.documentElement.dataset; d.theme = d.theme === "dark" ? "light" : "dark"; store("theme", d.theme); };
language();
const menu = $("#menu");
if (menu) menu.onclick = () => menu.setAttribute("aria-expanded", menu.closest("nav").classList.toggle("open"));
document.querySelectorAll("nav a").forEach(a => a.addEventListener("click", () => a.closest("nav").classList.remove("open")));
const form = $("#order");
if (form) {
  if (!window.STATIC) fetch("/api/shop").then(r => r.json()).then(s => { if (s.price) { const p = $("#price"); delete p.dataset.bn; p.textContent = "৳ " + s.price; } });
  form.onsubmit = async e => {
    e.preventDefault();
    if (window.STATIC) return sendOut($("#msg"), "Robot order", Object.fromEntries(new FormData(form)));
    const button = form.querySelector("button"), msg = $("#msg"); button.disabled = true;
    try {
      const r = await fetch("/api/shop/order", { method: "POST", headers: { "Content-Type": "application/json", "X-Requested-With": "deskmate" }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
      const j = await r.json();
      msg.textContent = r.ok ? (bn ? "অর্ডার পাওয়া গেছে। নম্বর: " : "Order received. Number: ") + j.id : j.detail || "Error";
      if (r.ok) form.reset();
    } catch { msg.textContent = bn ? "সংযোগ হয়নি, আবার চেষ্টা করুন।" : "Could not connect. Try again."; }
    button.disabled = false;
  };
}

const H = { "X-Requested-With": "deskmate" };
const get = u => window.STATIC ? Promise.resolve(STATIC.data[u] ?? null) : fetch(u).then(r => r.ok ? r.json() : null);
/* GitHub Pages has no server: an order goes to the company by WhatsApp or email, sent by the customer */
function sendOut(msg, title, fields) {
  const text = `${BRAND.company} - ${title}\n` + Object.entries(fields).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join("\n");
  const url = STATIC.whatsapp ? `https://wa.me/${STATIC.whatsapp}?text=${encodeURIComponent(text)}` : `mailto:${STATIC.email}?subject=${encodeURIComponent(BRAND.company + " - " + title)}&body=${encodeURIComponent(text)}`;
  const a = el("a", bn ? "মেসেজটি পাঠাতে এখানে চাপুন" : "Tap here to send your message", "btn"); a.href = url; if (STATIC.whatsapp) { a.target = "_blank"; a.rel = "noopener"; }
  msg.replaceChildren(a); a.click();
}
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
const say = (bnText, en, tag = "h3") => { const e = el(tag, bn ? bnText || en : en); e.dataset.en = en; e.dataset.bn = bnText || en; return e; };
if ($("#list-product")) get("/api/products").then(list => (list || []).forEach(p => {
  const c = el(p.link ? "a" : "div", "", "card"); if (p.link) c.href = p.link;
  if (p.kind === "product") { const [en, b] = { available: ["Order now", "অর্ডার করুন"], soon: ["Coming soon", "শীঘ্রই"] }[p.status] || ["Pre-order", "প্রি-অর্ডার"];
    const tag = say(b, en, "span"); tag.className = "badge"; c.append(tag); }
  if (p.image) { const i = el("img"); i.src = p.image; i.alt = p.title; c.append(i); }
  const text = say(p.summary_bn, p.summary, "p"); c.append(say(p.title_bn, p.title), text);
  if (p.price) c.append(el("p", "৳ " + p.price));
  $("#list-" + p.kind).append(c);
}));
const ask = $("#ask");
if (ask) ask.onsubmit = async e => {
  e.preventDefault();
  if (window.STATIC) return sendOut(ask.querySelector("[role=status]"), "Project request", Object.fromEntries(new FormData(ask)));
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
