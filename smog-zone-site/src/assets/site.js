(function () {
  // Mobile menu
  var nav = document.getElementById('nav'), btn = document.querySelector('.menu-btn');
  if (nav && btn) {
    btn.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', open);
    });
  }

  // Pre-smog checklist
  var boxes = document.querySelectorAll('#cl input'), c = document.getElementById('clc'), b = document.getElementById('clb');
  if (boxes.length && c && b) {
    var upd = function () {
      var n = 0;
      boxes.forEach(function (x) { if (x.checked) n++; });
      c.textContent = n === boxes.length ? 'All set, come on in!' : n + ' of ' + boxes.length + ' ready';
      b.style.width = (n / boxes.length * 100) + '%';
    };
    boxes.forEach(function (x) { x.addEventListener('change', upd); });
  }

  // Print coupon
  document.querySelectorAll('[data-print]').forEach(function (el) {
    el.addEventListener('click', function (e) { e.preventDefault(); window.print(); });
  });

  // "Do I need a smog check?" tool
  var form = document.getElementById('checker');
  if (!form) return;
  var out = document.getElementById('checker-result');
  var thisYear = new Date().getFullYear();
  var yearInput = form.querySelector('#ck-year');
  yearInput.max = thisYear + 1;

  // Builds the answer with DOM nodes only (no innerHTML), so no text can ever run as code.
  // A line is a string, or a list of strings and {text, href} links to pages on this site.
  function para(line) {
    var p = document.createElement('p');
    [].concat(line).forEach(function (part) {
      if (typeof part === 'string') { p.appendChild(document.createTextNode(part)); return; }
      var a = document.createElement('a');
      a.href = part.href; a.textContent = part.text;
      p.appendChild(a);
    });
    return p;
  }
  function say(kind, verdict, lines) {
    out.className = 'result ' + kind;
    var v = document.createElement('b');
    v.className = 'verdict'; v.textContent = verdict;
    out.replaceChildren(v);
    lines.forEach(function (l) { out.appendChild(para(l)); });
  }

  function check() {
    var type = form.querySelector('#ck-type').value;
    var reason = form.querySelector('#ck-reason').value;
    var year = parseInt(yearInput.value, 10);
    var heavy = form.querySelector('#ck-heavy').checked;
    var family = form.querySelector('#ck-family').checked;
    var age = thisYear - year; // model years old, roughly
    var come = ['Smog Zone can test it: walk in Mon–Sat, 8 AM – 5 PM. ', { text: 'Bring the $39.75 coupon.', href: '/smog-check-coupons/' }];

    if (!year || year < 1900 || year > thisYear + 1) {
      out.className = 'result';
      out.replaceChildren(para('Enter your vehicle’s model year to see the answer.'));
      return;
    }
    if (type === 'electric') return say('no', 'No smog check needed', ['Fully electric vehicles are exempt from California smog checks.']);
    if (type === 'motorcycle') return say('no', 'No smog check needed', ['Motorcycles are exempt from California smog checks.']);
    if (type === 'gas' && year <= 1975) return say('no', 'No smog check needed', ['Gasoline vehicles from model year 1975 and older are exempt.']);
    if (type === 'diesel' && (year < 1998 || heavy)) return say('no', 'Not at a smog station', [['Diesel vehicles made before 1998, or rated over 14,000 lbs GVWR, don’t get a regular smog check. Heavy diesel trucks fall under CARB’s ', { text: 'Clean Truck Check', href: '/clean-truck-check/' }, ' program instead.']]);
    if (type === 'natgas' && heavy) return say('no', 'No smog check needed', ['Natural gas vehicles rated over 14,000 lbs GVWR are exempt.']);

    if (reason === 'renewal') {
      if (type !== 'diesel' && age <= 7) return say('no', 'Probably not this year', ['Gas and hybrid vehicles that are eight or fewer model years old pay a yearly smog abatement fee instead of getting a smog check.', 'Your DMV renewal notice is the final word.']);
      return say('yes', 'Yes, most likely', ['Vehicles your age need a smog check every other renewal. Your DMV renewal notice will say if this is a smog year, and whether it must be done at a STAR station.', 'Smog Zone is a STAR Certified station, so we can handle either one.', come]);
    }
    if (reason === 'selling') {
      if (family) return say('no', 'Probably not', ['Transfers between a spouse, domestic partner, sibling, child, parent, grandparent or grandchild usually don’t need a new smog certificate.', 'Check with the DMV to confirm for your situation.']);
      if (type !== 'diesel' && age <= 3) return say('no', 'Probably not', ['Gas and hybrid vehicles that are four or fewer model years old don’t need a smog certificate to change owners. The buyer pays a smog transfer fee instead.']);
      return say('yes', 'Yes, the seller needs one', ['In California the seller must give the buyer a valid smog certificate. Certificates are good for 90 days.', come]);
    }
    if (reason === 'newres') {
      return say('yes', 'Yes', ['Vehicles being registered in California for the first time, including ones coming from out of state, need a smog check, no matter how new they are.', come]);
    }
  }
  form.addEventListener('input', check);
  form.addEventListener('change', check);
  form.addEventListener('submit', function (e) { e.preventDefault(); check(); });
  check();
})();
