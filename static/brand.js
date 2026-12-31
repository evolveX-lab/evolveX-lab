const BRAND = {"company": "Evolvex", "product": "Einstein", "slogan": "Technology beyond boundaries", "url": "", "site": true};
document.addEventListener("DOMContentLoaded", () => document.querySelectorAll("[data-brand]").forEach(e => e.textContent = BRAND[e.dataset.brand]));
