// Live details from the shop's Google Business Profile, through Google's Places API.
//   /api/google?part=hours    open or closed now, and this week's hours (holidays included)
//   /api/google?part=reviews  rating, number of reviews, and the reviews Google picks (5 at most)
// Runs on the server so the key stays private. Set GOOGLE_PLACES_API_KEY and GOOGLE_PLACE_ID in the
// Vercel project. Google does not allow saving this content, so every answer is fetched fresh.
import { sameSite, tooMany } from './_guard.mjs';

const FIELDS = {
  hours: 'businessStatus,currentOpeningHours',
  reviews: 'rating,userRatingCount,reviews,googleMapsUri',
};
const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function GET(request) {
  const part = new URL(request.url, 'http://localhost').searchParams.get('part');
  if (!Object.hasOwn(FIELDS, part ?? '')) return reply({ error: 'unknown part' }, 400);
  if (!sameSite(request)) return reply({ error: 'not allowed' }, 403);
  if (tooMany(request, 'google', 60)) return reply({ error: 'too many requests' }, 429);
  const { GOOGLE_PLACES_API_KEY: key, GOOGLE_PLACE_ID: place } = process.env;
  if (!key || !place) return reply({ error: 'not set up' }, 503);
  try {
    const r = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(place)}?languageCode=en`, {
      headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': FIELDS[part] },
      signal: AbortSignal.timeout(6000),
    });
    if (!r.ok) {
      console.error('Google Places', r.status, (await r.text()).slice(0, 300));
      return reply({ error: 'unavailable' }, 503);
    }
    const p = await r.json();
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
    return reply({ error: 'unavailable' }, 503);
  }
}
