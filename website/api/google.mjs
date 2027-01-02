// Live details from the shop's Google Business Profile, through Google's Places API.
//   /api/google?part=hours    open or closed now, and this week's hours (holidays included)
//   /api/google?part=reviews  rating, number of reviews, and the reviews Google picks (5 at most)
// Runs on the server so the key stays private. Set GOOGLE_PLACES_API_KEY in the Vercel project.
// GOOGLE_PLACE_ID is optional: without it the shop is looked up by name and address, and used only
// if its phone number matches. Google does not allow saving this content, so every answer is fetched fresh.
import { sameSite, tooMany } from './_guard.mjs';

const FIELDS = {
  hours: 'nationalPhoneNumber,businessStatus,currentOpeningHours',
  reviews: 'nationalPhoneNumber,rating,userRatingCount,reviews,googleMapsUri',
};
const PHONE = '9163689152';
const ask = (path, key, fields, init) => fetch(`https://places.googleapis.com/v1/${path}`, {
  ...init, headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': fields }, signal: AbortSignal.timeout(6000),
});
// Place IDs are the one thing Google allows keeping
let found;
async function findShop(key) {
  if (found) return found;
  const r = await ask('places:searchText', key, 'places.id', { method: 'POST', body: JSON.stringify({ textQuery: 'Smog Zone, 10083 Folsom Blvd Suite D, Rancho Cordova, CA 95670', pageSize: 1 }) });
  if (!r.ok) throw Object.assign(new Error(`search ${r.status} ${(await r.text()).slice(0, 300)}`), { code: `search-${r.status}` });
  const id = (await r.json()).places?.[0]?.id;
  if (!id) throw Object.assign(new Error('shop not found'), { code: 'not-found' });
  return found = id;
}
const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function GET(request) {
  const part = new URL(request.url, 'http://localhost').searchParams.get('part');
  if (!Object.hasOwn(FIELDS, part ?? '')) return reply({ error: 'unknown part' }, 400);
  if (!sameSite(request)) return reply({ error: 'not allowed' }, 403);
  if (tooMany(request, 'google', 60)) return reply({ error: 'too many requests' }, 429);
  const key = process.env.GOOGLE_PLACES_API_KEY?.trim(), set = process.env.GOOGLE_PLACE_ID?.trim();
  if (!key) return reply({ error: 'not set up', code: 'GOOGLE_PLACES_API_KEY' in process.env ? 'key-blank' : 'key-missing' }, 503);
  try {
    const place = set || await findShop(key);
    const r = await ask(`places/${encodeURIComponent(place)}?languageCode=en`, key, FIELDS[part]);
    if (!r.ok) {
      console.error('Google Places', r.status, (await r.text()).slice(0, 300));
      return reply({ error: 'unavailable', code: `details-${r.status}` }, 503);
    }
    const p = await r.json();
    if (!set && (p.nationalPhoneNumber ?? '').replace(/\D/g, '') !== PHONE) {
      console.error('Google Places: the business found has another phone number');
      return reply({ error: 'unavailable', code: 'other-phone' }, 503);
    }
    if (part === 'hours') {
      const h = p.currentOpeningHours ?? {};
      return reply({ status: p.businessStatus, openNow: h.openNow, nextOpen: h.nextOpenTime, nextClose: h.nextCloseTime, week: h.weekdayDescriptions ?? [] });
    }
    return reply({
      rating: p.rating, count: p.userRatingCount, url: p.googleMapsUri,
      reviews: (p.reviews ?? []).map(v => ({
        name: v.authorAttribution?.displayName, profile: v.authorAttribution?.uri, photo: v.authorAttribution?.photoUri,
        rating: v.rating, when: v.relativePublishTimeDescription, text: v.text?.text ?? '', url: v.googleMapsUri,
      })),
    });
  } catch (e) {
    console.error('Google Places', e);
    return reply({ error: 'unavailable', code: e.code && typeof e.code === 'string' ? e.code : 'network' }, 503);
  }
}
