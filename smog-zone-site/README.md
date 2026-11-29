# Smog Zone website (ranchocordovasmogcheck.com)

A rebuilt version of the Smog Zone site with every error from the website audit fixed.

## What's in here

- `dist/` – **the finished website.** Upload everything inside this folder to the web host.
- `src/pages/` – the text of each page.
- `src/snippets/` – blocks shared by several pages (the "Do I need a smog check?" tool).
- `src/assets/` – styles, script and icon.
- `build.py` – rebuilds `dist/` from `src/`. Business name, address, phone, hours and prices are set **once**, at the top of this file.

## Making changes

1. Edit the page in `src/pages/`, or the business details at the top of `build.py`.
2. Run `python3 build.py`.
3. Upload the new contents of `dist/`.

## Pages

Every page keeps its old web address, so existing Google rankings carry over.

| Address | Page |
|---|---|
| `/` | Home |
| `/smog-check-coupons/` | $39.75 coupon (printable) |
| `/star-station/` | STAR station |
| `/smog-check-services/` | Services & prices |
| `/clean-truck-check/` | Clean Truck Check |
| `/smogcheck-tips/` | Do I need a smog check? (rules + tool) |
| `/pass-smog-check-first-time/` | 12 tips to pass |
| `/about/` | About |
| `/contact-us/` | Contact & location |
| `/privacy-policy/` | Privacy policy |

These old addresses were merged into the pages above and now forward visitors automatically:
`/smog-check/`, `/smog-check-center/`, `/smog-check-near-me/`, `/smog-location/`, `/appointment/` → Contact ·
`/about-our-smog-center/`, `/gallery/` → About · `/resources/` → Smog Tips · `/terms-and-conditions/` → Privacy.

## Going live

**Option A – replace WordPress (simplest long term).** Upload `dist/` to the site's web root (via the host's file manager or FTP), replacing the WordPress files. Back up the old site first.

**Option B – keep WordPress.** Use these pages as the finished text and paste it into the WordPress pages, then fix the shared sidebar/footer under *Appearance → Widgets*.

After going live, submit `https://ranchocordovasmogcheck.com/sitemap.xml` in Google Search Console, and check the Google Business Profile matches: same name, address, phone, and hours (Mon–Sat 8–5, Sunday closed).
