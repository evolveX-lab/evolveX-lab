/* Profile, order history and where each order is now. */
(() => {
  if (!window.cloud) return location.replace("login.html");
  const { auth, ready } = cloud, form = $("#profile");
  const STEPS = [["pending", "Received", "পেয়েছি"], ["confirmed", "Confirmed", "নিশ্চিত"], ["packed", "Packed", "প্যাক হয়েছে"], ["shipped", "On the way", "পথে"], ["delivered", "Delivered", "পৌঁছেছে"]];
  const OTHER = { cancelled: "Cancelled", rejected: "Cancelled", paid: "Paid, setting up", active: "Active" };
  const TYPE = { cart: "Order", robot: "Robot order", plan: "Plan order", project: "Message" };
  let orders = [];

  function card(o) {
    const box = el("div", "", "card order");
    box.append(el("h3", `${TYPE[o.type] || "Order"} #${o.short}`), el("p", o.created?.seconds ? new Date(o.created.seconds * 1000).toLocaleDateString() : ""));
    for (const l of o.lines) box.append(el("p", `${l.title} × ${l.qty}`));
    if (o.details) box.append(el("p", o.details));
    if (o.lines.length) box.append(el("p", (o.total ? money(o.total) : (bn ? "দাম ফোনে জানানো হবে" : "Price confirmed by phone")) + (o.estimate && o.total ? (bn ? " (আনুমানিক)" : " (estimate)") : "") + (o.method ? ` · ${o.method}` : ""), "price-line"));
    const at = STEPS.findIndex(s => s[0] === o.status);
    if (at >= 0 && o.type !== "project") {
      const track = el("ol", "", "track");
      STEPS.forEach((s, i) => { const li = el("li", bn ? s[2] : s[1], i <= at ? "done" : ""); if (i === at) li.setAttribute("aria-current", "step"); track.append(li); });
      box.append(track);
    } else box.append(el("span", OTHER[o.status] || o.status, "badge"));
    if (o.note) {            // the shop puts the buyer's setup link here
      const note = el("p", "", "note");
      o.note.split(/(https:\/\/\S+)/).forEach((part, i) => {
        if (i % 2) { const a = el("a", part); a.href = part; a.rel = "noopener noreferrer"; a.target = "_blank"; note.append(a); } else note.append(part);
      });
      box.append(note);
    }
    return box;
  }
  const draw = () => $("#mine").replaceChildren(...(orders.length ? orders.map(card) : [say("এখনো কোনো অর্ডার নেই", "No orders yet", "p")]));
  document.addEventListener("lang", draw);

  ready.then(async u => {
    if (!u) return location.replace("login.html");
    $("#who").textContent = u.email; $("#verify").hidden = u.emailVerified;
    const saved = await (await fetch("/api/my/profile")).json();
    for (const k of ["name", "phone", "address"]) form.elements[k].value = saved[k] || "";
    form.onsubmit = async e => {
      e.preventDefault();
      const r = await fetch("/api/my/profile", { method: "POST", headers: H, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
      $("#msg").textContent = r.ok ? "Saved" : "Could not save";
    };
    const r = await fetch("/api/my/orders");
    if (!r.ok) return $("#mine").replaceChildren(el("p", "Could not load your orders. Reload the page."));
    orders = await r.json(); draw();
  });
  $("#logout").onclick = async () => { await auth.signOut(); location.replace("index.html"); };
})();
