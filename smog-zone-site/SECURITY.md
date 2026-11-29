# Security design: Smog Zone website

The site is built so that there is very little to attack, and so that a mistake in a
future edit is caught before it ever goes live.

## 1. Nothing to break into

| Old WordPress site | New site |
|---|---|
| Login page (`/wp-admin`) exposed to the internet | No login page at all |
| Database that can be hacked or leaked | No database |
| PHP code running on every visit | Plain files only, nothing runs on the server |
| Plugins and themes that need constant updates | No plugins, nothing to patch |
| Contact form that can be spammed or abused | No forms; customers call or walk in |

The site doesn't collect any visitor data. The "Do I need a smog check?" tool runs
entirely in the visitor's browser and sends nothing anywhere.

## 2. Nothing from other websites

Every file the site uses (styles, script, fonts, icon) is served from the site itself.
No Google Fonts, no tracking scripts, no outside code. If another company's server is
hacked, your site isn't affected, and visitors aren't tracked by third parties.

## 3. Browser protection on every page

`build.py` puts a strict **Content Security Policy** on every page and generates the same
rules as server headers in `dist/.htaccess` (Apache / cPanel hosts) and `dist/_headers`
(Netlify, Cloudflare Pages). Together they tell browsers:

| Setting | What it stops |
|---|---|
| Content-Security-Policy | Runs only the site's own script file. Blocks injected code, outside scripts, embedded frames, and form hijacking. |
| Trusted Types | Blocks the browser features attackers use to turn text into code. |
| frame-ancestors / X-Frame-Options | Other sites can't show your pages inside theirs (clickjacking). |
| Strict-Transport-Security | Browsers always use the secure `https://` version. |
| X-Content-Type-Options | Browsers can't be tricked into treating a file as a different type. |
| Referrer-Policy | Limits what other sites learn when a visitor clicks a link out. |
| Permissions-Policy | Turns off camera, microphone, location, payments and other device access. |
| Cross-Origin policies | Keeps other sites from reaching into this one. |

`.htaccess` also forces HTTPS, hides folder listings and hidden files, and answers
requests for old WordPress addresses (`wp-login.php`, `xmlrpc.php`, …) with "gone",
so bots probing for WordPress find nothing.

## 4. The build refuses unsafe pages

`python3 build.py` stops with an error, and writes nothing usable, if any page has:

- an inline `<script>`, a script from another site, or an `onclick=`-style handler
- a `javascript:` link, an `<iframe>`, or a form that posts somewhere
- an inline `style=""` or `<style>` block
- a file loaded from another site, or any `http://` link
- a page address with anything other than lowercase letters, numbers and hyphens

It also escapes page titles and descriptions, checks that `site.js` never turns text
into HTML or code, and adds `rel="noopener noreferrer"` to every link that opens a new tab.
The build uses only Python's standard library, so there are no packages that could be
tampered with.

## 5. Keeping it secure (for the owner)

Most real-world break-ins come through accounts, not code. Please:

1. **Turn on two-step verification** for the web host, the domain registrar, the Google
   Business Profile, and the email account that controls them.
2. **Lock the domain** at the registrar (registrar lock / transfer lock).
3. **Upload with SFTP, not plain FTP**, or connect the host to this GitHub repository.
4. When the old WordPress site is replaced, **delete its files and its database**. Don't
   leave old copies or backup `.zip` files in the web folder.
5. After going live, test the site at <https://securityheaders.com> and
   <https://developer.mozilla.org/en-US/observatory>. Both should show an A or A+.

## Changing the rules

The policy lives in `CSP` and `SECURITY_HEADERS` near the top of `build.py`. If you
ever add something from another site, like an embedded map or a booking widget, the
build will stop and say why. Add only that one site to the policy, and only where
it's needed.
