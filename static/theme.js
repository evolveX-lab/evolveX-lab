const t = document.documentElement.dataset;
try { t.theme = localStorage.getItem("theme") || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"); } catch { t.theme = "dark"; }
addEventListener("DOMContentLoaded", () => {
  const b = document.createElement("button"); b.id = "themebtn"; b.textContent = "◐"; b.ariaLabel = "Light or dark";
  b.onclick = () => { t.theme = t.theme === "dark" ? "light" : "dark"; try { localStorage.setItem("theme", t.theme); } catch {} };
  document.body.append(b);
});
