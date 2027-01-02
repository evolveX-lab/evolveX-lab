/* The product's app: install it on this device, then choose where its system runs. Nothing runs without the user. */
(() => {
  const $ = s => document.querySelector(s), msg = $("#msg");
  const installed = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  let offer = null;
  $("#installbox").hidden = installed;
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); offer = e; });
  addEventListener("appinstalled", () => { $("#installbox").hidden = true; });
  $("#install").onclick = async () => {
    if (offer) { const now = offer; offer = null; now.prompt(); await now.userChoice; return; }
    $("#how").textContent = /iphone|ipad|ipod/i.test(navigator.userAgent) ? "Safari: Share, then Add to Home Screen."
      : "Open the browser menu (⋮) and choose Install app or Add to Home screen. If it is not there, it may already be installed.";
  };
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

  const load = () => { try { return localStorage.getItem("server") || ""; } catch { return ""; } };
  /* https anywhere; plain http only on this computer or the home network */
  function clean(text) {
    let url;
    try { url = new URL(/^https?:\/\//i.test(text) ? text : "https://" + text); } catch { return ""; }
    const home = /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(url.hostname);
    return url.protocol === "https:" || (url.protocol === "http:" && home) ? url.origin : "";
  }
  $("#address").value = load();
  $("#connect").onsubmit = e => {
    e.preventDefault();
    const origin = clean($("#address").value.trim());
    if (!origin) return msg.textContent = "Use an https:// address. http:// works only for a computer on your own network.";
    try { localStorage.setItem("server", origin); } catch { /* private window */ }
    location.href = origin + "/app";
  };
  /* A website cannot start a program by itself. The setup file registers evolvex://, which starts the server
     (or opens the permission window); nothing from this page is passed to it. */
  const LOCAL = "http://localhost:8000", say = text => $("#localmsg").textContent = text;
  const up = () => fetch(LOCAL + "/static/offline.html", { mode: "no-cors", cache: "no-store" }).then(() => true, () => false);
  const open = () => { say("The server is running. Opening it..."); location.href = LOCAL + "/app"; };
  $("#local").onclick = async () => {
    if (await up()) return open();
    $("#consent").hidden = false;
  };
  $("#agree").onchange = () => { $("#startlocal").disabled = !$("#agree").checked; };
  $("#startlocal").onclick = async () => {
    if (!$("#agree").checked) return;
    $("#startlocal").disabled = true; say("Starting...");
    location.href = "evolvex://start";
    for (let i = 0; i < 45; i++) {                     // a cold start can take a minute
      await new Promise(done => setTimeout(done, 2000));
      if (await up()) return open();
      if (i === 4) { $("#needsetup").hidden = false; say("Waiting for the server. If nothing opened on this computer, do the steps below."); }
    }
    say("The server did not answer. Check the steps below, then press Start again."); $("#startlocal").disabled = false;
  };
  $("#phone").hidden = !/android|iphone|ipad|ipod/i.test(navigator.userAgent);
  $("#computer").hidden = !$("#phone").hidden;
})();
