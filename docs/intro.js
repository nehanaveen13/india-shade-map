/* The front door of the shade map: guess your ward's shade, see the answer, share it, then a five-step story.
   By Neha Naveen. Runs once site.js has loaded the map and the ward scores. */
(function () {          // first visit: put the question up straight away, while the map and ward scores load behind it
  let seen = false; try { seen = !!JSON.parse(localStorage.getItem('shade.seen')); } catch (e) { /* private mode */ }
  if (seen || /[#&](w|s)=/.test(location.hash)) return;
  const intro = document.getElementById('intro');
  intro.querySelector('.sheet').innerHTML = '<h2>How much of your street is in shade at noon?</h2><p class="lede">Getting Bengaluru\'s wards ready.</p>';
  intro.hidden = false; document.body.classList.add('door');
})();
document.addEventListener('shade:ready', () => {
  const S = window.shade, { map, state, wards, ranked, city, wardColour, nth, esc, toast } = S;
  if (!ranked.length) { document.getElementById('intro').hidden = true; document.body.classList.remove('door'); return; }
  const $ = id => document.getElementById(id);
  const intro = $('intro'), sheet = intro.querySelector('.sheet'), story = $('story');
  const store = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } } };
  const SITE = 'https://nehanaveen13.github.io/india-shade-map/';
  const SUN = '#FFD23F', BUTTER = '#FFEFAE', SHADE = '#123F52', INK = '#1B2B33', CREAM = '#FFF7E0', CORAL = '#FF5A36', MINT = '#2EC4B6';
  const top = ranked[0], bottom = ranked[ranked.length - 1];
  // The story's shady example: of the four shadiest wards, the one most densely packed with streets, so there is a full grid to look at.
  const lush = ranked.slice(0, 4).sort((a, b) => b.km / Math.max(b.area, 0.1) - a.km / Math.max(a.area, 0.1))[0];
  const cityNoon = city.mean.filter((_, i) => i % 3 === 1).reduce((a, b) => a + b, 0) / 12;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pct = v => Math.round(v), N = ranked.length, place = w => S.place(w, N);
  let mine = S.wardByNo(store.get('shade.ward')) || null, via = '', guess = 30;

  /* How far is each ward from the middle of the city? Used for "the centre is green, the edge is bare". */
  const km = (a, b) => Math.hypot((a[1] - b[1]) * 111.32, (a[0] - b[0]) * 111.32 * Math.cos(a[1] * Math.PI / 180));
  ranked.forEach(w => { w.at = S.centre(w.geometry); w.out = km(w.at, S.CITY.centre); });
  const mean = list => list.reduce((s, w) => s + w.noon * w.km, 0) / Math.max(1, list.reduce((s, w) => s + w.km, 0));
  const inner = ranked.filter(w => w.out < 5), outer = ranked.filter(w => w.out > 10);

  /* A small map of every ward, drawn on a canvas, with one ward outlined. Used on the reveal and on the share card. */
  const rings = g => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
  const B = S.CITY.bounds, squash = Math.cos(12.97 * Math.PI / 180);
  function drawWards(ctx, x, y, w, h, pick) {
    const scale = Math.min(w / ((B[1][0] - B[0][0]) * squash), h / (B[1][1] - B[0][1]));
    const ox = x + (w - (B[1][0] - B[0][0]) * squash * scale) / 2, oy = y + (h - (B[1][1] - B[0][1]) * scale) / 2;
    const px = c => [ox + (c[0] - B[0][0]) * squash * scale, oy + (B[1][1] - c[1]) * scale];
    const trace = geom => { ctx.beginPath(); for (const poly of rings(geom)) for (const ring of poly) { ring.forEach((c, i) => { const p = px(c); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.closePath(); } };
    ctx.lineJoin = 'round';
    for (const wd of wards) { trace(wd.geometry); ctx.fillStyle = wardColour(wd.noon); ctx.fill('evenodd'); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = Math.max(0.6, w / 520); ctx.stroke(); }
    if (pick) {
      trace(pick.geometry); ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(5, w / 70); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2.5, w / 150); ctx.stroke();
    }
  }

  /* The share card: a picture of one ward's result, or of the whole city when no ward is given. */
  const TYPE = '"Bricolage Grotesque", "Segoe UI", system-ui, sans-serif';
  async function card(w) {
    try { await Promise.all([document.fonts.load(`800 90px ${TYPE}`), document.fonts.load(`500 40px ${TYPE}`)]); } catch (e) { /* draw with the fallback font */ }
    const wide = !w, W = wide ? 1200 : 1080, H = wide ? 630 : 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'), text = (t, tx, ty, font, fill = INK, align = 'left') => { x.font = font; x.fillStyle = fill; x.textAlign = align; x.fillText(t, tx, ty); };
    const fit = (t, max, size, weight = 800) => { do { x.font = `${weight} ${size}px ${TYPE}`; size -= 4; } while (x.measureText(t).width > max && size > 30); return x.font; };
    x.fillStyle = BUTTER; x.fillRect(0, 0, W, H);
    if (wide) {                                        // the picture shown when the site's link is pasted somewhere
      x.fillStyle = SHADE; x.beginPath(); x.moveTo(0, 470); x.lineTo(560, 420); x.lineTo(560, H); x.lineTo(0, H); x.fill();
      text('How shady is', 60, 130, `800 78px ${TYPE}`); text('your street?', 60, 212, `800 78px ${TYPE}`);
      text('Tree shade on every street and in', 60, 288, `500 31px ${TYPE}`); text('every ward of Bengaluru.', 60, 328, `500 31px ${TYPE}`);
      text(`${pct(top.noon)}% vs ${pct(bottom.noon)}%`, 60, 536, `800 66px ${TYPE}`, SUN);
      text('The shadiest ward and the barest, at noon.', 60, 584, `500 25px ${TYPE}`, CREAM);
      x.fillStyle = '#F7F2E7'; x.fillRect(560, 0, 640, H); drawWards(x, 590, 30, 580, 570, null);
      return c;
    }
    x.fillStyle = SHADE; x.beginPath(); x.moveTo(0, 1168); x.lineTo(W, 1128); x.lineTo(W, H); x.lineTo(0, H); x.fill();
    text('How shady is my ward?', 64, 112, `800 46px ${TYPE}`);
    text(w.name, 64, 232, fit(w.name, W - 128, 108));
    const v = pct(w.noon), label = `${v}%`; x.font = `800 168px ${TYPE}`;
    const bw = x.measureText(label).width + 72; x.fillStyle = wardColour(w.noon); x.beginPath(); x.roundRect(64, 286, bw, 208, 28); x.fill();
    text(label, 64 + 36, 448, `800 168px ${TYPE}`, S.onDark(S.WARD_STOPS, w.noon));
    text('of its street edges are', 64 + bw + 34, 366, `600 40px ${TYPE}`); text('in tree shade at noon', 64 + bw + 34, 418, `600 40px ${TYPE}`);
    x.fillStyle = SUN; x.beginPath(); x.roundRect(64, 536, W - 128, 92, 18); x.fill();
    text(`${place(w)} of ${N} wards in Bengaluru`, 96, 596, fit(`${place(w)} of ${N} wards in Bengaluru`, W - 192, 44));
    drawWards(x, 64, 664, 560, 470, w);
    [[`${pct(cityNoon)}%`, 'Bengaluru average'], [`${pct(top.noon)}%`, `Shadiest: ${top.name}`], [`${pct(bottom.noon)}%`, `Barest: ${bottom.name}`]].forEach(([n, l], i) => {
      text(n, 680, 760 + i * 132, `800 64px ${TYPE}`); text(l, 680, 800 + i * 132, fit(l, 340, 30, 600));
    });
    text('How shady is yours?', 64, 1248, `800 50px ${TYPE}`, SUN);
    text('nehanaveen13.github.io/india-shade-map', 64, 1300, `600 32px ${TYPE}`, CREAM);
    return c;
  }
  async function shareCard(w) {
    const c = await card(w), link = `${SITE}#w=${w.no}`, words = `${w.name}: ${pct(w.noon)}% tree shade at noon. ${place(w)} of ${N} wards in Bengaluru. How shady is yours?`;
    c.toBlob(async blob => {
      const file = new File([blob], `shade-${w.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], text: `${words} ${link}` }); return; } catch (e) { if (e.name === 'AbortError') return; }
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      if (navigator.clipboard) navigator.clipboard.writeText(`${words} ${link}`).catch(() => {});
      toast('Card saved to your downloads. The link is copied too.');
    }, 'image/png');
  }

  /* Screen 1: where do you live? Areas people know by name are matched to the ward they sit in. */
  const QUICK = ['Indiranagar', 'Koramangala', 'Jayanagar', 'Malleshwaram', 'Whitefield', 'HSR Layout', 'Yelahanka', 'JP Nagar', 'Rajajinagar', 'Hebbal'];
  const findArea = name => S.places().find(p => p[3] === 'area' && p[0].toLowerCase() === name.toLowerCase());
  function matches(textRaw) {
    const t = textRaw.trim().toLowerCase(); if (t.length < 2) return [];
    const out = [], seen = new Set();
    const add = (label, w, note) => { if (w && w.rank && !seen.has(label) && out.length < 7) { seen.add(label); out.push({ label, w, note }); } };
    for (const pass of [0, 1]) {                               // names that start with the text first, then names that contain it
      for (const w of ranked) { const i = w.name.toLowerCase().indexOf(t); if (pass ? i > 0 : i === 0) add(w.name, w, 'ward'); }
      for (const p of S.places()) { if (p[3] !== 'area') continue; const i = p[0].toLowerCase().indexOf(t); if (pass ? i > 0 : i === 0) { const w = S.wardAt([p[1], p[2]]); add(p[0], w, w ? `in ${w.name} ward` : ''); } }
    }
    return out;
  }
  let found = [];
  function pickScreen(note) {
    const quick = QUICK.map(n => [n, findArea(n)]).filter(q => q[1] && S.wardAt([q[1][1], q[1][2]]));
    sheet.innerHTML = `<button class="x" data-do="map" aria-label="Skip to the map">&times;</button>` +
      `<h2>How much of your street is in shade at noon?</h2>` +
      `<p class="lede">Pick where you live in Bengaluru, then take a guess before you see the answer.</p>` +
      `<div class="pick"><input id="iq" type="search" autocomplete="off" placeholder="Your area or ward, like Indiranagar" aria-label="Your area or ward"><ul id="ihits" hidden></ul></div>` +
      (note ? `<p class="warn">${esc(note)}</p>` : '') +
      `<div class="quick">${quick.map(q => `<button data-area="${esc(q[0])}">${esc(q[0])}</button>`).join('')}</div>` +
      `<div class="row"><button class="ghost" data-do="locate">Use my location</button><button class="plain" data-do="map">Skip to the map</button></div>`;
    const q = $('iq');
    q.oninput = () => {
      found = matches(q.value);
      $('ihits').innerHTML = found.length ? found.map((f, i) => `<li data-i="${i}" tabindex="0" role="option">${esc(f.label)}<small>${esc(f.note)}</small></li>`).join('')
        : q.value.trim().length >= 2 ? '<li class="none">No area or ward by that name. Try a nearby one.</li>' : '';
      $('ihits').hidden = !$('ihits').innerHTML;
    };
    q.onkeydown = e => { if (e.key === 'Enter' && found[0]) choose(found[0]); };
    if (innerWidth > 820) q.focus();
    if (!S.places().length && !note) setTimeout(() => { if (!intro.hidden && $('iq') && !$('iq').value) pickScreen(); }, 700);   // the list of areas is still loading
  }
  function choose(f) { mine = f.w; via = f.note === 'ward' || f.label === f.w.name ? '' : f.label; guessScreen(); }

  /* Screen 2: the guess. Trees appear along the street as the slider goes up. */
  const tree = (i, on) => `<g transform="translate(${26 + i * 33} 8)" style="opacity:${on ? 1 : 0.13};transition:opacity .2s">` +
    `<rect x="-3" y="46" width="6" height="22" fill="#7A4B2E"/><circle cx="-8" cy="44" r="10" fill="${MINT}"/><circle cx="8" cy="44" r="10" fill="${MINT}"/><circle cy="35" r="14" fill="#25A99D"/></g>`;
  const street = g => `<svg viewBox="0 0 380 112" aria-hidden="true"><rect width="380" height="76" fill="#BDE8FF"/><circle cx="354" cy="22" r="13" fill="${SUN}"/>` +
    `<rect y="76" width="380" height="36" fill="${CREAM}"/><rect y="76" width="${3.8 * g}" height="36" fill="${SHADE}" style="transition:width .2s"/>` +
    `<path d="M0 94h380" stroke="#fff" stroke-width="2.5" stroke-dasharray="14 12" opacity=".55"/>` +
    Array.from({ length: 10 }, (_, i) => tree(i, g >= i * 10 + 5)).join('') + '</svg>';
  function guessScreen() {
    sheet.innerHTML = `<button class="x" data-do="map" aria-label="Skip to the map">&times;</button><button class="back" data-do="pick">&larr; Change place</button>` +
      `<h2>Take a guess</h2><p class="lede">At noon, how much of the street edge in <b>${esc(mine.name)}</b> ward is under a tree's shade?` +
      (via ? ` (${esc(via)} is counted under ${esc(mine.name)} ward here.)` : '') + `</p>` +
      `<div id="street">${street(guess)}</div><output id="gval" for="g">${guess}%</output>` +
      `<input id="g" type="range" min="0" max="100" step="1" value="${guess}" aria-label="Your guess, in percent">` +
      `<div class="ends"><span>No shade at all</span><span>Shaded all the way</span></div>` +
      `<div class="row"><button class="primary" data-do="reveal">Show me the answer</button></div>`;
    $('g').style.setProperty('--fill', guess + '%');
    $('g').oninput = e => { guess = +e.target.value; e.target.style.setProperty('--fill', guess + '%'); $('gval').textContent = guess + '%'; $('street').innerHTML = street(guess); };
    if (innerWidth > 820) $('g').focus();
  }

  /* Screen 3: the answer, where the ward ranks, and what to do next. */
  function strip() {                                         // every ward as a tick, barest on the left, shadiest on the right
    const max = top.noon, pos = v => 2 + v / max * 96;
    return `<div class="strip" role="img" aria-label="${esc(mine.name)} compared with every other ward">` +
      ranked.map(w => `<i style="left:${pos(w.noon).toFixed(2)}%;background:${wardColour(w.noon)}"></i>`).join('') +
      `<b class="avg ${mine.noon >= cityNoon ? 'l' : 'r'}" style="left:${pos(cityNoon).toFixed(2)}%"><span>city average</span></b>` +
      `<b class="me ${pos(mine.noon) > 72 ? 'end' : pos(mine.noon) < 28 ? 'start' : ''}" style="left:${pos(mine.noon).toFixed(2)}%"><span>${esc(mine.name)}</span></b></div>` +
      `<div class="ends"><span>Barest: ${esc(bottom.name)}, ${pct(bottom.noon)}%</span><span>Shadiest: ${esc(top.name)}, ${pct(top.noon)}%</span></div>`;
  }
  function revealScreen() {
    const v = pct(mine.noon), off = guess - v;
    const verdict = Math.abs(off) <= 3 ? `You guessed ${guess}%. Spot on.` : off > 0 ? `You guessed ${guess}%. It's ${off >= 20 ? 'far ' : ''}barer than you thought.` : `You guessed ${guess}%. It's shadier than you thought.`;
    store.set('shade.ward', mine.no); store.set('shade.seen', true);
    sheet.innerHTML = `<button class="x" data-do="map" aria-label="Go to the map">&times;</button>` +
      `<p class="place">${esc(mine.name)} ward at noon</p>` +
      `<div class="answer"><b id="num" style="background:${wardColour(mine.noon)};color:${S.onDark(S.WARD_STOPS, mine.noon)}">0%</b><span>of its street edges are in tree shade</span></div>` +
      `<p class="verdict">${verdict}</p>` +
      `<p class="rankline"><b>${place(mine)}</b> of ${N} wards. The city average is ${pct(cityNoon)}%.</p>` +
      strip() + `<canvas id="mini" width="920" height="300" aria-hidden="true"></canvas>` +
      `<div class="row three"><button class="primary" data-do="story">See why, in five steps</button><button class="ghost" data-do="share">Share this card</button><button class="plain" data-do="map">Go to the map</button></div>`;
    drawWards($('mini').getContext('2d'), 0, 6, 920, 288, mine);
    const num = $('num'), t0 = performance.now(), tick = now => { const k = still ? 1 : Math.min(1, (now - t0) / 900); num.textContent = Math.round(v * (1 - Math.pow(1 - k, 3))) + '%'; if (k < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }

  function openIntro(screen) { endStory(true); intro.hidden = false; document.body.classList.add('door'); screen === 'guess' && mine ? guessScreen() : pickScreen(); }
  function toMap() {
    intro.hidden = true; document.body.classList.remove('door'); store.set('shade.seen', true);
    if (mine && !state.ward && !state.pick) S.selectWard(mine, 'ward');
  }
  sheet.addEventListener('click', e => {
    const li = e.target.closest('#ihits li[data-i]'); if (li) return choose(found[+li.dataset.i]);
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.area) { const p = findArea(b.dataset.area), w = S.wardAt([p[1], p[2]]); return choose({ label: p[0], w, note: `in ${w.name} ward` }); }
    const act = b.dataset.do;
    if (act === 'map') return toMap();
    if (act === 'pick') return pickScreen();
    if (act === 'reveal') return revealScreen();
    if (act === 'share') return shareCard(mine);
    if (act === 'story') { intro.hidden = true; document.body.classList.remove('door'); return startStory(); }
    if (act === 'locate') {
      if (!navigator.geolocation) return pickScreen('This browser can\'t share your location. Type your area instead.');
      b.textContent = 'Finding you';
      navigator.geolocation.getCurrentPosition(pos => {
        const w = S.wardAt([pos.coords.longitude, pos.coords.latitude]);
        if (!w || !w.rank) return pickScreen('You seem to be outside Bengaluru. Pick any area to try it.');
        mine = w; via = ''; guessScreen();
      }, () => pickScreen('Couldn\'t get your location. Type your area instead.'), { timeout: 10000 });
    }
  });
  sheet.addEventListener('keydown', e => { if (e.key === 'Enter') { const li = e.target.closest('#ihits li[data-i]'); if (li) choose(found[+li.dataset.i]); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !intro.hidden) toMap(); });

  /* The story: five steps, each one moves the map. */
  const circle = (r) => ({ type: 'Feature', properties: { label: `${r} km from the centre` }, geometry: { type: 'LineString',
    coordinates: Array.from({ length: 73 }, (_, i) => { const a = i * 5 * Math.PI / 180; return [S.CITY.centre[0] + r / (111.32 * squash) * Math.sin(a), S.CITY.centre[1] + r / 111.32 * Math.cos(a)]; }) } });
  const ringData = { type: 'FeatureCollection', features: [circle(5), circle(10)] };
  map.addSource('rings', { type: 'geojson', data: ringData });
  map.addSource('ring-labels', { type: 'geojson', data: ringData });        // its own source, so the circles still draw if the label font fails to load
  map.addLayer({ id: 'rings', type: 'line', source: 'rings', layout: { visibility: 'none' }, paint: { 'line-color': INK, 'line-width': 2.5, 'line-dasharray': [2, 2] } });
  map.addLayer({ id: 'ring-names', type: 'symbol', source: 'ring-labels', layout: { visibility: 'none', 'symbol-placement': 'line', 'text-field': ['get', 'label'], 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'symbol-spacing': 420 },
    paint: { 'text-color': INK, 'text-halo-color': '#fff', 'text-halo-width': 2 } });
  const showRings = on => ['rings', 'ring-names'].forEach(l => map.setLayoutProperty(l, 'visibility', on ? 'visible' : 'none'));
  const wholeCity = () => map.fitBounds(S.CITY.bounds, { padding: pad(), duration: 1400 });
  const pad = () => innerWidth > 820 ? { top: 40, bottom: 40, left: 440, right: 40 } : { top: 20, bottom: Math.round(innerHeight * 0.48), left: 16, right: 16 };
  const toWard = (w, streets) => {
    const box = S.bbox(w.geometry), cam = map.cameraForBounds(box, { padding: pad() });
    const p = pad();            // keep the ward clear of the story card by shifting where the centre lands
    map.flyTo({ center: box.getCenter(), zoom: streets ? Math.max(cam.zoom, S.STREET_ZOOM + 0.6) : Math.min(cam.zoom, S.STREET_ZOOM - 0.7),
      offset: [(p.left - p.right) / 2, (p.top - p.bottom) / 2], duration: 2200 });
  };
  const steps = () => [
    { head: `${pct(city.no_shade[state.month * 3 + 1])}% of Bengaluru's streets have almost no shade at noon`,
      body: `This is every ward in the city, coloured by how much of its street edge is under a tree at midday. The average is ${pct(cityNoon)}%. Teal is shady. Orange is bare.`,
      go: () => { S.selectWard(null); wholeCity(); } },
    { head: `Start in ${lush.name}: ${pct(lush.noon)}%`,
      body: `${lush === top ? 'The shadiest ward in the city.' : `One of the shadiest wards in the city, ${nth(lush.rank)} of ${N}.`} ${lush.shadiest ? `On ${lush.shadiest[0]}, ${lush.shadiest[1]}% of the street is shaded. ` : ''}Teal streets are the ones you can walk at noon, and there are a lot of them here.`,
      go: () => { S.selectWard(lush, false); toWard(lush, true); } },
    { head: `${Math.round(km(lush.at, bottom.at))} km away, ${bottom.name}: ${pct(bottom.noon) || 'under 2'}%`,
      body: `The barest ward. The streets are all here. The trees are not. ${bottom.bare}% of its street length has almost no shade at noon.`,
      go: () => { S.selectWard(bottom, false); toWard(bottom, true); } },
    { head: `It follows a pattern: ${pct(mean(inner))}% in the centre, ${pct(mean(outer))}% at the edge`,
      body: `Wards within 5 km of the middle of the city average ${pct(mean(inner))}% shade. Wards more than 10 km out average ${pct(mean(outer))}%. How shady your walk is depends mostly on where the city put you.`,
      go: () => { S.selectWard(null); wholeCity(); }, rings: true },
    mine ? { head: `${mine.name}: ${pct(mine.noon)}%, ${place(mine).toLowerCase()} of ${N}`,
      body: `Your ward${mine.shadiest ? `. Its shadiest street is ${mine.shadiest[0]} (${mine.shadiest[1]}%)` : ''}${mine.barest && mine.shadiest && mine.barest[0] !== mine.shadiest[0] ? `, and its barest is ${mine.barest[0]} (${mine.barest[1]}%)` : ''}. Now zoom in and find your own street.`,
      go: () => { S.selectWard(mine, false); toWard(mine, false); } }
    : { head: 'Now find yours', body: 'Every ward and every street has a score, for each month and for 9 am, noon and 4 pm. Search for where you live, or tap anywhere on the map.',
      go: () => { S.selectWard(null); wholeCity(); } }
  ];
  let at = -1, list = [];
  function showStep(i) {
    at = i; const s = list[i];
    story.innerHTML = `<p class="count">${i + 1} of ${list.length}</p><h2>${esc(s.head)}</h2><p>${esc(s.body)}</p>` +
      `<div class="nav">${i ? '<button class="ghost" data-step="-1">Back</button>' : ''}` +
      `<button class="primary" data-step="1">${i === list.length - 1 ? 'Explore the map' : 'Next'}</button>` +
      (i < list.length - 1 ? '<button class="plain" data-step="end">Skip</button>' : '') + `</div>`;
    showRings(!!s.rings); s.go();
  }
  function startStory() {
    store.set('shade.seen', true); S.pickHour(1);
    document.body.classList.add('story'); map.resize(); list = steps(); story.hidden = false; showStep(0);
  }
  function endStory(quiet) {
    if (at < 0) return;
    at = -1; story.hidden = true; showRings(false); document.body.classList.remove('story'); map.resize();
    if (!quiet) { if (mine) S.selectWard(mine, 'ward'); else { S.selectWard(null); map.fitBounds(S.CITY.bounds, { padding: 20, duration: 900 }); } }
  }
  story.addEventListener('click', e => {
    const b = e.target.closest('[data-step]'); if (!b) return;
    if (b.dataset.step === 'end' || (at === list.length - 1 && b.dataset.step === '1')) return endStory();
    showStep(at + +b.dataset.step);
  });
  document.addEventListener('keydown', e => {
    if (at < 0 || !intro.hidden) return;
    if (e.key === 'ArrowRight') at === list.length - 1 ? endStory() : showStep(at + 1);
    if (e.key === 'ArrowLeft' && at > 0) showStep(at - 1);
    if (e.key === 'Escape') endStory();
  });

  document.addEventListener('shade:open', e => e.detail === 'story' ? startStory() : openIntro(e.detail));
  window.shadeIntro = { card, openIntro, startStory };

  // First visit, and not arriving on a link to a particular ward or street: open the front door.
  const linked = /[#&](w|s)=/.test(location.hash);
  if (!linked && !store.get('shade.seen')) openIntro('pick');
});
