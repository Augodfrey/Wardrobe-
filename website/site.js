document.getElementById('print').addEventListener('click', () => window.print());

// Open/closed badge, always in the shop's own time zone. Mon–Sat, 8 AM–5 PM.
(() => {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short', hour: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
  const get = type => parts.find(p => p.type === type).value;
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  const hour = Number(get('hour'));
  const open = day > 0 && hour >= 8 && hour < 17;
  const next = day > 0 && hour < 8 ? 'today' : day === 6 ? 'Monday' : 'tomorrow';
  const badge = document.querySelector('.status');
  badge.querySelector('span').textContent = open ? 'Open now until 5 PM' : `Closed now. Opens ${next} at 8 AM`;
  badge.classList.toggle('open', open);
  badge.hidden = false;
  document.querySelector(`[data-day="${day}"]`).classList.add('today');
})();

// Open/closed and hours from the Google Business Profile, holidays included. Until Google
// answers, or if it can't, the badge above uses the usual hours.
(() => {
  const badge = document.querySelector('.status');
  const shop = { timeZone: 'America/Los_Angeles' };
  const clock = d => d.toLocaleTimeString('en-US', { ...shop, hour: 'numeric', minute: '2-digit' }).replace(':00', '');
  const dayOf = d => d.toLocaleDateString('en-CA', shop);
  const load = async () => {
    try {
      const r = await fetch('/api/google?part=hours');
      if (!r.ok) return;
      const g = await r.json();
      const shut = g.status === 'CLOSED_TEMPORARILY' || g.status === 'CLOSED_PERMANENTLY';
      if (!shut && typeof g.openNow !== 'boolean') return;
      const open = g.openNow && !shut, change = open ? g.nextClose : g.nextOpen;
      let text = open ? 'Open now' : shut ? 'Temporarily closed' : 'Closed now';
      if (change && !shut) {
        const at = new Date(change), today = dayOf(new Date());
        const when = dayOf(at) === today ? 'today' : dayOf(at) === dayOf(new Date(Date.now() + 864e5)) ? 'tomorrow' : at.toLocaleDateString('en-US', { ...shop, weekday: 'long' });
        text += open ? ` until ${clock(at)}` : `. Opens ${when} at ${clock(at)}`;
        const wait = at - Date.now() + 5000;
        if (wait > 0 && wait < 864e5) setTimeout(load, wait); // check again when that changes
      }
      badge.querySelector('span').textContent = text;
      badge.classList.toggle('open', open);
      const week = Object.fromEntries(g.week.map(line => { const i = line.indexOf(': '); return [line.slice(0, 3), line.slice(i + 2).replaceAll(':00', '')]; }));
      document.querySelectorAll('tr').forEach(row => {
        const hours = week[row.cells[0].textContent.slice(0, 3)];
        if (hours) row.cells[1].textContent = hours;
      });
      document.getElementById('hours-credit').hidden = !g.week.length;
    } catch { /* keep the usual hours */ }
  };
  load();
})();

