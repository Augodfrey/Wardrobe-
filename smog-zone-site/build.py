#!/usr/bin/env python3
"""Build the Smog Zone website.

Business details live in BUSINESS below, in one place, so the name, address,
hours and phone can never drift apart between pages again.

Shared blocks in src/snippets/NAME.html are inserted with {{SNIPPET:NAME}}.
Each page in src/pages/ starts with a JSON comment holding its title,
description and URL path. Run:  python3 build.py
The finished site is written to dist/. Upload the contents of dist/ to the web host.
"""
import datetime
import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).parent
SRC = ROOT / "src"
DIST = ROOT / "dist"
SITE = "https://ranchocordovasmogcheck.com"

BUSINESS = {
    "NAME": "Smog Zone",
    "STREET": "10083 Folsom Boulevard, Ste D",
    "CITY": "Rancho Cordova",
    "STATE": "CA",
    "ZIP": "95670",
    "PHONE": "(916) 368-9152",
    "PHONE_TEL": "+19163689152",
    "HOURS_WEEK": "Mon – Sat: 8:00 AM – 5:00 PM",
    "HOURS_SUN": "Sunday: Closed",
    "PRICE": "39.75",
    "CERT": "8.25",
    "MAPS": "https://www.google.com/maps/search/?api=1&query=Smog+Zone+10083+Folsom+Blvd+Ste+D+Rancho+Cordova+CA+95670",
    "BAR": "https://www.bar.ca.gov/",
    "YEAR": str(datetime.date.today().year),
}
BUSINESS["ADDRESS"] = f'{BUSINESS["STREET"]}, {BUSINESS["CITY"]}, {BUSINESS["STATE"]} {BUSINESS["ZIP"]}'

# Main menu: (label, path)
NAV = [
    ("Coupon", "/smog-check-coupons/"),
    ("STAR Station", "/star-station/"),
    ("Services", "/smog-check-services/"),
    ("Clean Truck Check", "/clean-truck-check/"),
    ("Smog Tips", "/smogcheck-tips/"),
    ("About", "/about/"),
    ("Contact", "/contact-us/"),
]

# Old WordPress addresses that were merged into other pages.
# Each gets a tiny page that forwards visitors (and Google) to the new one.
REDIRECTS = {
    "/smog-check/": "/",
    "/smog-check-center/": "/contact-us/",
    "/smog-check-near-me/": "/contact-us/",
    "/smog-location/": "/contact-us/",
    "/appointment/": "/contact-us/",
    "/about-our-smog-center/": "/about/",
    "/gallery/": "/about/",
    "/resources/": "/smogcheck-tips/",
    "/terms-and-conditions/": "/privacy-policy/",
}

SERVICE_AREA = ["Rancho Cordova", "Gold River", "Fair Oaks", "Folsom", "Carmichael",
                "Citrus Heights", "Orangevale", "Roseville", "Rocklin", "Loomis",
                "Lincoln", "Auburn", "Shingle Springs", "Sacramento"]


def fill(text):
    for snip in sorted((SRC / "snippets").glob("*.html")):
        text = text.replace("{{SNIPPET:" + snip.stem + "}}", snip.read_text(encoding="utf-8"))
    for k, v in BUSINESS.items():
        text = text.replace("{{" + k + "}}", v)
    text = text.replace("{{AREAS}}", "".join(f"<span>{a}</span>" for a in SERVICE_AREA))
    left = re.findall(r"{{[A-Z_:a-z-]+}}", text)
    if left:
        raise SystemExit(f"Unknown placeholders: {set(left)}")
    return text


HEAD = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{description}">
<link rel="canonical" href="{canonical}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{description}">
<meta property="og:url" content="{canonical}">
<meta property="og:type" content="website">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/site.css">
<script type="application/ld+json">{schema}</script>
{extra_schema}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<div class="topbar">LOWEST PRICE GUARANTEED · NO WAIT TIME · <a href="tel:{{{{PHONE_TEL}}}}">CALL {{{{PHONE}}}}</a> · SE HABLA ESPAÑOL</div>
<header class="site">
  <div class="wrap hdr">
    <a class="logo" href="/">
      <span class="logo-mark">SZ</span>
      <span><b>Smog Zone</b><small>STAR Certified · Rancho Cordova</small></span>
    </a>
    <nav class="main" id="nav" aria-label="Main">
{nav}
    </nav>
    <button class="menu-btn" aria-controls="nav" aria-expanded="false">Menu</button>
    <a class="btn" href="tel:{{{{PHONE_TEL}}}}">📞 <span>{{{{PHONE}}}}</span></a>
  </div>
