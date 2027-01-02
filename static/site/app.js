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
  $("#local").onclick = () => { location.href = "http://localhost:8000/app"; };
  $("#phone").hidden = !/android|iphone|ipad|ipod/i.test(navigator.userAgent);
  $("#computer").hidden = !$("#phone").hidden;
})();
