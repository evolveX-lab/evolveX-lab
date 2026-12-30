/* Reads the activation code in the browser and sends the customer to their own server. Nothing is stored here. */
const act = document.querySelector("#act");
if (act) act.onsubmit = e => {
  e.preventDefault();
  const msg = document.querySelector("#actmsg"), code = act.code.value.replace(/\s+/g, "");
  let data = null;
  try { if (code.startsWith("EVX1.")) data = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(code.slice(5).replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)))); } catch {}
  if (!data) return msg.textContent = bn ? "কোডটি ঠিক নেই।" : "That code is not right.";
  // only a plain https address may be opened
  if (!data.u) return msg.textContent = bn ? "এটি AI কোড: আপনার সিস্টেমের Settings > Activation code-এ দিন।" : "This is an AI code: paste it inside your system, in Settings > Activation code.";
  if (!/^https:\/\/[a-z0-9.\-]+(:\d+)?$/i.test(data.u)) return msg.textContent = bn ? "কোডটি ঠিক নেই।" : "That code is not right.";
  const a = el("a", (bn ? "যান: " : "Go to ") + new URL(data.u).host, "btn");
  a.href = `${data.u}/app#activate=${encodeURIComponent(code)}`;
  msg.replaceChildren(el("p", bn ? "এই ঠিকানাটি আপনার সার্ভার তো?" : "Is this the address of your server?"), a);
};
