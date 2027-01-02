/* The admin's editor: website, products, packages, payment methods and orders. Uses $, H, get, el from site.js. */
const send = async (body, msg, url = "/api/site") => {
  const r = await fetch(url, { method: "POST", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  msg.textContent = !r ? "Could not connect" : r.ok ? "Saved. Reload the website to see it." : (await r.json()).detail;
  if (r?.ok) publishLive();
  return !!r?.ok;
};
/* the live website (GitHub Pages) */
let live = false;
async function liveStatus(s) {
  s ||= await get("/api/publish"); live = !!s?.connected;
  $("#publishnow").hidden = !live;
  $("#publishmsg").textContent = live ? "" : "Changes stay on this computer until you connect GitHub in the Live website tab.";
  $("#ghmsg").textContent = live ? `Connected: ${s.repo} (${s.address})` : "";
}
async function publishLive() {
  if (!live) return;
  const note = $("#publishmsg"); note.textContent = "Sending to the live website...";
  const r = await fetch("/api/publish", { method: "POST", headers: H }).catch(() => null);
  const j = await r?.json().catch(() => null);
  note.textContent = r?.ok ? j.message : "Not published: " + (j?.detail || "could not connect");
}
$("#publishnow").onclick = publishLive;
$("#ghform").onsubmit = async e => {
  e.preventDefault(); const form = $("#ghform"); $("#ghmsg").textContent = "Checking...";
  const r = await fetch("/api/publish/connect", { method: "POST", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
  const j = await r.json(); if (!r.ok) return $("#ghmsg").textContent = j.detail;
  form.elements.token.value = ""; await liveStatus(j); publishLive();
};
$("#ghoff").onclick = async () => liveStatus(await (await fetch("/api/publish/connect", { method: "DELETE", headers: H })).json());

const input = (label, name, value = "", long = false) => {
  const l = el("label", label), i = el(long ? "textarea" : "input"); i.name = name; i.value = value; l.append(i); return l;
};
const values = box => Object.fromEntries([...box.querySelectorAll("[name]")].map(i => [i.name, i.value]));
const button = (text, onclick, cls) => { const b = el("button", text, cls); b.type = "button"; b.onclick = onclick; return b; };
const sure = (text, run) => { const b = button(text, () => { if (b.textContent === text) b.textContent = "Press again"; else run(); }); return b; };
const move = (card, step) => { const other = step < 0 ? card.previousElementSibling : card.nextElementSibling; if (other) step < 0 ? other.before(card) : other.after(card); };
const controls = card => { const t = el("div", "", "tools"); t.append(button("↑ Up", () => move(card, -1)), button("↓ Down", () => move(card, 1)), sure("Remove", () => card.remove())); return t; };

function picture(label, name, value, saveName) {
  const address = input(label + " address", name, value), file = el("input"), note = el("p", "", "hint"), upload = el("label", `Or upload a ${label.toLowerCase()} (JPG/PNG, max 3 MB)`);
  file.type = "file"; file.accept = "image/jpeg,image/png"; upload.append(file);
  file.onchange = async () => {
    if (!file.files[0]) return;
    const data = new FormData(); data.append("photo", file.files[0]); note.textContent = "Uploading...";
    const r = await fetch("/api/site/photo", { method: "POST", headers: H, body: data });
    const j = await r.json(); if (r.ok) address.querySelector("input").value = j.url;
    note.textContent = r.ok ? `Uploaded. Press ${saveName}.` : j.detail;
  };
  return [address, upload, note];
}

function person(m = {}) {
  const card = el("details", "", "card"); card.open = !m.name;
  const grid = el("div", "", "two-col");
  grid.append(input("Name", "name", m.name), input("Position", "role", m.role), input("Position (Bangla)", "role_bn", m.role_bn), input("Full title (optional)", "headline", m.headline),
    input("About", "bio", m.bio, true), input("About (Bangla)", "bio_bn", m.bio_bn, true), input("Skills, separated by commas", "tags", m.tags), input("Portfolio link (https://)", "link", m.link),
    input("Email (public)", "email", m.email), input("Phone (public)", "phone", m.phone));
  const [photo, upload, note] = picture("Photo", "photo", m.photo, "Save team");
  card.append(el("summary", m.name ? `${m.name} · ${m.role}` : "New person"), grid, photo, upload, note, controls(card));
  return card;
}

function block(b = {}) {
  const card = el("details", "", "card"); card.open = !b.title;
  const label = el("label", "Page"), pick = el("select"); pick.name = "page";
  for (const [v, t] of [["index", "Home"], ["about", "About"], ["help", "Help"]]) pick.append(new Option(t, v));
  pick.value = b.page || "index"; label.append(pick);
  const grid = el("div", "", "two-col");
  grid.append(input("Title", "title", b.title), input("Title (Bangla)", "title_bn", b.title_bn), input("Text", "body", b.body, true), input("Text (Bangla)", "body_bn", b.body_bn, true));
  card.append(el("summary", b.title || "New section"), label, grid, controls(card));
  return card;
}

const select = (label, name, options, value) => {
  const l = el("label", label), pick = el("select"); pick.name = name;
  for (const [v, t] of options) pick.append(new Option(t, v));
  pick.value = value || options[0][0]; l.append(pick); return l;
};
const hidden = (name, value = "") => { const i = el("input"); i.type = "hidden"; i.name = name; i.value = value; return i; };

function pack(p = {}) {
  const card = el("details", "", "card"), ai = p.group === "ai"; card.open = !p.name;
  const grid = el("div", "", "two-col");
  grid.append(select("Type", "group", [["server", "VPS server"], ["ai", "AI"]], p.group), input("Name", "name", p.name), input("Price (taka per month)", "price", p.price),
    input("AI company / model (for AI)", "provider", p.provider), input("RAM in GB (for VPS)", "ram", p.ram || ""), input("Storage in GB (for VPS)", "disk", p.disk || ""), input("Short note", "note", p.note));
  card.append(el("summary", p.name ? `${p.name} · ৳ ${p.price}` : ai ? "New AI package" : "New VPS package"), hidden("id", p.id), grid, controls(card));
  return card;
}

function method(m = {}) {
  const card = el("details", "", "card"); card.open = !m.number;
  const grid = el("div", "", "two-col");
  grid.append(input("Name shown (bKash, Nagad, Visa, bank name)", "name", m.name), select("Type", "kind", [["mobile", "Mobile wallet"], ["bank", "Bank account"], ["card", "Card"], ["other", "Other"]], m.kind),
    input("Account / mobile / card number", "number", m.number), input("Account holder name", "holder", m.holder), input("Instruction (for example: Send Money)", "note", m.note));
  card.append(el("summary", m.number ? `${m.name} · ${m.number}` : `New: ${m.name || "payment method"}`), hidden("id", m.id), grid, ...picture("Logo", "logo", m.logo, "Save payment methods"), controls(card));
  return card;
}

async function payments() {
  const cfg = await get("/api/plans");
  $("#packages").replaceChildren(...cfg.items.map(pack));
  $("#methods").replaceChildren(...cfg.methods.map(method));
  $("#addserver").onclick = () => $("#packages").append(pack({ group: "server" }));
  $("#addai").onclick = () => $("#packages").append(pack({ group: "ai" }));
  $("#quick").replaceChildren(...[["bKash", "mobile"], ["Nagad", "mobile"], ["Rocket", "mobile"], ["Visa", "card"], ["Mastercard", "card"], ["Bank", "bank"]]
    .map(([name, kind]) => button("+ " + name, () => $("#methods").append(method({ name, kind })))));
  $("#savepackages").onclick = () => send({ items: [...$("#packages").children].map(values) }, $("#packagemsg"), "/api/plans");
  $("#savemethods").onclick = () => send({ methods: [...$("#methods").children].map(values) }, $("#methodmsg"), "/api/plans");
}

/* removing finished orders and messages (online only) */
const over = o => o.type === "project" || ["delivered", "cancelled", "rejected"].includes(o.status);
const remover = (text, ids, after) => {
  const b = button(text, async () => {
    if (b.textContent === text) return b.textContent = "Press again to delete";
    b.disabled = true;
    const r = await fetch("/api/admin/delete", { method: "POST", headers: H, body: JSON.stringify({ ids }) });
    if (r.ok) return after();
    b.disabled = false; b.textContent = "Not deleted. " + (await r.json()).detail;
  });
  return b;
};
/* one Delete on each finished row, and one button for all of them */
const removable = (list, rows, after) => {
  if (!window.CLOUD) return rows;
  list.forEach((o, i) => { if (over(o)) rows[i].append(remover("Delete", [o.id], after)); });
  const done = list.filter(over);
  if (done.length > 1) rows.unshift(remover(`Delete all finished (${done.length})`, done.map(o => o.id), after));
  return rows;
};

/* cart orders (online only): move each one along; the customer sees the same steps */
async function cartOrders() {
  const r = await fetch("/api/cart/orders");
  if (!r.ok) return;
  const list = await r.json();
  $("#cartbox").hidden = false;
  $("#cartorders").replaceChildren(...(list.length ? removable(list, list.map(o => {
    const card = el("div", "", "card stackin"), note = el("input"), total = el("input"), steps = el("div", "", "tools"), said = el("p", "", "hint");
    note.placeholder = "Note the customer will see (courier, date...)"; note.value = o.note || ""; note.maxLength = 200;
    total.placeholder = "Total in taka"; total.inputMode = "numeric"; total.value = o.total || "";
    card.append(el("h3", `#${o.short} · ${o.name} · ${o.status}`), el("p", `${o.phone} · ${o.email}`), el("p", o.address),
      el("p", o.lines.map(l => `${l.title} × ${l.qty}`).join(", ")), el("p", `${o.method} ${o.trx || ""}`), total, note);
    for (const [status, label] of [["confirmed", "Confirm"], ["packed", "Packed"], ["shipped", "Shipped"], ["delivered", "Delivered"], ["cancelled", "Cancel"]])
      steps.append(button(label, async () => {
        const done = await fetch("/api/cart/orders/" + o.id, { method: "POST", headers: H, body: JSON.stringify({ status, note: note.value, total: total.value }) });
        if (done.ok) cartOrders(); else said.textContent = (await done.json()).detail;
      }));
    card.append(steps, said); return card;
  }), cartOrders) : [el("p", "No orders yet", "hint")]));
}

async function orders() {
  const [shop, asks, plans] = await Promise.all([get("/api/shop/orders"), get("/api/asks"), get("/api/plans/orders")]);
  const none = text => el("p", text, "hint");
  const mark = (row, id, steps) => { for (const [status, label] of steps) row.append(button(label, async () => { await fetch("/api/plans/orders/" + id, { method: "POST", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify({ status }) }); orders(); })); return row; };
  $("#orders").replaceChildren(...(shop.length ? removable(shop, shop.map(o => {
    const row = el("p", `#${String(o.id).slice(0, 6)} · ${o.name} · ${o.phone} · ×${o.qty} · ${o.address}${window.CLOUD ? ` · ${o.email} · ${o.status} ` : ""}`, "card");
    return window.CLOUD ? mark(row, o.id, [["confirmed", "Confirm"], ["delivered", "Delivered"], ["rejected", "Cancel"]]) : row;
  }), orders) : [none("No orders yet")]));
  $("#asks").replaceChildren(...(asks.length ? removable(asks, asks.map(a => el("p", `${a.name} · ${a.phone} · ${a.details} `, "card")), orders) : [none("No requests yet")]));
  $("#planorders").replaceChildren(...(plans.length ? removable(plans, plans.map(o => {
    const row = el("p", `#${String(o.id).slice(0, 6)} · ${o.name} (${o.email}) · ${o.phone} · ${o.item} · ৳ ${o.price} · ${o.method} ${o.trx} · ${o.status} `, "card");
    for (const [status, label] of [["paid", "Money received"], ["active", "Activate 30 days"], ["rejected", "Reject"]])
      row.append(button(label, async () => { await fetch("/api/plans/orders/" + o.id, { method: "POST", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify({ status }) }); orders(); }));
    return row;
  }), orders) : [none("No plan orders yet")]));
}

const item = $("#item");
async function products() {
  const list = await get("/api/products");
  $("#items").replaceChildren(...list.map(p => {
    const row = el("p", `${p.kind}: ${p.title} `, "card");
    const edit = button("Edit", () => { for (const k of ["id", "kind", "status", "title", "title_bn", "summary", "summary_bn", "price"]) item.elements[k].value = p[k] ?? ""; item.scrollIntoView(); });
    row.append(edit, sure("Delete", async () => { await fetch("/api/products/" + p.id, { method: "DELETE", headers: H }); products(); publishLive(); }));
    return row;
  }));
}
item.onreset = () => item.elements.id.value = "";
item.onsubmit = async e => {
  e.preventDefault();
  const r = await fetch("/api/products", { method: "POST", headers: H, body: new FormData(item) });
  item.querySelector("[role=status]").textContent = r.ok ? "Saved" : (await r.json()).detail;
  if (r.ok) { item.reset(); products(); publishLive(); }
};

async function editor() {
  const r = await fetch("/api/site", { headers: H }).catch(() => null);
  const site = await r?.json().catch(() => null);
  if (!r?.ok) return $("#loading").textContent = `Could not load the admin panel. ${site?.detail || "No connection."} Check the Firestore database and its rules, then reload.`;
  $("#loading").hidden = true; $("#panel").hidden = false;
  products(); payments(); orders(); cartOrders(); liveStatus();

  const form = $("#company"), c = site.contact, grid = el("div", "", "two-col"), msg = el("p"); msg.setAttribute("role", "status");
  grid.append(input("Company name", "name", site.company.name), input("Robot name shown on the website", "product", site.company.product),
    input("Slogan", "slogan", site.company.slogan), input("Robot price in taka (shown on the order page)", "price", site.company.price || ""), input("Website address (GitHub Pages link, https://)", "url", site.company.url), input("Google Search Console HTML tag", "google", site.company.google),
    ...[["Email", "email"], ["Phone", "phone"], ["WhatsApp number", "whatsapp"], ["Address", "address"], ["Facebook link", "facebook"], ["LinkedIn link", "linkedin"], ["GitHub link", "github"], ["YouTube link", "youtube"]].map(([t, k]) => input(t, k, c[k])));
  form.replaceChildren(grid, el("button", "Save company and contact", "btn"), msg);
  form.onsubmit = e => { e.preventDefault(); const v = values(form); const { name, product, slogan, url, google, price, ...contact } = v; send({ company: { name, product, slogan, url, google, price }, contact }, msg); };

  $("#pictures").replaceChildren(...[["hero", "Home page picture"], ["robot", "Robot page picture"]].map(([k, label]) => {
    const box = el("div", "", "card"), img = el("img"); img.src = site.images[k] || "static/img/front.jpg"; img.alt = label; img.className = "preview";
    const [address, upload, note] = picture("Picture", k, site.images[k] || "", "Save pictures");
    box.append(el("h3", label), img, address, upload, note); return box;
  }));
  $("#savepictures").onclick = () => send({ images: values($("#pictures")) }, $("#picturemsg"));

  $("#team").replaceChildren(...site.team.map(person));
  $("#addperson").onclick = () => $("#team").append(person());
  $("#saveteam").onclick = () => send({ team: [...$("#team").children].map(values) }, $("#teammsg"));

  const groups = {};
  for (const t of site.texts) (groups[t.page] ||= []).push(t);
  $("#texts").replaceChildren(...Object.entries(groups).map(([page, list]) => {
    const box = el("details", "", "card"); box.append(el("summary", `${page === "index" ? "home" : page} (${list.length})`));
    for (const t of list) {
      const row = el("div", "", "two-col textrow"); row.dataset.key = t.key;
      row.append(input("English", "en", t.en, true), input("Bangla", "bn", t.bn, true)); box.append(row);
    }
    return box;
  }));
  $("#find").oninput = () => {
    const q = $("#find").value.trim().toLowerCase();
    for (const box of $("#texts").children) {
      let hits = 0;
      for (const row of box.querySelectorAll(".textrow")) { row.hidden = !!q && !Object.values(values(row)).some(v => v.toLowerCase().includes(q)); hits += !row.hidden; }
      box.hidden = !hits; box.open = !!q && !!hits;
    }
  };
  $("#savetexts").onclick = () => send({ texts: Object.fromEntries([...document.querySelectorAll(".textrow")].map(r => [r.dataset.key, values(r)])) }, $("#textmsg"));

  $("#blocks").replaceChildren(...site.blocks.map(block));
  $("#addblock").onclick = () => $("#blocks").append(block());
  $("#saveblocks").onclick = () => send({ blocks: [...$("#blocks").children].map(values) }, $("#blockmsg"));
}

function tab(name) {
  document.querySelectorAll("[data-pane]").forEach(p => p.hidden = p.dataset.pane !== name);
  document.querySelectorAll("[data-tab]").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === name));
}
document.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => tab(b.dataset.tab));
/* activation code for a customer: built here in the browser, never stored or sent anywhere */
$("#codeform").onsubmit = e => {
  e.preventDefault();
  const v = values($("#codeform")), u = v.server.trim().replace(/\/+$/, "");
  const out = $("#codeout");
  if (u && !/^https:\/\/[a-z0-9.\-]+(:\d+)?$/i.test(u)) return $("#codemsg").textContent = "Server address must look like https://name.example.com";
  if (!u && !v.key.trim()) return $("#codemsg").textContent = "Write a server address or an AI key";
  const bytes = new TextEncoder().encode(JSON.stringify({ u, s: v.setup.trim(), k: v.key.trim() }));
  out.value = "EVX1." + btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  $("#codemsg").textContent = "Send this only to that one customer. It contains their key.";
};

if (window.cloud) cloud.ready.then(u => {
  if (!u) return;
  $("#adminbar").hidden = false; $("#adminwho").textContent = u.email;
  $("#logout").onclick = async () => { await cloud.auth.signOut(); location.replace("login.html"); };
});
tab("company");
editor();
