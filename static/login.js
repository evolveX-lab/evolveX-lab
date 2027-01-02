(() => {
  const msg = $("#msg"), form = $("#f");
  if (!window.cloud) { $("#off").hidden = false; $("#box").hidden = true; return; }
  const { auth, isAdmin, ADMIN } = cloud, NEXT = ["order", "plans", "manage", "index", "robot", "project", "contact"];
  let busy = false;
  const go = u => {
    const next = new URLSearchParams(location.search).get("next");
    location.replace(isAdmin(u) ? "manage.html" : NEXT.includes(next) && next !== "manage" ? next + ".html" : "account.html");
  };
  const WHY = { "auth/invalid-credential": "Wrong email or password.", "auth/wrong-password": "Wrong email or password.", "auth/user-not-found": "Wrong email or password.",
    "auth/email-already-in-use": "That email already has an account. Log in, or use Continue with Google.", "auth/weak-password": "Use 8 characters or more.",
    "auth/too-many-requests": "Too many tries. Wait a little.", "auth/unauthorized-domain": "This website is not yet added in Firebase (Authentication > Settings > Authorized domains).",
    "auth/operation-not-allowed": "This way of logging in is not switched on in Firebase." };
  const run = async work => {
    msg.textContent = "..."; busy = true;
    try { await work(); } catch (e) { msg.textContent = WHY[e.code] || "Could not log in. Try again."; }
    busy = false;
  };
  auth.onAuthStateChanged(u => { if (u && !busy) go(u); });
  $("#google").onclick = () => run(async () => go((await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider())).user));
  form.onsubmit = e => { e.preventDefault(); run(async () => {
    const u = (await auth.signInWithEmailAndPassword(form.email.value, form.password.value)).user;
    if (u.email === ADMIN && !u.emailVerified) { await u.sendEmailVerification(); await auth.signOut(); msg.textContent = "Admin: confirm the address first (email sent), or use Continue with Google."; return; }
    go(u);
  }); };
  $("#signup").onclick = () => { if (form.reportValidity()) run(async () => {
    const u = (await auth.createUserWithEmailAndPassword(form.email.value, form.password.value)).user;
    await u.sendEmailVerification(); go(u);
  }); };
  $("#reset").onclick = () => run(async () => {
    if (!form.email.value) { msg.textContent = "Write your email first."; return; }
    await auth.sendPasswordResetEmail(form.email.value); msg.textContent = "If that email has an account, a reset link was sent.";
  });
})();
