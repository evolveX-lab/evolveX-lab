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
    "auth/operation-not-allowed": "This way of logging in is not switched on in Firebase.",
    "auth/popup-blocked": "The browser blocked the Google window. Allow pop-ups for this site and try again.",
    "auth/popup-closed-by-user": "The Google window closed before sign-in finished. Try again.", "auth/network-request-failed": "No connection. Check the internet." };
  const say_ = (text, bad) => { msg.textContent = text; msg.className = bad ? "alert" : ""; if (bad) msg.scrollIntoView({ block: "nearest" }); };
  const run = async work => {
    say_("Please wait..."); busy = true; $("#signin").disabled = $("#google").disabled = true;
    // the code is shown so that a failure can be told apart from another one
    try { await work(); } catch (e) { say_(WHY[e.code] || `Could not log in (${e.code || e.message}).`, true); }
    busy = false; $("#signin").disabled = $("#google").disabled = false;
  };
  auth.onAuthStateChanged(u => { if (u && !busy) go(u); });
  $("#google").onclick = () => run(async () => go((await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider())).user));

  let creating = false;
  const mode = on => {
    creating = on; $("#extra").hidden = !on; $("#reset").hidden = on;
    form.elements.name.required = form.phone.required = on;
    $("#title").textContent = on ? "Create your account" : "Log in";
    $("#signin").textContent = on ? "Create account" : "Log in";
    $("#signup").textContent = on ? "I already have an account" : "Create a new account";
    say_("");
  };
  $("#signup").onclick = () => mode(!creating);
  mode(new URLSearchParams(location.search).has("new"));

  /* the admin address must be proven to belong to the person, whichever way it came in */
  const adminUnproven = async u => {
    if ((u.email || "").toLowerCase() !== ADMIN || u.emailVerified) return false;
    await u.sendEmailVerification(); await auth.signOut();
    mode(false); say_("Admin: a confirmation email was sent (check Spam). Confirm it, or use Continue with Google.", true);
    return true;
  };
  async function create() {
    const who = { name: form.elements.name.value.trim(), phone: form.phone.value.trim(), address: form.address.value.trim() };
    if (!/^(\+?88)?01[3-9]\d{8}$/.test(who.phone)) return say_("Enter a valid Bangladeshi mobile number.", true);
    const u = (await auth.createUserWithEmailAndPassword(form.email.value, form.password.value)).user;
    let sent = true;
    try { await u.sendEmailVerification(); } catch { sent = false; }
    if (await adminUnproven(u)) return;
    // the account exists now; details that fail to save can be filled in again on the profile page
    try { sessionStorage.setItem("welcome", JSON.stringify({ ...who, sent })); } catch { /* private window */ }
    await Promise.race([fetch("/api/my/profile", { method: "POST", headers: H, body: JSON.stringify(who) }), new Promise(r => setTimeout(r, 4000))]);
    go(u);
  }
  form.onsubmit = e => { e.preventDefault(); run(creating ? create : async () => {
    const u = (await auth.signInWithEmailAndPassword(form.email.value, form.password.value)).user;
    if (!await adminUnproven(u)) go(u);
  }); };
  $("#reset").onclick = () => run(async () => {
    if (!form.email.value) return say_("Write your email first.", true);
    await auth.sendPasswordResetEmail(form.email.value); say_("If that email has an account, a reset link was sent. Check Spam too.");
  });
})();
