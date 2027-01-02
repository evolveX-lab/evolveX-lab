/* Cart and checkout. Uses $, el, say, get, sendOut, cart, priced, money from site.js. */
(async () => {
  const form = $("#checkout"), msg = $("#cartmsg");
  const show = filled => { form.hidden = !filled && !msg.textContent; $(".total").hidden = !filled; $("#emptycart").hidden = filled || !!msg.textContent; };
  if (!Object.keys(cart.read()).length) { $("#cartlines").replaceChildren(); show(false); }
  const [list, shop, plans] = await Promise.all([get("/api/products"), get("/api/shop"), get("/api/plans")]);
  const products = new Map((list || []).map(p => [String(p.id), p]));
  const methods = [{ id: "", name: "Cash on delivery", bnName: "ক্যাশ অন ডেলিভারি", number: "" }, ...(plans?.methods || [])];

  const lines = () => Object.entries(cart.read()).filter(([id]) => products.has(id)).map(([id, qty]) => ({ id, qty, p: products.get(id), price: priced(products.get(id), shop?.price) }));
  const total = () => {
    const rows = lines(), known = rows.reduce((a, r) => a + r.price * r.qty, 0);
    return money(known) + (rows.some(r => !r.price) ? (bn ? " + ফোনে জানানো দাম" : " + price confirmed by phone") : "");
  };
  function draw() {
    const rows = lines();
    $("#cartlines").replaceChildren(...(rows.length ? rows.map(r => {
      const row = el("div", "", "card cartline"), info = el("div"), steps = el("div", "", "qty");
      if (r.p.image) { const i = el("img"); i.src = r.p.image; i.alt = ""; row.append(i); }
      info.append(say(r.p.title_bn, r.p.title), el("p", r.price ? money(r.price) : (bn ? "দাম ফোনে জানানো হবে" : "Price confirmed by phone")));
      const step = (text, label, qty) => { const b = el("button", text); b.type = "button"; b.setAttribute("aria-label", label); b.onclick = () => { cart.set(r.id, qty); draw(); }; return b; };
      steps.append(step("−", "Less", r.qty - 1), el("b", String(r.qty)), step("+", "More", r.qty + 1), step("✕", "Remove", 0));
      row.append(info, steps); return row;
    }) : []));
    show(rows.length > 0);
    $("#carttotal").textContent = total();
    $("#place").disabled = !rows.length;
  }

  $("#paymethods").replaceChildren(...methods.map((m, n) => {
    const row = el("label", "", "pick"), radio = el("input"), text = el("span");
    radio.type = "radio"; radio.name = "method"; radio.value = m.id; radio.checked = n === 0;
    radio.onchange = () => { $("#trxrow").hidden = !m.id; form.trx.required = !!m.id; };
    text.append(m.id ? el("b", `${m.name}: ${m.number}`) : say(m.bnName, m.name, "b"), el("small", [m.holder, m.note].filter(Boolean).join(" · ")));
    row.append(radio, text); return row;
  }));
  document.addEventListener("lang", draw);
  draw();

  const fill = values => { for (const k of ["name", "phone", "address"]) if (values?.[k] && !form.elements[k].value) form.elements[k].value = values[k]; };
  if (window.CLOUD) {
    cloud.auth.onAuthStateChanged(async u => {
      $("#signhint").hidden = !!u;
      if (u) fill(await (await fetch("/api/my/profile")).json());
    });
  }

  form.onsubmit = async e => {
    e.preventDefault();
    const rows = lines(), method = form.querySelector("[name=method]:checked").value, button = $("#place");
    if (!rows.length) return;
    const who = { name: form.elements.name.value, phone: form.phone.value, address: form.address.value };
    if (window.STATIC) {          // login is not set up yet: the order goes by WhatsApp or email
      return sendOut(msg, "Order", { items: rows.map(r => `${r.p.title} x${r.qty}`).join(", "), total: total(), paid_by: methods.find(m => m.id === method).name, transaction_id: method ? form.trx.value : "", ...who });
    }
    if (!window.CLOUD) return msg.textContent = "Orders are placed on the live website.";
    button.disabled = true; msg.textContent = "...";
    try {
      if (!cloud.auth.currentUser) await cloud.google();       // first thing after the click, so the pop-up is allowed
    } catch { button.disabled = false; return msg.textContent = bn ? "Google সাইন ইন হয়নি, আবার চেষ্টা করুন।" : "Google sign-in did not finish. Try again."; }
    const r = await fetch("/api/cart/order", { method: "POST", headers: { ...H, "Content-Type": "application/json" },
      body: JSON.stringify({ items: rows.map(r => ({ id: r.id, qty: r.qty })), method, trx: method ? form.trx.value : "", ...who }) });
    const j = await r.json();
    if (!r.ok) { button.disabled = false; return msg.textContent = j.detail || "Error"; }
    cart.clear(); form.trx.value = ""; msg.textContent = " "; draw(); form.hidden = false;
    const see = el("a", bn ? "অর্ডার দেখুন" : "Track your order", "btn line"); see.href = "account.html";
    msg.replaceChildren(el("span", (bn ? "অর্ডার পাওয়া গেছে। নম্বর: " : "Order received. Number: ") + j.id + " "), see);
  };
})();
