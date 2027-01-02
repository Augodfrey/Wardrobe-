// Emails the coupon to a customer, and tells the shop who asked for it. Settings are in _mail.mjs.
import { sameSite, tooMany } from './_guard.mjs';
import { PHONE, SITE, businessEmail, esc, missingSettings, page, send as mail, validEmail } from './_mail.mjs';

const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
// `code` says which part failed (never any key or address), so a problem can be found without the logs
const fail = (error, status, code) => reply({ ok: false, error, code }, status);
const image = `<p><img src="${SITE}/images/coupon.jpg" alt="Smog Zone coupon: $39.75 smog check plus $8.25 certificate, with a free retest if your vehicle doesn’t pass" width="420" style="max-width:100%;height:auto"></p>`;

// Each address gets one coupon a day
const send = (kind, email, message) => mail(kind, `${new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' })} ${email}`, message);

export async function POST(request) {
  if (!request.headers.get('origin') || !sameSite(request)) return fail('not allowed', 403);
  if (!(Number(request.headers.get('content-length')) <= 4096)) return fail('too large', 413);
  if (tooMany(request, 'coupon', 5)) return fail('That’s a lot of requests. Please try again in 10 minutes.', 429);
  let form;
  try { form = await request.formData(); } catch { return fail('Please enter your email address.', 400); }
  if (form.get('website')) return reply({ ok: true }); // spam bots fill the hidden field
  const email = String(form.get('email') ?? '').trim().toLowerCase();
  if (!validEmail(email)) return fail('Please check your email address.', 400);
  const BUSINESS_EMAIL = businessEmail(), missing = missingSettings();
  if (missing.length) {
    console.error('Coupon email is not set up:', missing.join(', '));
    return fail('unavailable', 503, `setup ${missing.join(' ')}`);
  }
  try {
    await send('coupon', email, {
      to: [email], reply_to: BUSINESS_EMAIL, subject: 'Your $39.75 Smog Zone coupon',
      html: page(`<p>Thanks for asking for our coupon. Show it before your test, on your phone or printed.</p>${image}
        <p><b>Smog Zone</b><br>10083 Folsom Blvd, Suite D, Rancho Cordova, CA 95670<br>Between Quick Fit Tires and the Chevron gas station with Baskin-Robbins<br>${PHONE}<br>Monday to Saturday, 8 AM to 5 PM</p>
        <p>$39.75 plus the $8.25 certificate, for most 2000 and newer cars and light trucks. Some trucks, SUVs and vans cost extra. Restrictions apply.</p>
        <p><a href="${SITE}/#book">Book a time</a> or just drive in.</p>
        <p style="font-size:13px;color:#5b6472">You got this email because this address was entered at smogzone.net. If that wasn’t you, you can ignore it.</p>`),
      text: `Your Smog Zone coupon: $39.75 smog check plus the $8.25 certificate, for most 2000 and newer cars and light trucks. Free retest if your vehicle doesn't pass. Some trucks, SUVs and vans cost extra. Restrictions apply.\n\nSee the coupon: ${SITE}/images/coupon.jpg\nShow it before your test.\n\nSmog Zone, 10083 Folsom Blvd, Suite D, Rancho Cordova, CA 95670. ${PHONE}. Monday to Saturday, 8 AM to 5 PM.\n\nYou got this email because this address was entered at smogzone.net. If that wasn't you, you can ignore it.`,
    });
  } catch (e) {
    console.error('Coupon to customer', e);
    return fail('unavailable', 503, typeof e.code === 'string' ? e.code : `mail-${e.name}`);
  }
  // The customer has the coupon by now, so a problem here is only logged
  await send('notice', email, {
    to: [BUSINESS_EMAIL], reply_to: email, subject: `Coupon request from ${email}`,
    html: page(`<p><b>${esc(email)}</b> asked for the $39.75 coupon on your website. It was sent to them.</p><p>Reply to this email to write to them.</p>${image}`),
    text: `${email} asked for the $39.75 coupon on your website. It was sent to them. Reply to this email to write to them.`,
  }).catch(e => console.error('Coupon notice to shop', e));
  return reply({ ok: true });
}
