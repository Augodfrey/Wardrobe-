#!/usr/bin/env python3
"""Build the Smog Zone website.

Business details live in BUSINESS below, in one place, so the name, address,
hours and phone can never drift apart between pages again.

Shared blocks in src/snippets/NAME.html are inserted with {{SNIPPET:NAME}}.
Each page in src/pages/ starts with a JSON comment holding its title,
description and URL path. Run:  python3 build.py
The finished site is written to dist/. Upload the contents of dist/ to the web host.

Security by design (see SECURITY.md):
  * Static output only: no database, no login, no server code, no third-party scripts.
  * Every page ships a strict Content Security Policy, and dist/ includes header
    files for Apache (.htaccess) and Netlify/Cloudflare Pages (_headers).
  * The build refuses to finish if any page breaks the policy (inline scripts,
    inline styles, event handlers, javascript: links, outside resources, http:// links).
  * Uses only the Python standard library, so there are no packages to compromise.
"""
import datetime
import html
import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent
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
    "MAPS": "https://www.google.com/maps/search/?api=1&amp;query=Smog+Zone+10083+Folsom+Blvd+Ste+D+Rancho+Cordova+CA+95670",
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

# Old WordPress addresses that were merged into other pages. The web server sends a
# permanent (301) redirect where it can; a small forwarding page covers other hosts.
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

# ---------------------------------------------------------------- security policy
# Everything the site loads comes from the site itself. Nothing may frame it, post
# forms from it, or run code that isn't the one script file we ship.
CSP = "; ".join([
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'none'",
    "manifest-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
    "require-trusted-types-for 'script'",
    "trusted-types 'none'",
])
# The <meta> copy can't carry frame-ancestors (browsers ignore it there); the header does.
CSP_META = "; ".join(p for p in CSP.split("; ") if not p.startswith("frame-ancestors"))

SECURITY_HEADERS = {
    "Content-Security-Policy": CSP,
    "Strict-Transport-Security": "max-age=31536000",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), "
                          "serial=(), hid=(), accelerometer=(), gyroscope=(), magnetometer=()",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
}

SAFE_PATH = re.compile(r"^/(?:[a-z0-9]+(?:-[a-z0-9]+)*/)*$")
SAFE_NAME = re.compile(r"^[a-z0-9-]+$")


def safe_path(p, where):
    """Only lowercase-letter/number/hyphen folders: no '..', no odd characters."""
    if not SAFE_PATH.match(p):
        raise SystemExit(f"{where}: unsafe page path {p!r}")
    return p


def esc(s):
    return html.escape(s, quote=True)


def fill(text):
    for snip in sorted((SRC / "snippets").glob("*.html")):
        if not SAFE_NAME.match(snip.stem):
            raise SystemExit(f"Bad snippet file name: {snip.name}")
        text = text.replace("{{SNIPPET:" + snip.stem + "}}", snip.read_text(encoding="utf-8"))
    for k, v in BUSINESS.items():
        text = text.replace("{{" + k + "}}", v)
    text = text.replace("{{AREAS}}", "".join(f"<span>{esc(a)}</span>" for a in SERVICE_AREA))
    left = re.findall(r"{{[A-Za-z_:-]+}}", text)
    if left:
        raise SystemExit(f"Unknown placeholders: {set(left)}")
    # Every link that opens a new tab gets noopener + noreferrer.
    text = re.sub(r'target="_blank"(?: rel="[^"]*")?', 'target="_blank" rel="noopener noreferrer"', text)
    return text


