// Shared checks for the functions in this folder. (Vercel does not serve files that start with _.)

// Only this website's own pages may call these. Browsers send these headers and pages can't fake them.
export function sameSite(request) {
  const origin = request.headers.get('origin'), site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return false;
  if (!origin) return true;
  try { return new URL(origin).host === request.headers.get('host'); } catch { return false; }
}

// At most `max` calls per visitor in 10 minutes. Each running copy of the function counts on its
// own, so this slows abuse down; the Vercel Firewall rate limit rule is the real stop.
const WINDOW = 10 * 60 * 1000, seen = new Map();
export function tooMany(request, name, max) {
  const now = Date.now(), ip = (request.headers.get('x-forwarded-for') ?? '').split(',')[0].trim(), key = `${name} ${ip}`;
  if (seen.size > 5000) for (const [k, v] of seen) if (v.until < now) seen.delete(k);
  const v = seen.get(key);
  if (!v || v.until < now) { seen.set(key, { n: 1, until: now + WINDOW }); return false; }
  return ++v.n > max;
}
