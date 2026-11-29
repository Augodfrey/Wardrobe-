# Smog Zone website (ranchocordovasmogcheck.com)

A rebuilt version of the Smog Zone site with every error from the website audit fixed.

## What's in here

- `dist/` – **the finished website.** Upload everything inside this folder to the web host.
- `src/pages/` – the text of each page.
- `src/snippets/` – blocks shared by several pages (the "Do I need a smog check?" tool).
- `src/assets/` – styles, script, icon and self-hosted fonts.
- `SECURITY.md` – how the site is secured, and how to keep it that way.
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

**Option A – replace WordPress (recommended, most secure).** Back up the old site, then upload everything in `dist/`, including the hidden `.htaccess` file, to the site's web root using the host's file manager or SFTP. Then delete the old WordPress files and database.

**Option A2 – host from this repository.** Connect Netlify or Cloudflare Pages to this GitHub repo (build command `python3 smog-zone-site/build.py`, output folder `smog-zone-site/dist`) and point the domain at it. The `_headers` and `_redirects` files are picked up automatically, and every change pushed here goes live on its own.

**Option B – keep WordPress.** Use these pages as the finished text and paste it into the WordPress pages, then fix the shared sidebar/footer under *Appearance → Widgets*. The security settings in `SECURITY.md` won't apply in this case, so keep WordPress, its theme and its plugins updated.

After going live, submit `https://ranchocordovasmogcheck.com/sitemap.xml` in Google Search Console, and check the Google Business Profile matches: same name, address, phone, and hours (Mon–Sat 8–5, Sunday closed).