// Google reviews, fetched only when a visitor scrolls near them
(() => {
  const section = document.getElementById('reviews'), list = section.querySelector('.reviews');
  const el = (tag, name, text) => { const e = document.createElement(tag); if (name) e.className = name; if (text) e.textContent = text; return e; };
  const link = (e, url) => { if (/^https:\/\//.test(url ?? '')) { e.href = url; e.rel = 'noopener'; } return e; };
  const stars = n => { const s = el('span', 'stars', '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n))); s.setAttribute('role', 'img'); s.setAttribute('aria-label', `${n} out of 5 stars`); return s; };
  const load = async () => {
    try {
      const r = await fetch('/api/google?part=reviews');
      if (!r.ok) return;
      const g = await r.json();
      if (!g.rating || !g.reviews.length) return;
      section.querySelector('.score strong').textContent = g.rating.toFixed(1);
      section.querySelector('.score .stars').replaceWith(stars(g.rating));
      section.querySelector('.count-text').textContent = `${g.count} reviews on Google`;
      link(document.getElementById('all-reviews'), g.url);
      list.replaceChildren(...g.reviews.map(v => {
        const item = el('li'), who = el('div', 'who'), name = el('div');
        if (/^https:\/\//.test(v.photo ?? '')) { const img = el('img'); img.src = v.photo; img.alt = ''; img.width = img.height = 44; img.referrerPolicy = 'no-referrer'; who.append(img); }
        name.append(link(el('a', '', v.name || 'Google user'), v.profile), el('small', '', v.when));
        who.append(name);
        item.append(who, stars(v.rating));
        if (v.text) item.append(el('p', '', v.text));
        if (v.url) item.append(link(el('a', 'read', 'Read on Google'), v.url));
        return item;
      }));
      section.hidden = false;
    } catch { /* leave the section hidden */ }
  };
  const near = new IntersectionObserver(seen => { if (seen.some(x => x.isIntersecting)) { near.disconnect(); load(); } }, { rootMargin: '600px' });
  near.observe(document.getElementById('reviews-mark'));
})();

// Emails the coupon to the customer, with a notice to the shop
const couponButtons = [document.getElementById('hero-email'), document.getElementById('get-coupon')];
couponButtons.forEach(b => b.addEventListener('click', () => {
  const form = document.getElementById('coupon-email');
  b.after(form); // the one form opens under whichever button was used
  form.hidden = false;
  couponButtons.forEach(x => { x.hidden = x === b; });
  document.getElementById('coupon-to').focus();
}));
document.getElementById('coupon-email').addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.currentTarget, send = form.querySelector('button'), result = form.querySelector('.result');
  if (send.disabled) return;
  const say = (text, bad) => { result.textContent = text; result.classList.toggle('bad', Boolean(bad)); };
  const email = form.elements.email.value.trim(), body = new FormData(form);
  send.disabled = true;
  send.textContent = 'Sending…';
  try {
    const r = await fetch('/api/coupon', { method: 'POST', body });
    const data = await r.json();
    if (data.ok) {
      say(`Coupon sent to ${email}. If you don’t see it in a few minutes, check your spam folder.`);
      form.elements.email.value = '';
    } else if (r.status === 400 || r.status === 429) say(data.error, true);
    else throw new Error('unavailable');
  } catch { say('We couldn’t email it right now. You can print it or save it to your phone from the Smog Coupon section.', true); }
  send.disabled = false;
  send.textContent = 'Send';
});

// Say the vehicle instead of typing it. The button shows only in browsers that can listen;
// the browser turns the speech into text, and this site never gets the recording.
(() => {
  const Listen = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Listen) return;
  const box = document.querySelector('.say'), button = document.getElementById('say-car'), name = button.querySelector('span'), note = box.querySelector('p');
  const field = id => document.getElementById(id);
  const MAKES = ['Acura', 'Alfa Romeo', 'Aston Martin', 'Audi', 'Bentley', 'BMW', 'Buick', 'Cadillac', 'Chevrolet', 'Chrysler', 'Dodge', 'Ferrari', 'Fiat', 'Ford', 'Genesis', 'GMC', 'Honda', 'Hummer', 'Hyundai', 'Infiniti', 'Isuzu', 'Jaguar', 'Jeep', 'Kia', 'Lamborghini', 'Land Rover', 'Lexus', 'Lincoln', 'Maserati', 'Mazda', 'Mercedes-Benz', 'Mercury', 'Mini', 'Mitsubishi', 'Nissan', 'Oldsmobile', 'Plymouth', 'Pontiac', 'Porsche', 'Ram', 'Saab', 'Saturn', 'Scion', 'Smart', 'Subaru', 'Suzuki', 'Tesla', 'Toyota', 'Volkswagen', 'Volvo'];
  const ALSO = { chevy: 'Chevrolet', vw: 'Volkswagen', 'mercedes benz': 'Mercedes-Benz', mercedes: 'Mercedes-Benz', infinity: 'Infiniti', 'range rover': 'Land Rover', caddy: 'Cadillac' };
  const known = [...MAKES.map(m => [m.toLowerCase(), m]), ...Object.entries(ALSO)].sort((a, b) => b[0].length - a[0].length);
  const parse = said => {
    let text = ` ${said.replace(/[.,!?]/g, ' ').replace(/\b(19|20) (\d\d)\b/, '$1$2')} `, year = '', make = '';
    const y = text.match(/\b(19[5-9]\d|20[0-4]\d)\b/);
    if (y) { year = y[1]; text = text.replace(y[1], ' '); }
    for (const [heard, real] of known) {
      const at = text.toLowerCase().indexOf(` ${heard} `);
      if (at < 0) continue;
      make = real;
      // Words before the make are small talk ("I have a"), unless nothing follows it
      const after = text.slice(at + heard.length + 1).trim();
      text = heard === 'range rover' ? `Range Rover ${after}` : after;
      break;
    }
    const words = text.trim().split(/\s+/).filter(w => w && !/^(a|an|the|it|its|it's|it’s|is|i|have|my|car|truck|vehicle|un|una|es|tengo|mi|carro|del|de|año)$/i.test(w));
    if (!make && words.length) make = words.shift();
    const model = words.join(' ');
    return { year, make, model: model.charAt(0).toUpperCase() + model.slice(1) };
  };
  let ear = null;
  const stop = () => { ear = null; name.textContent = 'Say Your Vehicle'; button.classList.remove('listening'); };
  button.addEventListener('click', () => {
    if (ear) { ear.stop(); return; }
    const mine = ear = new Listen();
    let answered = false;
    mine.lang = /^es/i.test(navigator.language) ? 'es-US' : 'en-US';
    mine.maxAlternatives = 1;
    mine.onresult = e => {
      answered = true;
      const got = parse(e.results[0][0].transcript), missing = Object.keys(got).filter(k => !got[k]);
      for (const k in got) if (got[k]) field(k).value = got[k].slice(0, field(k).maxLength);
      note.textContent = `We heard: ${[got.year, got.make, got.model].filter(Boolean).join(' ') || 'nothing clear'}. ${missing.length ? `Please add the ${missing.join(' and ')}.` : 'Please check it’s right.'}`;
      if (missing.length) field(missing[0]).focus();
    };
    mine.onerror = e => {
      answered = true;
      note.textContent = /not-allowed|service/.test(e.error) ? 'The microphone is turned off for this site. Please type your vehicle below.' : 'We didn’t catch that. Tap to try again, or type it below.';
    };
    mine.onend = () => { if (!answered) note.textContent = 'We didn’t catch that. Tap to try again, or type it below.'; if (ear === mine) stop(); };
    name.textContent = 'Listening… tap to stop';
    button.classList.add('listening');
    note.textContent = 'Say the year, make and model.';
    try { mine.start(); } catch { stop(); note.textContent = 'Please type your vehicle below.'; }
  });
  box.hidden = false;
})();

// Day and time picker, live from the shop app: times already booked, or needed for cars on
// open work orders, are left out. If the app can't be reached or booking is off, it shows the usual
// times (every 30 minutes, 8:00 AM to 4:30 PM, Monday to Saturday) and customers call to confirm.
const SHOP_APP = 'https://smog-shop-manager.vercel.app';
(() => {
  const $ = id => document.getElementById(id);
  const form = document.querySelector('#book form'), send = form.querySelector('[type=submit]'), result = form.querySelector('.result');
  const dateField = $('date'), timeField = $('time');
  const daysBox = document.querySelector('.days'), timesBox = document.querySelector('.times');
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const label = (iso, options) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', ...options });
  const usual = () => {
    const [hr, min] = new Date().toLocaleTimeString('en-US', { timeZone: 'America/Los_Angeles', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).split(':').map(Number);
    const out = new Map();
    for (let d = new Date(today + 'T12:00:00Z'); out.size < 12; d.setUTCDate(d.getUTCDate() + 1)) {
      if (d.getUTCDay() === 0) continue;
      const iso = d.toISOString().slice(0, 10), times = [];
      for (let m = 480; m <= 990; m += 30) if (iso > today || m > hr * 60 + min) times.push({ label: `${(Math.floor(m / 60) + 11) % 12 + 1}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'AM' : 'PM'}` });
      if (times.length) out.set(iso, times);
    }
    return out;
  };
  let live = false; // true while the shop app answers
  let days = usual(); // Map of date -> [{ time, label }]
  const timesFor = iso => (days.get(iso) ?? []).map(t => t.label);

  const button = (box, pressed, lines, onClick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-pressed', pressed);
    lines.forEach(t => { const s = document.createElement('span'); s.textContent = t; b.append(s); });
    b.addEventListener('click', onClick);
    box.append(b);
  };
  // Picking a time goes straight to the booking form
  const toForm = () => {
    form.scrollIntoView({ behavior: 'instant', block: 'start' });
    $('name').focus({ preventScroll: true });
  };
  const draw = () => {
    const iso = dateField.value, open = timesFor(iso), chosen = timeField.value;
    dateField.setCustomValidity(iso && !open.length ? 'No open times that day. Please pick another day.' : '');
    timeField.replaceChildren(new Option('Choose a time', ''), ...open.map(t => new Option(t, t)));
    timeField.value = open.includes(chosen) ? chosen : '';
    const focused = [daysBox, timesBox].map(b => [...b.children].indexOf(document.activeElement));
    daysBox.replaceChildren();
    timesBox.replaceChildren();
    [...days.keys()].slice(0, 12).forEach(d => button(daysBox, d === iso, [d === today ? 'Today' : label(d, { weekday: 'short' }), label(d, { month: 'short', day: 'numeric' })], () => { dateField.value = d; draw(); }));
    open.forEach(t => button(timesBox, t === timeField.value, [t], () => { timeField.value = t; draw(); toForm(); }));
    [daysBox, timesBox].forEach((b, i) => b.children[focused[i]]?.focus({ preventScroll: true }));
    $('go').textContent = iso && timeField.value ? `Book ${label(iso, { weekday: 'short', month: 'short', day: 'numeric' })} at ${timeField.value}` : 'Book a Smog Check';
  };
  const say = (text, bad) => { result.textContent = text; result.classList.toggle('bad', Boolean(bad)); result.hidden = !text; };

  const show = (map, isLive) => {
    if (live !== isLive) say('');
    live = isLive;
    days = map;
    dateField.max = [...days.keys()].at(-1);
    if (!days.has(dateField.value)) dateField.value = [...days.keys()][0];
    document.querySelector('.picker').hidden = false;
    send.disabled = false;
    $('go').href = '#book';
    $('pick-note').textContent = live ? 'These are our open times right now. Tap a time to request it.' : 'Tap a day and a time, then call us to confirm it.';
    $('book-note').textContent = live ? 'We hold your time and contact you to confirm it.' : 'Your time is held once you call us to confirm it.';
    draw();
  };
  // Online booking is on, but every time is taken
  const closed = () => {
    live = false;
    document.querySelector('.picker').hidden = true;
    send.disabled = true;
    $('go').href = 'tel:+19163689152';
    $('go').textContent = 'Call (916) 368-9152';
    $('pick-note').textContent = 'No online times right now. Call us or just drive in.';
    say('No online times right now. Please call (916) 368-9152.', true);
  };
  const refresh = async () => {
    try {
      const r = await fetch(SHOP_APP + '/book/api', { signal: AbortSignal.timeout(20000) });
      const data = await r.json();
      if (!r.ok || !Array.isArray(data.days)) throw new Error('unavailable');
      if (!data.enabled) show(usual(), false); // online booking is off: customers still pick a time, then call
      else if (data.days.length) show(new Map(data.days.map(d => [d.date, d.times])), true);
      else closed();
    } catch { show(usual(), false); }
  };

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const iso = dateField.value, slot = days.get(iso)?.find(t => t.label === timeField.value);
    if (!slot || send.disabled) return;
    if (!live) {
      say(`Not booked yet. To hold ${label(iso, { weekday: 'long', month: 'long', day: 'numeric' })} at ${slot.label}, call us: `, true);
      const call = document.createElement('a');
      call.href = 'tel:+19163689152';
      call.textContent = '(916) 368-9152';
      result.append(call);
      return;
    }
    const body = new FormData();
    for (const n of ['name', 'phone', 'email', 'year', 'make', 'model', 'website']) body.set(n, form.elements[n].value);
    body.set('date', iso);
    body.set('time', slot.time);
    if ($('use_coupon').checked) { body.set('use_coupon', 'on'); body.set('coupon_code', 'ONLINE'); }
    if ($('sms_opt_in').checked) body.set('sms_opt_in', 'on');
    send.disabled = true;
    send.textContent = 'Sending…';
    say('');
    try {
      const r = await fetch('/api/book', { method: 'POST', body });
      const data = await r.json();
      if (data.ok) {
        const when = `${label(iso, { weekday: 'long', month: 'long', day: 'numeric' })} at ${slot.label}`;
        const email = form.elements.email.value;
        form.reset();
        say(`We got your request for ${when}. We are holding that time and will ${email ? 'email or call' : 'call'} you to confirm it.${data.emailed ? ` A copy was sent to ${email}.` : ''}${data.coupon ? ' Your coupon is included.' : ''} To change it, call (916) 368-9152.`);
        dateField.value = iso;
      } else say(data.error || 'Something went wrong. Please call (916) 368-9152.', true);
    } catch { say('We could not send your request. Please call (916) 368-9152 to book.', true); }
    send.textContent = 'Request appointment';
    send.disabled = false;
    await refresh();
  });

  dateField.min = today;
  dateField.required = timeField.required = true;
  dateField.addEventListener('input', draw);
  timeField.addEventListener('change', draw);
  show(days, false);
  refresh();
  setInterval(() => { if (!document.hidden && !send.textContent.startsWith('Sending')) refresh(); }, 60000);
})();