HEAD = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="{csp}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>{title}</title>
<meta name="description" content="{description}">
<link rel="canonical" href="{canonical}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{description}">
<meta property="og:url" content="{canonical}">
<meta property="og:type" content="website">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/assets/fonts/Inter-Variable.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css">
<script type="application/ld+json">{schema}</script>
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
    <button class="menu-btn" type="button" aria-controls="nav" aria-expanded="false">Menu</button>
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
        <p><a href="{{MAPS}}" target="_blank">Get directions ↗</a></p>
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
    data = json.dumps({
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
    # Keep the data from ever closing its <script> tag early.
    return data.replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")


def nav_html(current):
    out = []
    for label, path in NAV:
        safe_path(path, "NAV")
        cur = ' aria-current="page"' if path == current else ""
        out.append(f'      <a href="{path}"{cur}>{esc(label)}</a>')
    return "\n".join(out)


def write(path, text):
    target = (DIST / path.strip("/") / "index.html").resolve()
    if DIST.resolve() not in target.parents:
        raise SystemExit(f"Refusing to write outside dist/: {target}")
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(text, encoding="utf-8")


# ---------------------------------------------------------------- policy checks
LINT_RULES = [
    (r"<script(?![^>]*\bsrc=\"/assets/site\.js\")(?![^>]*type=\"application/ld\+json\")", "inline or outside <script>"),
    (r"<style\b", "inline <style> block (use src/assets/site.css)"),
    (r"\sstyle=\"", "inline style attribute (add a class in site.css)"),
    (r"\son[a-z]+\s*=", "inline event handler like onclick= (use site.js)"),
    (r"javascript:", "javascript: link"),
    (r"<(?:iframe|object|embed|form[^>]*action)\b", "embedded frame/object or form that posts somewhere"),
    (r"(?:src|href)=\"http://", "insecure http:// link"),
    (r"<(?:script|img|source|video|audio)\b[^>]*\bsrc=\"(?:https?:)?//", "resource loaded from another site"),
    (r"<link\b(?![^>]*rel=\"canonical\")[^>]*\bhref=\"(?:https?:)?//", "stylesheet or file loaded from another site"),
]

# Ways a script can turn text into code or HTML. site.js must use none of them.
JS_RULES = [r"\binnerHTML\b", r"\bouterHTML\b", r"insertAdjacentHTML", r"document\.write",
            r"\beval\s*\(", r"new\s+Function\b", r"set(?:Timeout|Interval)\s*\(\s*['\"`]"]


def lint(name, text):
    problems = [msg for rx, msg in LINT_RULES if re.search(rx, text, re.I)]
    if problems:
        raise SystemExit(f"Security check failed in {name}: " + "; ".join(problems))


def server_files():
    """Security headers and redirects for the two most common kinds of host."""
    h = "\n".join(f"  {k}: {v}" for k, v in SECURITY_HEADERS.items())
    redirects = "\n".join(f"{old} {new} 301" for old, new in REDIRECTS.items())
    (DIST / "_headers").write_text(f"/*\n{h}\n")          # Netlify, Cloudflare Pages
    (DIST / "_redirects").write_text(redirects + "\n")     # Netlify, Cloudflare Pages

    ap_headers = "\n".join(f'  Header always set {k} "{v}"' for k, v in SECURITY_HEADERS.items())
    ap_redirects = "\n".join(f"Redirect 301 {old} {SITE}{new}" for old, new in REDIRECTS.items())
    (DIST / ".htaccess").write_text(f"""# Smog Zone - Apache settings (most shared/cPanel hosts). Generated by build.py.
# Don't list folder contents
Options -Indexes
ServerSignature Off

# Always use HTTPS
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteCond %{{HTTPS}} !=on
  RewriteCond %{{HTTP:X-Forwarded-Proto}} !=https
  RewriteRule ^ https://%{{HTTP_HOST}}%{{REQUEST_URI}} [L,R=301]
  # Block hidden files (.git, .env and the like), except .well-known
  RewriteRule (^|/)\\.(?!well-known/) - [F]
  # Old WordPress login and admin addresses: answer "gone" instead of inviting attacks
  RewriteRule ^(wp-admin|wp-login\\.php|xmlrpc\\.php|wp-content|wp-includes|wp-json) - [G]
</IfModule>

# Old addresses that were merged into other pages
{ap_redirects}

# Security headers
<IfModule mod_headers.c>
{ap_headers}
  Header always unset X-Powered-By
</IfModule>

AddType font/woff2 .woff2
AddType image/svg+xml .svg
""")


def build():
    if DIST.resolve().parent != ROOT:
        raise SystemExit("dist/ must sit next to build.py")
    if DIST.exists():
        shutil.rmtree(DIST)
    shutil.copytree(SRC / "assets", DIST / "assets")
    js = (SRC / "assets" / "site.js").read_text(encoding="utf-8")
    js_code = re.sub(r"//.*", "", js)  # ignore comments
    bad = [rx for rx in JS_RULES if re.search(rx, js_code)]
    if bad:
        raise SystemExit(f"Security check failed in site.js: unsafe pattern(s) {bad}")

    pages = []
    for f in sorted((SRC / "pages").glob("*.html")):
        raw = f.read_text(encoding="utf-8")
        m = re.match(r"\s*<!--(.*?)-->", raw, re.S)
        if not m:
            raise SystemExit(f"{f.name}: missing JSON header comment")
        meta = json.loads(m.group(1))
        path = safe_path(meta["path"], f.name)
        if path in pages:
            raise SystemExit(f"{f.name}: duplicate path {path}")
        head = HEAD.format(
            csp=CSP_META, title=esc(meta["title"]), description=esc(meta["description"]),
            canonical=SITE + path, schema=schema(), nav=nav_html(path))
        out = fill(head + raw[m.end():] + FOOT)
        lint(f.name, out)
        write(path, out)
        pages.append(path)

    for old, new in REDIRECTS.items():
        safe_path(old, "REDIRECTS"), safe_path(new, "REDIRECTS")
        if old in pages:
            raise SystemExit(f"Redirect {old} would hide a real page")
        out = f"""<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="{CSP_META}">
<title>Moved | Smog Zone</title><link rel="canonical" href="{SITE}{new}">
<meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url={new}">
</head><body><p>This page has moved to <a href="{new}">{SITE}{new}</a>.</p></body></html>
"""
        lint(old, out)
        write(old, out)

    urls = "".join(f"<url><loc>{SITE}{p}</loc></url>" for p in pages)
    (DIST / "sitemap.xml").write_text(
        f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>\n')
    (DIST / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {SITE}/sitemap.xml\n")
    server_files()
    print(f"Built {len(pages)} pages and {len(REDIRECTS)} redirects into {DIST} (security checks passed)")


if __name__ == "__main__":
    build()
