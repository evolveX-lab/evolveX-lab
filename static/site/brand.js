const BRAND = {"company": "EvolveX", "product": "Einstein"};
document.addEventListener("DOMContentLoaded", () => document.querySelectorAll("[data-brand]").forEach(e => e.textContent = BRAND[e.dataset.brand]));
