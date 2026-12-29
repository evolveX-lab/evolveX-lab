# Live link pawar por ekbar:  python set_url.py https://USERNAME.github.io/REPO/
import sys, re, json, pathlib
url = sys.argv[1].rstrip("/") + "/"
here = pathlib.Path(__file__).parent
pages = ["index.html", "robot.html", "about.html", "help.html"]
for p in pages:
    f = here / p; s = f.read_text(encoding="utf-8")
    s = re.sub(r'<link rel="canonical"[^>]*>\n?', "", s)
    s = re.sub(r'<script type="application/ld\+json">.*?</script>\n?', "", s, flags=re.S)
    link = url if p == "index.html" else url + p
    add = f'<link rel="canonical" href="{link}">\n'
    if p == "index.html":
        add += '<script type="application/ld+json">' + json.dumps([{"@context": "https://schema.org", "@type": t, "name": "EvolveX", "url": url, **({"slogan": "Technology Beyond Boundaries"} if t == "Organization" else {})} for t in ("Organization", "WebSite")]) + '</script>\n'
    f.write_text(s.replace("</head>", add + "</head>", 1), encoding="utf-8")
(here / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + "".join(f"<url><loc>{url if p == 'index.html' else url + p}</loc></url>" for p in pages) + "</urlset>\n", encoding="utf-8")
(here / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {url}sitemap.xml\n", encoding="utf-8")
print("Done:", url)
