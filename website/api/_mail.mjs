// Sends email through Resend, for the functions in this folder. Set these in the Vercel project:
//   RESEND_API_KEY   from resend.com
//   COUPON_FROM      a sender on a domain verified there, e.g. Smog Zone <coupons@smogzone.net>
//   BUSINESS_EMAIL   where the shop gets its notices
import { createHash } from 'node:crypto';

export const SITE = 'https://www.smogzone.net', PHONE = '(916) 368-9152';
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const page = body => `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#10151c">${body}</div>`;
export const validEmail = s => s.length <= 254 && /^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+\.[a-z0-9-]{2,}$/.test(s);

// Just the address from a typed-in setting, so stray quotes, spaces or brackets around it do no harm
const address = v => (v ?? '').match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/)?.[0];
export const businessEmail = () => address(process.env.BUSINESS_EMAIL);
export const missingSettings = () =>
  [!process.env.RESEND_API_KEY?.trim() && 'key', !address(process.env.COUPON_FROM) && 'from', !businessEmail() && 'business'].filter(Boolean);

// Resend skips a repeat of the same `unique` text for 24 hours
export async function send(kind, unique, message) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY.trim()}`, 'Content-Type': 'application/json',
      'Idempotency-Key': `${kind}-${createHash('sha256').update(unique).digest('hex')}`,
    },
    body: JSON.stringify({ from: `Smog Zone <${address(process.env.COUPON_FROM)}>`, ...message }),
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) {
    const text = await r.text();
    let name = '';
    try { name = String(JSON.parse(text).name ?? '').replace(/[^a-z_]/g, '').slice(0, 40); } catch {}
    throw Object.assign(new Error(`Resend ${r.status} ${text.slice(0, 300)}`), { code: `mail-${r.status} ${name}`.trim() });
  }
}
