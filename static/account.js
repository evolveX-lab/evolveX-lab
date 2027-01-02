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
  const over = o => o.type === "project" || ["delivered", "cancelled", "rejected"].includes(o.status);
  /* asks once more before it removes anything */
  const remover = (text, ids) => {
    const b = el("button", text, "btn line");
    b.type = "button";
    b.onclick = async () => {
      if (b.textContent === text) return b.textContent = bn ? "আবার চাপুন" : "Press again to delete";
      b.disabled = true;
      const r = await call("/api/my/orders/delete", { method: "POST", headers: H, body: JSON.stringify({ ids }) });
      if (r.error) { b.disabled = false; return b.textContent = "Not deleted. " + r.error; }
      orders = orders.filter(o => !ids.includes(o.id)); draw();
    };
    return b;
  };
  function draw() {
    const done = orders.filter(over);
    const rows = orders.map(o => {
      const box = card(o);
      if (over(o)) box.append(remover(bn ? "মুছুন" : "Delete", [o.id]));
      return box;
    });
    if (done.length > 1) rows.unshift(remover((bn ? "শেষ হওয়া সব মুছুন" : "Delete all finished") + ` (${done.length})`, done.map(o => o.id)));
    $("#mine").replaceChildren(...(rows.length ? rows : [say("এখনো কোনো অর্ডার নেই", "No orders yet", "p")]));
  }
  document.addEventListener("lang", draw);

  /* the form is on screen at once; what is saved fills it when the database answers */
  const showProfile = saved => {
    for (const k of ["name", "phone", "address"]) if (saved[k] && !form.elements[k].value) form.elements[k].value = saved[k];
  };
  const summary = data => {
    $("#infolines").replaceChildren(...[["Name", data.name], ["Mobile", data.phone], ["Address", data.address]].map(([k, v]) => el("p", `${k}: ${v || "not added yet"}`)));
    $("#info").hidden = false; form.hidden = true;
  };
  const edit = () => { $("#info").hidden = true; form.hidden = false; $("#msg").textContent = $("#saved").textContent = ""; };
  $("#edit").onclick = edit;
  const call = async (path, options) => {
    try { const r = await fetch(path, options), data = await r.json(); return r.ok ? { data } : { error: data.detail }; }
    catch { return { error: "No connection." }; }
  };

  ready.then(async u => {
    if (!u) return location.replace("login.html");
    if (cloud.isAdmin(u)) return;                       // cloud.js sends the admin to the admin panel
    $("#who").textContent = u.email; $("#verify").hidden = u.emailVerified;
    if (u.providerData?.some(p => p.providerId === "password")) {
      $("#password").hidden = false;
      $("#password").onclick = async () => {
        try { await auth.sendPasswordResetEmail(u.email); $("#passmsg").textContent = "We sent a link to change your password. Check Spam too."; }
        catch (e) { $("#passmsg").textContent = `Could not send (${e.code || e.message}).`; }
      };
    }
    let welcome = null;
    try { welcome = JSON.parse(sessionStorage.getItem("welcome")); sessionStorage.removeItem("welcome"); } catch { /* none */ }
    if (welcome) {
      $("#welcome").hidden = false;
      $("#welcome").textContent = "Your account is ready. " + (welcome.sent ? "We sent a confirmation email; if it is not in your inbox, check Spam. You can use your account without confirming." : "The confirmation email could not be sent; you can still use your account.");
      $("#verify").hidden = true;
    }
    form.onsubmit = async e => {
      e.preventDefault(); $("#msg").textContent = "Saving...";
      const data = Object.fromEntries(new FormData(form));
      const { error } = await call("/api/my/profile", { method: "POST", headers: H, body: JSON.stringify(data) });
      if (error) return $("#msg").textContent = "Not saved. " + error;
      summary(data); $("#saved").textContent = "Saved";
    };
    form.hidden = false;
    showProfile(welcome || { name: u.displayName });
    $("#mine").replaceChildren(el("p", "Loading..."));
    call("/api/my/profile").then(({ data, error }) => {
      if (error) return $("#msg").textContent = "Could not read your saved details. " + error;
      for (const k of ["name", "phone", "address"]) if (data[k]) form.elements[k].value = data[k];
      if (data.name && data.phone) summary(data);
    });
    const list = await call("/api/my/orders");
    if (list.error) return $("#mine").replaceChildren(el("p", "Could not load your orders. " + list.error));
    orders = list.data; draw();
  });
  $("#logout").onclick = async () => { await auth.signOut(); location.replace("index.html"); };
})();
