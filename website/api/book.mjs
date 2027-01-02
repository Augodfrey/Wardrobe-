// Books a time in the shop app, then emails a confirmation to the customer (if they gave an
// address) and a notice to the shop. Email settings are in _mail.mjs. A problem with an email
// never undoes the booking: the answer says whether the customer's email went out.
import { sameSite, tooMany } from './_guard.mjs';
import { PHONE, SITE, businessEmail, esc, missingSettings, page, send, validEmail } from './_mail.mjs';

const SHOP_APP = 'https://smog-shop-manager.vercel.app/book/api';
const FIELDS = ['name', 'phone', 'email', 'year', 'make', 'model', 'date', 'time', 'use_coupon', 'coupon_code', 'sms_opt_in'];
const UNSURE = `We could not confirm your booking. Please call ${PHONE} before you come in.`;
const MAP = 'https://www.google.com/maps/dir/?api=1&destination=10083+Folsom+Boulevard+Suite+D+Rancho+Cordova+CA+95670';
const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const fail = (error, status) => reply({ ok: false, error }, status);

export async function POST(request) {
  if (!request.headers.get('origin') || !sameSite(request)) return fail('not allowed', 403);
  if (!(Number(request.headers.get('content-length')) <= 8192)) return fail('too large', 413);
  if (tooMany(request, 'book', 10)) return fail(`That’s a lot of tries. Please call ${PHONE} to book.`, 429);
  let form;
  try { form = await request.formData(); } catch { return fail('Please fill in the form.', 400); }
  if (form.get('website')) return reply({ ok: true }); // spam bots fill the hidden field
  const v = Object.fromEntries(FIELDS.map(f => [f, String(form.get(f) ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, f === 'email' ? 255 : 80)]));
  v.email = v.email.toLowerCase();
  if (v.email && !validEmail(v.email)) return fail('Please check your email address, or leave it empty.', 400);

  const booking = new FormData();
  for (const f of FIELDS) if (v[f]) booking.set(f, v[f]);
  let booked;
  try {
    const r = await fetch(SHOP_APP, { method: 'POST', body: booking, signal: AbortSignal.timeout(20000) });
    booked = await r.json();
    if (!booked.ok) return reply({ ok: false, error: booked.error || UNSURE, taken: booked.taken }, r.ok ? 400 : r.status);
  } catch (e) {
    console.error('Booking', e);
    return fail(UNSURE, 503);
  }

  const day = new Date(`${booked.date}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' });
  const when = `${day} at ${booked.label}`, car = [v.year, v.make, v.model].filter(Boolean).join(' ');
  const missing = missingSettings();
  let emailed = false;
  if (missing.length) console.error('Booking email is not set up:', missing.join(', '));
  else {
    const shop = businessEmail(), unique = [booked.date, v.time, v.phone.replace(/\D/g, ''), Date.now()].join(' ');
    const list = rows => rows.filter(r => r[1]).map(([k, x]) => `<b>${k}:</b> ${esc(x)}`).join('<br>');
    const plain = rows => rows.filter(r => r[1]).map(r => r.join(': ')).join('\n');
    const mine = [['When', when], ['Vehicle', car], ['Coupon', booked.coupon]];
    const theirs = [['When', when], ['Name', v.name], ['Phone', v.phone], ['Email', v.email], ['Vehicle', car], ['Coupon', booked.coupon]];
    const jobs = [send('booking-notice', unique, {
      to: [shop], ...(v.email && { reply_to: v.email }), subject: `New booking: ${when}`,
      html: page(`<p><b>New booking from your website</b></p><p>${list(theirs)}</p><p><a href="https://smog-shop-manager.vercel.app/appointments">Open Appointments</a></p>`),
      text: `New booking from your website\n\n${plain(theirs)}\n\nhttps://smog-shop-manager.vercel.app/appointments`,
    })];
    if (v.email) jobs.push(send('booking', unique, {
      to: [v.email], reply_to: shop, subject: `You’re booked: ${when}`,
      html: page(`<p>Your smog check at Smog Zone is booked.</p><p>${list(mine)}</p>
        <p><b>Smog Zone</b><br>10083 Folsom Blvd, Suite D, Rancho Cordova, CA 95670<br>Between Quick Fit Tires and the Chevron gas station with Baskin-Robbins<br><a href="${MAP}">Get directions</a></p>
        <p>Bring your DMV renewal notice if you have one. The test takes 10–15 minutes.</p>
        <p>To change or cancel, call ${PHONE}.</p>
        <p style="font-size:13px;color:#5b6472">You got this email because this address was entered with a booking at <a href="${SITE}">smogzone.net</a>. If that wasn’t you, please call us.</p>`),
      text: `Your smog check at Smog Zone is booked.\n\n${plain(mine)}\n\nSmog Zone, 10083 Folsom Blvd, Suite D, Rancho Cordova, CA 95670. Between Quick Fit Tires and the Chevron gas station with Baskin-Robbins.\nDirections: ${MAP}\n\nBring your DMV renewal notice if you have one. The test takes 10-15 minutes.\nTo change or cancel, call ${PHONE}.\n\nYou got this email because this address was entered with a booking at smogzone.net. If that wasn't you, please call us.`,
    }));
    const done = await Promise.allSettled(jobs);
    done.forEach((d, i) => d.status === 'rejected' && console.error(i ? 'Booking email to customer' : 'Booking notice to shop', d.reason));
    emailed = done[1]?.status === 'fulfilled';
  }
  return reply({ ok: true, date: booked.date, label: booked.label, coupon: booked.coupon, emailed });
}
