/* Which product's app to install. Each product has its own app page with its own name and icon. */
(async () => {
  const box = $("#apps");
  const list = (await get("/api/products") || []).filter(p => p.kind === "product" && p.status !== "soon");
  const draw = () => box.replaceChildren(...(!list.length ? [say("এখনো কোনো অ্যাপ নেই", "No app yet", "p")] : list.map(p => {
    const card = el("div", "", "card appcard");
    const pic = el("img"); pic.src = p.image || "static/img/front.jpg"; pic.alt = "";
    const go = say("ইনস্টল", "Install", "a"); go.className = "btn"; go.href = `app-${encodeURIComponent(p.id)}.html`;
    card.append(pic, say(p.title_bn, p.title), go); return card;
  })));
  document.addEventListener("lang", draw);
  draw();
})();
