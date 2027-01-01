const money = n => "৳ " + n.toLocaleString("en-IN");
const api = (url, body) => fetch(url, body ? { method: "POST", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined);
const STATE = { pending: ["অপেক্ষায়", "Waiting"], paid: ["টাকা পেয়েছি, সেটআপ চলছে", "Paid, setting up"], active: ["চালু", "Active"], rejected: ["বাতিল", "Rejected"] };

async function plansPage() {
  const cfg = await get("/api/plans"), form = $("#planform");
  if (!cfg || !form) return;
  const picked = () => [...form.querySelectorAll(".picks input:checked")].map(i => i.value).filter(Boolean);
  const total = () => $("#total").textContent = money(cfg.items.filter(i => picked().includes(i.id)).reduce((a, i) => a + i.price, 0));
  for (const group of ["server", "ai"]) {
    const options = [{ id: "", name: group === "ai" ? "AI: নিজের কী / own key" : "সার্ভার না / no server", price: 0, note: "" }, ...cfg.items.filter(i => i.group === group)];
    $("#g-" + group).replaceChildren(...options.map((i, n) => {
      const row = el("label", "", "pick"), radio = el("input"); radio.type = "radio"; radio.name = group; radio.value = i.id; radio.checked = n === 0; radio.onchange = total;
      const text = el("span"); text.append(el("b", i.name), el("small", [i.provider, i.ram && i.ram + " GB RAM", i.disk && i.disk + " GB storage", i.note].filter(Boolean).join(" · ")));
      row.append(radio, text, el("em", i.price ? money(i.price) : "৳ 0")); return row;
    }));
  }
  const from = Math.min(...cfg.items.filter(i => i.group === "server").map(i => i.price));
  $("#from").textContent = money(from) + " / month+";
  $("#updated").textContent = `আনুমানিক দাম, সর্বশেষ হালনাগাদ ${cfg.updated}। Prices are estimates, last updated ${cfg.updated}; we confirm by phone.`;
  const paying = cfg.methods.length > 0;
  $("#payhow").textContent = paying ? "নিচের যেকোনো একটিতে টাকা পাঠিয়ে Transaction ID দিন। Pay to one of these, then enter the Transaction ID." : "অর্ডার দিন, আমরা ফোন করে পেমেন্ট জানাব। Place the order; we call you about payment.";
  $("#methods").replaceChildren(...cfg.methods.map((m, n) => {
    const row = el("label", "", "pick"), radio = el("input"), text = el("span");
    radio.type = "radio"; radio.name = "method"; radio.value = m.id; radio.checked = n === 0;
    let logo = el("strong", m.name, "paylogo");
    if (m.logo) { logo = el("img", "", "paylogo"); logo.src = m.logo; logo.alt = m.name; }
    text.append(el("b", `${m.name}: ${m.number}`), el("small", [m.holder, m.note].filter(Boolean).join(" · ")));
    row.append(radio, logo, text); return row;
  }));
  $("#m-row").hidden = $("#t-row").hidden = !paying; form.trx.required = paying;

  const mine = window.STATIC ? null : await get("/api/plans/mine");
  if (mine) {
    if (!window.CLOUD) $("#free").href = "/app#chat";
    if (mine.plan) { const c = $("#current"); c.hidden = false; c.textContent = `${mine.plan} · ${new Date(mine.until * 1000).toLocaleDateString()} পর্যন্ত`; }
    $("#myorders").replaceChildren(...mine.orders.map(o => el("p", `#${o.id} · ${o.item} · ${money(o.price)} · ${STATE[o.status][bn ? 0 : 1]}`, "card order-row")));
  }
  form.onsubmit = async e => {
    e.preventDefault();
    if (window.STATIC) {
      const names = picked().map(id => cfg.items.find(i => i.id === id)?.name).filter(Boolean);
      if (!names.length) return $("#planmsg").textContent = "Server ba AI, ontoto ekta bachhun";
      const m = cfg.methods.find(m => m.id === form.querySelector("[name=method]:checked")?.value);
      return sendOut($("#planmsg"), "Plan order", { package: names.join(" + "), total: $("#total").textContent, paid_by: m?.name, transaction_id: form.trx.value, mobile: form.phone.value });
    }
    if (!mine) return location.assign(window.LOGIN_URL ? window.LOGIN_URL + "?next=plans" : "/app#register");
    const button = form.querySelector("button"), msg = $("#planmsg"); button.disabled = true;
    try {
      const r = await api("/api/plans/order", { items: picked(), method: form.querySelector("[name=method]:checked")?.value, trx: form.trx.value, phone: form.phone.value });
      const j = await r.json();
      if (r.ok) { await plansPage(); msg.textContent = "অর্ডার পেয়েছি, নম্বর " + j.id + "। আমরা ফোন করব।"; form.trx.value = ""; }
      else msg.textContent = j.detail || "Error";
    } catch { msg.textContent = "Could not connect. Try again."; }
    button.disabled = false;
  };
  total();
}

plansPage();
