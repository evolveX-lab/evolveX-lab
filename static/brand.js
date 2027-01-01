const BRAND = {"company": "Evolve-X", "product": "Desk-Mate", "slogan": "Technology beyond boundaries", "url": "https://evolvex-lab.github.io/evolveX-lab/", "site": true};
document.addEventListener("DOMContentLoaded", () => document.querySelectorAll("[data-brand]").forEach(e => e.textContent = BRAND[e.dataset.brand]));
