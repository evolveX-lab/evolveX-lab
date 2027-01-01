(() => {
  if (!window.cloud) return location.replace("login.html");
  const { auth, db, ready } = cloud, form = $("#profile");
  const STATE = { pending: "Waiting", confirmed: "Confirmed", delivered: "Delivered", paid: "Paid, setting up", active: "Active", rejected: "Cancelled" };
  const TYPE = { robot: "Robot order", plan: "Plan order", project: "Project request" };
  ready.then(async u => {
    if (!u) return location.replace("login.html");
    $("#who").textContent = u.email; $("#verify").hidden = u.emailVerified;
    const ref = db.doc("profiles/" + u.uid), saved = (await ref.get()).data() || {};
    for (const k of ["name", "phone", "address"]) form.elements[k].value = saved[k] || (k === "name" ? u.displayName || "" : "");
    form.onsubmit = async e => {
      e.preventDefault();
      try { await ref.set({ name: form.elements.name.value.slice(0, 60), phone: form.phone.value.slice(0, 15), address: form.address.value.slice(0, 300) }); $("#msg").textContent = "Saved"; }
      catch { $("#msg").textContent = "Could not save"; }
    };
    const orders = (await db.collection("orders").where("uid", "==", u.uid).get()).docs.map(d => ({ id: d.id.slice(0, 6), ...d.data(), at: d.data().created?.seconds || 0 })).sort((a, b) => b.at - a.at);
    $("#mine").replaceChildren(...(orders.length ? orders.map(o => el("p", `${TYPE[o.type]} #${o.id.slice(0, 6)} · ${o.at ? new Date(o.at * 1000).toLocaleDateString() : ""} · ${STATE[o.status] || o.status}`, "card")) : [el("p", "No orders yet")]));
  });
  $("#logout").onclick = async () => { await auth.signOut(); location.replace("index.html"); };
})();