</header>
<main id="main">
"""

FOOT = """</main>
<footer>
  <div class="wrap">
    <div class="foot-grid">
      <div>
        <h4>{{NAME}}</h4>
        <p>{{STREET}}<br>{{CITY}}, {{STATE}} {{ZIP}}<br><a href="tel:{{PHONE_TEL}}">{{PHONE}}</a><br>Se habla español</p>
      </div>
      <div>
        <h4>Hours</h4>
        <p>{{HOURS_WEEK}}<br>{{HOURS_SUN}}</p>
        <p><a href="{{MAPS}}" target="_blank" rel="noopener">Get directions ↗</a></p>
      </div>
      <div>
        <h4>Smog Check</h4>
        <ul>
          <li><a href="/smog-check-coupons/">$39.75 Smog Coupon</a></li>
          <li><a href="/star-station/">STAR Station</a></li>
          <li><a href="/smog-check-services/">Services &amp; Prices</a></li>
          <li><a href="/clean-truck-check/">Clean Truck Check</a></li>
        </ul>
      </div>
      <div>
        <h4>Help</h4>
        <ul>
          <li><a href="/smogcheck-tips/">Do I Need a Smog Check?</a></li>
          <li><a href="/pass-smog-check-first-time/">How to Pass Smog</a></li>
          <li><a href="/about/">About Smog Zone</a></li>
          <li><a href="/contact-us/">Contact &amp; Location</a></li>
          <li><a href="/privacy-policy/">Privacy Policy</a></li>
        </ul>
      </div>
    </div>
    <div class="legal">
      <span>Copyright © {{YEAR}} {{NAME}} · ranchocordovasmogcheck.com</span>
      <span>*${{PRICE}} with coupon plus ${{CERT}} certificate. 1999 &amp; older regular price. Trucks, SUVs &amp; vans extra.</span>
    </div>
  </div>
</footer>
<a class="btn mobile-call" href="tel:{{PHONE_TEL}}">📞 Call {{NAME}} · {{PHONE}}</a>
<script src="/assets/site.js"></script>
</body>
</html>
"""


def schema():
    b = BUSINESS
    return json.dumps({
        "@context": "https://schema.org",
        "@type": "AutomotiveBusiness",
        "name": b["NAME"],
        "url": SITE + "/",
        "telephone": "+1-916-368-9152",
        "address": {"@type": "PostalAddress", "streetAddress": b["STREET"],
                    "addressLocality": b["CITY"], "addressRegion": b["STATE"],
                    "postalCode": b["ZIP"], "addressCountry": "US"},
        "openingHoursSpecification": [{
            "@type": "OpeningHoursSpecification",
            "dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
            "opens": "08:00", "closes": "17:00"}],
        "priceRange": "$",
        "knowsLanguage": ["en", "es"],
        "areaServed": SERVICE_AREA,
        "makesOffer": {"@type": "Offer", "name": "Smog check with coupon",
                       "price": b["PRICE"], "priceCurrency": "USD"},
    })


def nav_html(current):
    out = []
    for label, path in NAV:
        cur = ' aria-current="page"' if path == current else ""
        out.append(f'      <a href="{path}"{cur}>{label}</a>')
    return "\n".join(out)


def write(path, html):
    target = DIST / path.strip("/") / "index.html" if path != "/" else DIST / "index.html"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(html, encoding="utf-8")


def build():
    if DIST.exists():
        shutil.rmtree(DIST)
    shutil.copytree(SRC / "assets", DIST / "assets")
    pages = []
    for f in sorted((SRC / "pages").glob("*.html")):
        raw = f.read_text(encoding="utf-8")
        m = re.match(r"\s*<!--(.*?)-->", raw, re.S)
        if not m:
            raise SystemExit(f"{f.name}: missing JSON header comment")
        meta = json.loads(m.group(1))
        body = raw[m.end():]
        head = HEAD.format(
            title=meta["title"], description=meta["description"],
            canonical=SITE + meta["path"], schema=schema(),
            extra_schema=meta.get("extra_schema", ""), nav=nav_html(meta["path"]))
        write(meta["path"], fill(head + body + FOOT))
        pages.append(meta["path"])

    for old, new in REDIRECTS.items():
        write(old, f"""<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>Moved | Smog Zone</title><link rel="canonical" href="{SITE}{new}">
<meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url={new}">
</head><body><p>This page has moved to <a href="{new}">{SITE}{new}</a>.</p></body></html>
""")

    urls = "".join(f"<url><loc>{SITE}{p}</loc></url>" for p in pages)
    (DIST / "sitemap.xml").write_text(
        f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>\n')
    (DIST / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {SITE}/sitemap.xml\n")
    print(f"Built {len(pages)} pages and {len(REDIRECTS)} redirects into {DIST}")


if __name__ == "__main__":
    build()
