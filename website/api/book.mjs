// Takes an appointment request: holds the time in the shop app, emails the shop, and tells the
// customer (if they gave an address) that the request came in. The shop confirms by replying to
// its email, or with the Confirm button in it, which opens a reply already written. Email settings are in _mail.mjs. A problem with an email
// never undoes the request: the answer says whether the customer's email went out.
import { sameSite, tooMany } from './_guard.mjs';
import { PHONE, SITE, businessEmail, esc, missingSettings, page, send, validEmail } from './_mail.mjs';

const SHOP_APP = 'https://smog-shop-manager.vercel.app/book/api';
const FIELDS = ['name', 'phone', 'email', 'year', 'make', 'model', 'date', 'time', 'use_coupon', 'coupon_code', 'sms_opt_in'];
const UNSURE = `We could not send your request. Please call ${PHONE} to book.`;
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
    const confirm = v.email && `mailto:${encodeURIComponent(v.email)}?subject=${encodeURIComponent(`Confirmed: your smog check on ${when}`)}&body=${encodeURIComponent(
      `Hi ${v.name},\n\nYour appointment is confirmed for ${when}.\n\nVehicle: ${car}\n${booked.coupon ? `Coupon: ${booked.coupon}\n` : ''}\nSmog Zone\n10083 Folsom Blvd, Suite D, Rancho Cordova, CA 95670\nBetween Quick Fit Tires and the Chevron gas station\n${PHONE}\n\nTo change or cancel, call us or reply to this email.\n\nThank you!`)}`;
    const tel = `tel:${v.phone.replace(/[^\d+]/g, '')}`;
    const jobs = [send('booking-notice', unique, {
      to: [shop], ...(v.email && { reply_to: v.email }), subject: `Appointment request: ${when}`,
      html: page(`<p><b>New appointment request from your website</b></p><p>${list(theirs)}</p>
        ${confirm ? `<p><a href="${esc(confirm)}" style="display:inline-block;padding:12px 22px;border-radius:8px;background:#0050b8;color:#fff;font-weight:bold;text-decoration:none">Confirm Appointment</a></p><p>The button opens an email that is already written. Just press Send. Or reply to this email to write your own.</p>` : `<p><b>No email given.</b> <a href="${esc(tel)}">Call ${esc(v.phone)}</a> to confirm.</p>`}
        <p>The time is being held. If you can’t take it, tell the customer and cancel it in the app.</p><p><a href="https://smog-shop-manager.vercel.app/appointments">Open Appointments</a></p>`),
      text: `New appointment request from your website\n\n${plain(theirs)}\n\n${v.email ? 'Reply to this email to confirm it with the customer.' : 'No email given. Call the customer to confirm.'}\nThe time is being held. If you can\'t take it, tell the customer and cancel it in the app.\n\nhttps://smog-shop-manager.vercel.app/appointments`,
    })];
    if (v.email) jobs.push(send('booking', unique, {
      to: [v.email], reply_to: shop, subject: `We got your appointment request: ${when}`,
      html: page(`<p>Thanks! We got your request for a smog check at Smog Zone. We are holding this time and will email or call you to confirm it.</p><p>${list(mine)}</p>
        <p><b>Smog Zone</b><br>10083 Folsom Blvd, Suite D, Rancho Cordova, CA 95670<br>Between Quick Fit Tires and the Chevron gas station with Baskin-Robbins<br><a href="${MAP}">Get directions</a></p>
        <p>Bring your DMV renewal notice if you have one. The test takes 10–15 minutes.</p>
        <p>To change or cancel, reply to this email or call ${PHONE}.</p>
        <p style="font-size:13px;color:#5b6472">You got this email because this address was entered with a request at <a href="${SITE}">smogzone.net</a>. If that wasn’t you, please call us.</p>`),
      text: `Thanks! We got your request for a smog check at Smog Zone. We are holding this time and will email or call you to confirm it.\n\n${plain(mine)}\n\nSmog Zone, 10083 Folsom Blvd, Suite D, Rancho Cordova, CA 95670. Between Quick Fit Tires and the Chevron gas station with Baskin-Robbins.\nDirections: ${MAP}\n\nBring your DMV renewal notice if you have one. The test takes 10-15 minutes.\nTo change or cancel, reply to this email or call ${PHONE}.\n\nYou got this email because this address was entered with a request at smogzone.net. If that wasn't you, please call us.`,
    }));
    const done = await Promise.allSettled(jobs);
    done.forEach((d, i) => d.status === 'rejected' && console.error(i ? 'Booking email to customer' : 'Booking notice to shop', d.reason));
    emailed = done[1]?.status === 'fulfilled';
  }
  return reply({ ok: true, date: booked.date, label: booked.label, coupon: booked.coupon, emailed });
}
