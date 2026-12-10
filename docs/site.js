/* India shade map: Bengaluru. By Neha Naveen. */
(async function () {
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const SHORT = MONTHS.map(m => m.slice(0, 3));
  const HOURS = ['9 am', 'noon', '4 pm'];
  const HEX = '0123456789abcdef';
  const INK = '#1B2B33', SUN = '#FFD23F', CORAL = '#FF5A36', MINT = '#2EC4B6', DEEP = '#14506E', SHADE = '#123F52', CREAM = '#FFF7E0';
  const COLOURS = [[255, 90, 54], [255, 210, 63], [46, 196, 182], [20, 80, 110]];      // open sun to full shade
  const SKY = ['#FFD9C2', '#BDE8FF', '#FFB8A0'];
  const CITY = { centre: [77.5946, 12.9716], bounds: [[77.44, 12.82], [77.80, 13.16]] };
  const STREET_ZOOM = 12.6;                 // below this the map shows wards, above it every street
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const state = { month: new Date().getMonth(), hour: 1, base: 'map', pick: null, ward: null, tab: 'findings', playing: null, wardOrder: 'top', allWards: false, me: null };
  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.get('m') >= 1 && hash.get('m') <= 12) state.month = hash.get('m') - 1;
  if (hash.get('h') >= 0 && hash.get('h') <= 2 && hash.has('h')) state.hour = +hash.get('h');

  /* The map underneath: OpenStreetMap streets, parks, lakes and names, drawn in this site's own colours. */
  const name = ['coalesce', ['get', 'name_en'], ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']];
  const vec = (id, layer, type, rest) => ({ id, type, source: 'osm', 'source-layer': layer, ...rest });
  const label = (id, layer, filter, minzoom, size, colour, extra = {}) => vec(id, layer, 'symbol', { filter, minzoom,
    layout: { 'text-field': name, 'text-font': [extra.bold ? 'Noto Sans Bold' : 'Noto Sans Regular'], 'text-size': size, 'text-max-width': 7, 'text-padding': 6, ...(extra.layout || {}) },
    paint: { 'text-color': colour, 'text-halo-color': 'rgba(247,242,231,.92)', 'text-halo-width': 1.6 } });
  const is = (...v) => ['match', ['get', 'class'], v, true, false];
  const basemap = [
    { id: 'land', type: 'background', paint: { 'background-color': '#F7F2E7' } },
    vec('green', 'landcover', 'fill', { filter: is('wood', 'grass'), paint: { 'fill-color': '#DDEBC9' } }),
    vec('parks', 'park', 'fill', { paint: { 'fill-color': '#DDEBC9', 'fill-opacity': 0.6 } }),
    vec('water', 'water', 'fill', { paint: { 'fill-color': '#B9DDE8' } }),
    vec('streams', 'waterway', 'line', { minzoom: 12, paint: { 'line-color': '#B9DDE8', 'line-width': 1.4 } }),
    vec('buildings', 'building', 'fill', { minzoom: 14.5, paint: { 'fill-color': '#EBE3D2', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14.5, 0, 16, 1] } }),
    vec('rail', 'transportation', 'line', { minzoom: 11, filter: is('rail', 'transit'), paint: { 'line-color': '#C9BFAA', 'line-width': 1, 'line-dasharray': [4, 3] } }),
    vec('roads', 'transportation', 'line', { minzoom: 7, filter: is('motorway', 'trunk', 'primary', 'secondary'), layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#fff', 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 8, 0.6, 12, 2, 16, 9] } }),
    { id: 'sat', type: 'raster', source: 'sat', layout: { visibility: 'none' } },
    label('lake-names', 'water_name', ['all'], 12.5, 11, '#3E7C92', { layout: { 'text-font': ['Noto Sans Italic'] } }),
    label('road-names', 'transportation_name', ['all'], 14.2, 11, '#55666E', { layout: { 'symbol-placement': 'line', 'text-letter-spacing': 0.02 } }),
    label('areas', 'place', is('suburb', 'quarter', 'neighbourhood'), STREET_ZOOM, ['interpolate', ['linear'], ['zoom'], 12.6, 11, 16, 14], INK, { bold: true }),
    label('towns', 'place', is('town', 'village'), 9, 12, '#55666E'),
    label('cities', 'place', is('city'), 4, ['interpolate', ['linear'], ['zoom'], 8, 13, 12, 17], INK, { bold: true })
  ];

  const protocol = new pmtiles.Protocol();
  maplibregl.addProtocol('pmtiles', protocol.tile);
  const map = new maplibregl.Map({
    container: 'map', attributionControl: false, minZoom: 9.5, maxZoom: 18, dragRotate: false,
    bounds: CITY.bounds, fitBoundsOptions: { padding: 20 }, maxBounds: [[76.9, 12.4], [78.3, 13.6]],
    style: { version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
      sources: { osm: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
        sat: { type: 'raster', tileSize: 256, maxzoom: 19, tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'] } },
      layers: basemap }
  });
  const ready = new Promise(r => map.once('style.load', r));   // listen now: the data may arrive after the map has loaded. Not 'load', which waits for the basemap tiles.
  map.touchZoomRotate.disableRotation();
  ready.then(() => { const credit = document.querySelector('.maplibregl-ctrl-attrib'); if (credit && innerWidth <= 820) { credit.classList.remove('maplibregl-compact-show'); credit.removeAttribute('open'); } });
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left');
  map.addControl(new maplibregl.AttributionControl({ compact: true,
    customAttribution: 'Canopy: Meta and WRI. Wards: DataMeet. Imagery: Esri, Maxar' }));

  let city, places = [], wards = [];
  const get = (url, opt) => fetch(url, opt).then(r => { if (!r.ok) throw new Error(url); return r.json(); });
  try {
    city = await get('data/bengaluru.json', { cache: 'no-cache' });
  } catch (e) {
    $('sunline').innerHTML = '<b>The street scores are still being worked out.</b> Come back in a few minutes.';
    return;
  }
  const stamp = `${city.updated}-${city.pieces}`;
  get(`data/bengaluru_places.json?v=${stamp}`).then(p => { places = p; }).catch(() => {});
  let wardData = await get('data/bengaluru_wards.json', { cache: 'no-cache' }).catch(() => null);
  if (wardData) wards = wardData.features.map(f => ({ ...f.properties, geometry: f.geometry }));
  const ranked = wards.filter(w => w.rank).sort((a, b) => a.rank - b.rank);
  const [y, mo, d] = city.updated.split('-');
  $('stats').textContent = `${city.pieces.toLocaleString('en-IN')} stretches of street, ${city.km.toLocaleString('en-IN')} km in all, ` +
    `in ${wards.length} wards. Updated ${+d} ${SHORT[+mo - 1]} ${y}.`;

  /* Colour. Streets run 0 to 100%. Wards are averages and sit in a narrow band, so they get their own scale. */
  const slot = () => state.month * 3 + state.hour;
  const pct = ch => Math.round(HEX.indexOf(ch) / 15 * 20) * 5;          // nearest 5%
  const mix = (stops, v) => {
    let i = 0; while (i < stops.length - 2 && v > stops[i + 1]) i++;
    const t = Math.min(1, Math.max(0, (v - stops[i]) / (stops[i + 1] - stops[i])));
    return `rgb(${COLOURS[i].map((c, k) => Math.round(c + (COLOURS[i + 1][k] - c) * t)).join(',')})`;
  };
  const STREET_STOPS = [0, 33, 67, 100];
  const noons = ranked.map(w => w.noon).sort((a, b) => a - b), q = f => noons[Math.floor(f * (noons.length - 1))] || 0;
  const WARD_STOPS = ranked.length ? [Math.floor(q(0.03)), Math.round(q(0.4)), Math.round(q(0.8)), Math.ceil(q(0.98))].map((v, i, a) => i && v <= a[i - 1] ? a[i - 1] + 1 : v) : [0, 10, 20, 30];
  const streetColour = v => mix(STREET_STOPS, v), wardColour = v => mix(WARD_STOPS, v);
  const onDark = (stops, v) => v > stops[2] - (stops[2] - stops[1]) * 0.2 ? '#fff' : INK;
  const shadeExpr = () => ['index-of', ['slice', ['get', 's'], slot(), slot() + 1], HEX];
  const colourExpr = () => ['interpolate', ['linear'], shadeExpr(), 0, CORAL, 5, SUN, 10, MINT, 15, DEEP];
  const compass = b => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.floor(((b + 22.5) % 360) / 45)];
  const nth = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
  const now = () => `${MONTHS[state.month]} at ${HOURS[state.hour]}`;
  // "2nd shadiest" for the top half of the table, "3rd barest" for the bottom half, so nobody is "198th shadiest".
  const place = (w, n) => w.rank === 1 ? 'The shadiest' : w.rank === n ? 'The barest' : w.rank <= n / 2 ? `${nth(w.rank)} shadiest` : `${nth(n - w.rank + 1)} barest`;

  await ready;
  const firstLabel = 'lake-names';
  const centre = g => {                                        // good enough for placing a ward's name
    const ring = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map(p => p[0]).sort((a, b) => b.length - a.length)[0];
    return [ring.reduce((s, c) => s + c[0], 0) / ring.length, ring.reduce((s, c) => s + c[1], 0) / ring.length];
  };
  const fade = (a, b) => ['interpolate', ['linear'], ['zoom'], STREET_ZOOM - 0.6, a, STREET_ZOOM + 0.4, b];
  if (wardData) {
    map.addSource('wards', { type: 'geojson', data: wardData });
    map.addSource('ward-names', { type: 'geojson', data: { type: 'FeatureCollection',
      features: wards.map(w => ({ type: 'Feature', geometry: { type: 'Point', coordinates: centre(w.geometry) }, properties: { name: w.name } })) } });
    map.addLayer({ id: 'wards', type: 'fill', source: 'wards',
      paint: { 'fill-color': ['interpolate', ['linear'], ['coalesce', ['feature-state', 'v'], 0], WARD_STOPS[0], CORAL, WARD_STOPS[1], SUN, WARD_STOPS[2], MINT, WARD_STOPS[3], DEEP],
        'fill-opacity': fade(0.82, 0) } }, firstLabel);
    map.addLayer({ id: 'ward-lines', type: 'line', source: 'wards',
      paint: { 'line-color': fade('#fff', INK), 'line-width': fade(1.2, 1), 'line-opacity': fade(0.9, 0.22) } }, firstLabel);
  }
  // The street tiles live in one file and the map asks for small byte ranges of it. GitHub's servers sometimes answer
  // a range request with the whole file (when their cache is cold). The stock reader gives up at that point and the
  // streets never appear, so this reader keeps the whole file and cuts out the part that was asked for.
  class StreetFile {
    constructor(url) { this.url = url; this.whole = null; }
    getKey() { return this.url; }
    async getBytes(offset, length, signal) {
      if (this.whole) return { data: (await this.whole).slice(offset, offset + length) };
      const r = await fetch(this.url, { signal, headers: { Range: `bytes=${offset}-${offset + length - 1}` } });
      if (r.status === 206) return { data: await r.arrayBuffer() };
      if (!r.ok) throw new Error(`Street tiles: the server answered ${r.status}`);
      this.whole = r.arrayBuffer().catch(e => { this.whole = null; throw e; });
      return { data: (await this.whole).slice(offset, offset + length) };
    }
  }
  // The build stamp in the address makes browsers fetch fresh tiles after every rebuild.
  const streetFile = new StreetFile(new URL(`data/bengaluru.pmtiles?v=${stamp}`, document.baseURI).href);
  protocol.add(new pmtiles.PMTiles(streetFile));
  map.addSource('streets', { type: 'vector', url: 'pmtiles://' + streetFile.url });
  const cls = (a, b, c, e) => ['match', ['get', 'c'], 0, a, 1, b, 2, c, e];
  const width = extra => ['interpolate', ['exponential', 1.6], ['zoom'],
    10, ['+', cls(1.7, 1.2, 0.8, 0.8), extra], 13, ['+', cls(3.2, 2.6, 2, 1.4), extra],
    16, ['+', cls(9, 7, 6, 4.5), extra], 18, ['+', cls(22, 18, 15, 11), extra]];
  const round = { 'line-cap': 'round', 'line-join': 'round' };
  const streetFade = wardData ? fade(0, 1) : 1;
  map.addLayer({ id: 'casing', type: 'line', source: 'streets', 'source-layer': 'streets', minzoom: STREET_ZOOM, layout: round,
    paint: { 'line-color': '#fff', 'line-width': width(2.4), 'line-opacity': ['interpolate', ['linear'], ['zoom'], STREET_ZOOM, 0, 14, 0.9] } }, firstLabel);
  map.addSource('pick', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'pick', type: 'line', source: 'pick', layout: round, paint: { 'line-color': INK, 'line-width': width(8) } }, firstLabel);
  map.addLayer({ id: 'streets', type: 'line', source: 'streets', 'source-layer': 'streets', minzoom: wardData ? STREET_ZOOM - 0.6 : 0, layout: round,
    paint: { 'line-color': colourExpr(), 'line-width': width(0), 'line-opacity': streetFade } }, firstLabel);
  if (wardData) {
    map.addSource('ward-pick', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'ward-pick', type: 'line', source: 'ward-pick', layout: round, paint: { 'line-color': INK, 'line-width': 3.5 } }, firstLabel);
    map.addLayer({ id: 'ward-labels', type: 'symbol', source: 'ward-names', maxzoom: STREET_ZOOM, minzoom: 10.6,
      layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 10.6, 9.5, 12.5, 12.5], 'text-max-width': 6, 'text-padding': 4 },
      paint: { 'text-color': INK, 'text-halo-color': 'rgba(255,255,255,.75)', 'text-halo-width': 1.4 } });
  }
  map.addSource('me', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'me-halo', type: 'circle', source: 'me', paint: { 'circle-radius': 16, 'circle-color': '#1A73E8', 'circle-opacity': 0.2 } });
  map.addLayer({ id: 'me', type: 'circle', source: 'me', paint: { 'circle-radius': 7, 'circle-color': '#1A73E8', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2.5 } });

  const inside = (pt, g) => {                                   // is this point inside this ward?
    let hit = false;
    for (const poly of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) {
      let within = false;
      poly.forEach((ring, k) => {
        let odd = false;
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [xi, yi] = ring[i], [xj, yj] = ring[j];
          if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) odd = !odd;
        }
        if (k === 0) within = odd; else if (odd) within = false;
      });
      hit = hit || within;
    }
    return hit;
  };
  const wardAt = pt => wards.find(w => inside(pt, w.geometry));
  const wardByNo = no => wards.find(w => w.no === +no);
  const bbox = g => { const b = new maplibregl.LngLatBounds(); (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).forEach(p => p[0].forEach(c => b.extend(c))); return b; };

  /* The sky: where the sun sits at the chosen month and hour, and how long a tree's shadow gets. */
  const GROUND = 132, CX = 190, TREE = 52, SKYH = 170;
  const sunAt = (month, hour) => {
    const el = city.sun[month * 3 + hour][0], r = el * Math.PI / 180;
    return [hour === 0 ? CX - 150 * Math.cos(r) : hour === 2 ? CX + 150 * Math.cos(r) : CX, GROUND - 106 * Math.sin(r), el];
  };
  $('sky').innerHTML = `<svg viewBox="0 0 380 ${SKYH}" role="radiogroup" aria-label="Time of day">
    <rect class="air" width="380" height="${GROUND}"/>
    <path class="path" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="1 8"/>
    <rect y="${GROUND}" width="380" height="${SKYH - GROUND}" fill="${CREAM}"/>
    <ellipse class="shadow" cy="${GROUND + 6}" ry="6" fill="${SHADE}"/>
    <rect x="186" y="${GROUND - 28}" width="8" height="30" fill="#7A4B2E"/>
    <g fill="${MINT}"><circle cx="175" cy="${GROUND - 31}" r="13"/><circle cx="205" cy="${GROUND - 31}" r="13"/></g><circle cx="190" cy="${GROUND - 40}" r="19" fill="#25A99D"/>
    <path d="M262 ${GROUND - 9}v10M268 ${GROUND - 9}v10" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/><rect x="258" y="${GROUND - 26}" width="14" height="19" rx="5" fill="${CORAL}"/><circle cx="265" cy="${GROUND - 33}" r="6.5" fill="#F2B98F"/>
    ${HOURS.map((h, i) => `<g class="spot" role="radio" tabindex="0" data-h="${i}" aria-label="${h}"><circle r="12"/>` +
      `<rect x="${[24, 154, 284][i]}" y="${GROUND + 9}" width="72" height="24" rx="6"/><text x="${[60, 190, 320][i]}" y="${GROUND + 25.5}">${h}</text></g>`).join('')}
    <g class="sun"><g stroke="${CORAL}" stroke-width="3" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map(a =>
      `<line x1="0" y1="-18" x2="0" y2="-23" transform="rotate(${a})"/>`).join('')}</g><circle r="13" fill="${SUN}"/></g></svg>`;
  const sky = $('sky').firstChild;
  function drawSky() {
    const pts = [0, 1, 2].map(h => sunAt(state.month, h)), [x, yy, el] = pts[state.hour];
    const cx = 2 * pts[1][0] - (pts[0][0] + pts[2][0]) / 2, cy = 2 * pts[1][1] - (pts[0][1] + pts[2][1]) / 2;
    sky.querySelector('.air').setAttribute('fill', SKY[state.hour]);
    sky.querySelector('.path').setAttribute('d', `M${pts[0][0]} ${pts[0][1]}Q${cx} ${cy} ${pts[2][0]} ${pts[2][1]}`);
    sky.querySelector('.sun').style.transform = `translate(${x}px, ${yy}px)`;
    const len = Math.min(140, TREE / Math.tan(el * Math.PI / 180)), dir = [1, 0, -1][state.hour], sh = sky.querySelector('.shadow');
    sh.style.cx = (CX + dir * len / 2) + 'px'; sh.style.rx = (dir ? 26 + len / 2 : 28 + len * 0.25) + 'px';
    sky.querySelectorAll('.spot').forEach((g, i) => {
      g.setAttribute('aria-checked', i === state.hour);
      g.firstChild.setAttribute('cx', pts[i][0]); g.firstChild.setAttribute('cy', pts[i][1]);
    });
  }
  const pickHour = h => { state.hour = h; draw(); };
  $('sky').addEventListener('click', e => { const g = e.target.closest('.spot'); if (g) pickHour(+g.dataset.h); });
  $('sky').addEventListener('keydown', e => {
    const g = e.target.closest('.spot'); if (!g) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickHour(+g.dataset.h); }
  });

  function sunLine() {
    const [el, az] = city.sun[slot()], dir = compass(az);
    const how = el >= 80 ? 'almost straight overhead, so only a tree right above you gives shade'
      : el >= 60 ? `high and a little to the ${dir}, so shadows are short`
      : el >= 45 ? `partway up in the ${dir}, so trees on the ${dir} side of a street shade part of it`
      : `low in the ${dir}, so trees on the ${dir} side of a street throw long shadows across it`;
    $('sunline').innerHTML = `<b>${now()}.</b> The sun is ${Math.round(el)}° up, ${how}.`;
  }

  /* Cards: one for a ward, one for a street. */
  const yearGrid = (value, colour, tip) => {
    let grid = '<div class="yeargrid"><span></span>' + SHORT.map(m => `<span class="m">${m[0]}</span>`).join('');
    HOURS.forEach((h, hi) => {
      grid += `<span>${h}</span>` + SHORT.map((m, mi) => {
        const v = value(mi * 3 + hi);
        return `<button class="c${mi === state.month && hi === state.hour ? ' on' : ''}" data-m="${mi}" data-h="${hi}" style="background:${colour(v)}" title="${MONTHS[mi]} at ${h}: ${tip(v)}" aria-label="${MONTHS[mi]} at ${h}: ${tip(v)}"></button>`;
      }).join('');
    });
    return grid + '</div>';
  };
  const bestTime = value => {
    const now3 = [0, 1, 2].map(h => value(state.month * 3 + h)), best = now3.indexOf(Math.max(...now3));
    return Math.max(...now3) - Math.min(...now3) < 3 ? `About the same shade all day in ${MONTHS[state.month]}.`
      : `In ${MONTHS[state.month]}, the shadiest time to walk here is <b>${HOURS[best]}</b>.`;
  };
  const bars = (rows) => `<div class="versus">${rows.map(([lab, v, col]) =>
    `<span>${lab}</span><i><b style="width:${Math.max(2, Math.min(100, v / Math.max(...rows.map(r => r[1]), 1) * 100))}%;background:${col}"></b></i><em>${Math.round(v)}%</em>`).join('')}</div>`;

  function card() {
    const el = $('card'), p = state.pick, w = state.ward;
    el.hidden = !p && !w;
    if (p) {
      const s = p.s, v = pct(s[slot()]), home = wardAt([p.lng, p.lat]);
      const ll = `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;
      el.innerHTML = `<button class="close" data-do="close" aria-label="Close">&times;</button>` +
        `<p class="kicker">Street${home ? ` in <button class="link" data-ward="${home.no}">${esc(home.name)} ward</button>` : ''}</p>` +
        `<h2>${esc(p.n || 'A street with no name')}</h2>` +
        `<div class="big"><b style="background:${streetColour(v)};color:${onDark(STREET_STOPS, v)}">${v}%</b><span>of this stretch is in tree shade in ${now()}</span></div>` +
        `<p class="note">${bestTime(i => pct(s[i]))}</p>` +
        yearGrid(i => pct(s[i]), streetColour, v2 => `about ${v2}%`) +
        `<p class="note small">Its year. Tap a square to jump to that month and time.</p>` +
        `<div class="facts"><div><b>${p.t}%</b><span>of it has a tree overhead</span></div><div><b>${p.r}%</b><span>of Bengaluru's streets are less shady at noon</span></div></div>` +
        `<div class="btns"><a target="_blank" rel="noopener" href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${ll}">See it on Street View</a>` +
        `<button class="ghost" data-do="share">Copy link</button></div>`;
    } else if (w) {
      const v = w.shade[slot()], cityNow = city.mean[slot()];
      el.innerHTML = `<button class="close" data-do="close" aria-label="Close">&times;</button>` +
        `<p class="kicker">Ward ${w.no}${w.seat ? `, ${esc(w.seat)}` : ''}</p><h2>${esc(w.name)}</h2>` +
        `<div class="big"><b style="background:${wardColour(v)};color:${onDark(WARD_STOPS, v)}">${Math.round(v)}%</b><span>of its street edges are in tree shade in ${now()}</span></div>` +
        (w.rank ? `<p class="rank"><b>${place(w, ranked.length)}</b> of ${ranked.length} wards, by noon shade over the year</p>` : '') +
        bars([[esc(w.name), v, wardColour(v)], ['All of Bengaluru', cityNow, wardColour(cityNow)]]) +
        `<p class="note">${bestTime(i => w.shade[i])}</p>` +
        yearGrid(i => w.shade[i], wardColour, v2 => `${Math.round(v2)}%`) +
        `<div class="facts three"><div><b>${Math.round(w.tree)}%</b><span>of street edges have a tree overhead</span></div>` +
        `<div><b>${w.bare}%</b><span>of street length has almost no noon shade</span></div>` +
        `<div><b>${Math.round(w.km)}</b><span>km of streets</span></div></div>` +
        (w.shadiest ? `<p class="note">Shadiest street: <b>${esc(w.shadiest[0])}</b> (${w.shadiest[1]}%).` +
          (w.barest && w.barest[0] !== w.shadiest[0] ? ` Barest: <b>${esc(w.barest[0])}</b> (${w.barest[1]}%).` : '') + '</p>' : '') +
        `<div class="btns"><button data-do="zoom">See its streets</button><button class="ghost" data-do="share">Copy link</button>` +
        `<button class="ghost" data-open="guess">Guess your own ward</button></div>`;
    }
  }
  const clearPick = () => { state.pick = null; map.getSource('pick').setData({ type: 'FeatureCollection', features: [] }); };
  function selectWard(w, move) {
    clearPick(); state.ward = w;
    if (map.getSource('ward-pick')) map.getSource('ward-pick').setData(w ? { type: 'Feature', geometry: w.geometry, properties: {} } : { type: 'FeatureCollection', features: [] });
    if (w && move) map.fitBounds(bbox(w.geometry), { padding: 50, maxZoom: move === 'streets' ? 15 : STREET_ZOOM - 0.7, duration: 900 });
    draw(); if (w) reveal();
  }
  function pickStreet(f, lngLat) {
    state.ward = null; if (map.getSource('ward-pick')) map.getSource('ward-pick').setData({ type: 'FeatureCollection', features: [] });
    state.pick = { ...f.properties, lng: lngLat.lng, lat: lngLat.lat };
    map.getSource('pick').setData({ type: 'Feature', geometry: f.geometry, properties: {} });
    draw(); reveal();
  }
  const reveal = () => $('card').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  $('card').onclick = e => {
    const b = e.target.closest('[data-do],[data-ward],[data-m],[data-open]'); if (!b) return;
    if (b.dataset.open) return document.dispatchEvent(new CustomEvent('shade:open', { detail: 'pick' }));
    if (b.dataset.ward) return selectWard(wardByNo(b.dataset.ward), 'ward');
    if (b.dataset.m !== undefined) { state.month = +b.dataset.m; state.hour = +b.dataset.h; stop(); return draw(); }
    if (b.dataset.do === 'close') { clearPick(); selectWard(null); }
    if (b.dataset.do === 'zoom') { const cam = map.cameraForBounds(bbox(state.ward.geometry), { padding: 30 }); map.flyTo({ center: cam.center, zoom: Math.max(cam.zoom, STREET_ZOOM + 0.7), duration: 900 }); }
    if (b.dataset.do === 'share') share();
  };

  /* The three lists under the card. */
  const finding = (big, text, actions) => `<article class="finding"><b>${big}</b><p>${text}</p>${actions ? `<div class="acts">${actions}</div>` : ''}</article>`;
  function findings() {
    const m = state.month, noon = m * 3 + 1, top = ranked[0], bottom = ranked[ranked.length - 1], long = city.shadiest[0];
    const day = [0, 1, 2].map(h => city.mean[m * 3 + h]), best = day.indexOf(Math.max(...day));
    const noonYear = SHORT.map((_, i) => city.mean[i * 3 + 1]), amYear = SHORT.map((_, i) => city.mean[i * 3]);
    const hi = amYear.indexOf(Math.max(...amYear)), lo = amYear.indexOf(Math.min(...amYear));
    return (ranked.length ? `<article class="finding doors"><b>New here?</b><p>Guess how shady your ward is, or see what the map found in five steps.</p>` +
        `<div class="acts"><button data-open="guess">Guess your ward</button><button data-open="story">The five-step story</button></div></article>` : '') +
      finding(`${Math.round(city.no_shade[noon])}%`, `of Bengaluru's streets have almost no tree shade at noon in ${MONTHS[m]}. On average only ${Math.round(city.mean[noon])}% of a street's edge is shaded.`,
        `<button data-go="noon">Show noon</button>`) +
      (top ? finding(`${Math.round(top.noon)}% vs ${Math.round(bottom.noon)}%`, `Where you live matters. <b>${esc(top.name)}</b> is the shadiest ward at noon and <b>${esc(bottom.name)}</b> is the barest.`,
        `<button data-ward="${top.no}">Go to ${esc(top.name)}</button><button data-ward="${bottom.no}">Go to ${esc(bottom.name)}</button>`) : '') +
      finding(HOURS[best], `is the shadiest time to be out in ${MONTHS[m]}: ${day.map((v, h) => `${Math.round(v)}% at ${HOURS[h]}`).join(', ')}.`,
        `<button data-hour="${best}">Show ${HOURS[best]}</button>`) +
      finding(`${Math.min(...noonYear).toFixed(0)} to ${Math.max(...noonYear).toFixed(0)}%`, `Noon shade hardly moves through the year, because the midday sun is always high here. Mornings swing more: ${amYear[lo].toFixed(0)}% in ${MONTHS[lo]}, ${amYear[hi].toFixed(0)}% in ${MONTHS[hi]}.`,
        `<button data-go="play">Play the year</button>`) +
      (long ? finding(`${long.noon}%`, `<b>${esc(long.name)}</b> is the shadiest long street in the city at noon (${long.km} km).`, `<button data-street="0">Take me there</button>`) : '') +
      finding('Yours?', `Search for your ward or road, or let the map find you.`, `<button data-go="search">Search</button><button data-go="near">Near me</button>`);
  }
  function wardList() {
    if (!ranked.length) return '<p class="empty">Ward scores are being worked out. Check back in a few minutes.</p>';
    const rows = [...ranked].sort((a, b) => state.wardOrder === 'top' ? b.shade[slot()] - a.shade[slot()] : a.shade[slot()] - b.shade[slot()]);
    const max = Math.max(...ranked.map(w => w.shade[slot()]));
    const shown = state.allWards ? rows : rows.slice(0, 12);
    return `<div class="listhead"><h3>${state.wardOrder === 'top' ? 'Shadiest' : 'Barest'} wards in ${now()}</h3>` +
      `<button class="swap" data-go="order">${state.wardOrder === 'top' ? 'Barest first' : 'Shadiest first'}</button></div>` +
      `<ol class="rows">${shown.map((w, i) => `<li><button data-ward="${w.no}"><span class="n">${i + 1}</span><b>${esc(w.name)}</b>` +
        `<i><u style="width:${Math.max(3, w.shade[slot()] / max * 100)}%;background:${wardColour(w.shade[slot()])}"></u></i><em>${Math.round(w.shade[slot()])}%</em></button></li>`).join('')}</ol>` +
      (state.allWards ? '' : `<button class="more" data-go="all">Show all ${rows.length} wards</button>`);
  }
  let inView = null;
  function streetsInView() {
    if (map.getZoom() < 13.4) { inView = null; return; }
    const groups = {};
    for (const f of map.queryRenderedFeatures({ layers: ['streets'] })) {
      const n = f.properties.n; if (!n || /underpass|flyover|bridge|tunnel/i.test(n)) continue;
      const g = groups[n] || (groups[n] = { name: n, pieces: 0, sum: 0, f });
      g.pieces++; g.sum += pct(f.properties.s[slot()]);
    }
    const rows = Object.values(groups).filter(g => g.pieces >= 3).map(g => ({ ...g, v: g.sum / g.pieces })).sort((a, b) => b.v - a.v);
    inView = rows.length >= 4 ? rows : null;
  }
  function streetList() {
    const row = (s, i, kind, n = i + 1) => `<li><button data-${kind}="${i}"><span class="n">${n}</span><b>${esc(s.name)}</b>` +
      `<i><u style="width:${Math.max(3, s.v)}%;background:${streetColour(s.v)}"></u></i><em>${Math.round(s.v)}%</em></button></li>`;
    if (inView) {
      const top = inView.slice(0, 6), bottom = inView.slice(-Math.min(6, inView.length - top.length)).reverse();
      return `<div class="listhead"><h3>Shadiest streets on screen, ${now()}</h3></div><ol class="rows">${top.map((s, i) => row(s, i, 'view')).join('')}</ol>` +
        (bottom.length ? `<div class="listhead"><h3>Barest streets on screen</h3></div><ol class="rows">${bottom.map((s, i) => row(s, inView.length - 1 - i, 'view', i + 1)).join('')}</ol>` : '') +
        `<p class="note small">This list follows the map. Move or zoom and it updates.</p>`;
    }
    const cityRow = (s, i, list) => row({ name: s.name, v: s.noon }, i, list);
    return `<p class="note tip">Zoom into your area and this list will show the streets on screen.</p>` +
      `<div class="listhead"><h3>Shadiest long streets at noon</h3></div><ol class="rows">${city.shadiest.slice(0, 6).map((s, i) => cityRow(s, i, 'street')).join('')}</ol>` +
      `<div class="listhead"><h3>Barest long streets at noon</h3></div><ol class="rows">${city.barest.slice(0, 6).map((s, i) => cityRow(s, i, 'bare')).join('')}</ol>`;
  }
  function view() {
    [...$('tabs').children].forEach(b => b.setAttribute('aria-selected', b.dataset.tab === state.tab));
    if (state.tab === 'streets') streetsInView();
    $('view').innerHTML = state.tab === 'findings' ? findings() : state.tab === 'wards' ? wardList() : streetList();
  }
  $('tabs').onclick = e => { const t = e.target.dataset.tab; if (t) { state.tab = t; view(); } };
  const flyToStreet = s => { map.flyTo({ center: [s.lng, s.lat], zoom: 15.4, duration: 1200 }); pickNamed(s.name, [s.lng, s.lat]); };
  $('view').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.open) return document.dispatchEvent(new CustomEvent('shade:open', { detail: d.open }));
    if (d.ward) return selectWard(wardByNo(d.ward), 'ward');
    if (d.hour !== undefined) return pickHour(+d.hour);
    if (d.street !== undefined) return flyToStreet(city.shadiest[+d.street]);
    if (d.bare !== undefined) return flyToStreet(city.barest[+d.bare]);
    if (d.view !== undefined && inView) { const g = inView[+d.view], c = g.f.geometry.type === 'LineString' ? g.f.geometry.coordinates[0] : g.f.geometry.coordinates[0][0]; return pickStreet(g.f, { lng: c[0], lat: c[1] }); }
    if (d.go === 'noon') return pickHour(1);
    if (d.go === 'play') return $('play').click();
    if (d.go === 'search') { $('q').focus(); return $('q').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    if (d.go === 'near') return $('locate').click();
    if (d.go === 'order') { state.wardOrder = state.wardOrder === 'top' ? 'bare' : 'top'; return view(); }
    if (d.go === 'all') { state.allWards = true; return view(); }
  };

  function legend() {
    const streetsOn = map.getZoom() >= STREET_ZOOM - 0.1 || !ranked.length;
    const s = streetsOn ? STREET_STOPS : WARD_STOPS;
    $('legend').innerHTML = `<b>${streetsOn ? 'Tree shade on each street' : 'Average tree shade in each ward'}</b><i></i>` +
      `<div><span>${s[0]}%</span><span>${s[1]}%</span><span>${s[2]}%</span><span>${s[3]}%${streetsOn ? '' : '+'}</span></div>`;
    $('hint').textContent = streetsOn ? 'Tap a street to see its year of shade' : 'Tap a ward for its score. Zoom in to see every street.';
  }
  function setHash() {
    const h = new URLSearchParams({ m: state.month + 1, h: state.hour });
    if (state.ward) h.set('w', state.ward.no);
    if (state.pick) { h.set('s', `${state.pick.lng.toFixed(5)},${state.pick.lat.toFixed(5)}`); }
    history.replaceState(null, '', '#' + h);
  }
  let toastTimer;
  const toast = msg => { $('toast').textContent = msg; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 2600); };
  function share() {
    setHash();
    const done = () => toast('Link copied. Paste it anywhere to share this view.');
    if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(done, () => toast(location.href)); else toast(location.href);
  }

  function draw() {
    [...$('months').children].forEach((b, i) => b.setAttribute('aria-checked', i === state.month));
    map.setPaintProperty('streets', 'line-color', colourExpr());
    if (wardData) wards.forEach(w => map.setFeatureState({ source: 'wards', id: w.no }, { v: w.shade[slot()] }));
    drawSky(); sunLine(); card(); view(); legend(); setHash();
  }

  map.on('click', e => {
    if (map.getZoom() >= STREET_ZOOM - 0.1 || !wardData) {
      const pad = 8, box = [[e.point.x - pad, e.point.y - pad], [e.point.x + pad, e.point.y + pad]];
      const f = map.queryRenderedFeatures(box, { layers: ['streets'] })[0];
      if (f) return pickStreet(f, e.lngLat);
    }
    const w = wardAt([e.lngLat.lng, e.lngLat.lat]);
    if (w) selectWard(w, map.getZoom() < STREET_ZOOM - 0.1 ? null : false);
  });
  map.on('mousemove', e => {
    const streets = map.getZoom() >= STREET_ZOOM - 0.1;
    const over = streets ? map.queryRenderedFeatures(e.point, { layers: ['streets'] }).length : !!wardAt([e.lngLat.lng, e.lngLat.lat]);
    map.getCanvas().style.cursor = over ? 'pointer' : '';
  });
  let viewTimer;
  let moved = false;
  map.on('moveend', () => { legend(); moved = true; if (state.tab === 'streets') { clearTimeout(viewTimer); viewTimer = setTimeout(view, 250); } });
  map.on('idle', () => { if (moved && state.tab === 'streets') { moved = false; view(); } });      // once the streets in view have finished loading

  // Fly somewhere, then select the street with this name nearest the middle of the screen.
  function pickNamed(streetName, at) {
    map.once('idle', () => {
      const c = map.project(at), fs = map.queryRenderedFeatures({ layers: ['streets'] }).filter(f => f.properties.n === streetName);
      if (!fs.length) return;
      const first = f => f.geometry.type === 'LineString' ? f.geometry.coordinates[0] : f.geometry.coordinates[0][0];
      const dist = f => { const p = map.project(first(f)); return (p.x - c.x) ** 2 + (p.y - c.y) ** 2; };
      const f = fs.sort((a, b) => dist(a) - dist(b))[0], p = first(f);
      pickStreet(f, { lng: p[0], lat: p[1] });
    });
  }

  $('months').innerHTML = SHORT.map((m, i) => `<button role="radio" aria-label="${MONTHS[i]}" data-m="${i}">${m}</button>`).join('');
  $('months').onclick = e => { const m = e.target.dataset.m; if (m !== undefined) { state.month = +m; stop(); draw(); } };
  $('base').onclick = e => {
    const b = e.target.dataset.base; if (!b) return;
    state.base = b;
    [...$('base').children].forEach(x => x.setAttribute('aria-checked', x.dataset.base === b));
    map.setLayoutProperty('sat', 'visibility', b === 'sat' ? 'visible' : 'none');
  };
  function stop() { if (state.playing) { clearInterval(state.playing); state.playing = null; $('play').innerHTML = '&#9654;'; $('play').setAttribute('aria-label', 'Play through the year'); } }
  $('play').onclick = () => {
    if (state.playing) return stop();
    $('play').innerHTML = '&#10073;&#10073;'; $('play').setAttribute('aria-label', 'Pause');
    state.playing = setInterval(() => { state.month = (state.month + 1) % 12; draw(); }, 1300);
  };

  // Search wards, areas and main roads, all in the browser.
  let found = [];
  $('q').oninput = () => {
    const text = $('q').value.trim().toLowerCase();
    if (text.length < 2) { $('hits').hidden = true; return; }
    const pool = wards.map(w => [w.name, 0, 0, 'ward', w.no]).concat(places), starts = [], has = [];
    for (const p of pool) {
      const i = p[0].toLowerCase().indexOf(text);
      if (i === 0) starts.push(p); else if (i > 0 && has.length < 8) has.push(p);
      if (starts.length >= 8) break;
    }
    found = starts.concat(has).slice(0, 8);
    $('hits').innerHTML = found.length ? found.map((p, i) => `<li data-i="${i}" role="option" tabindex="0">${esc(p[0])}<small>${p[3]}</small></li>`).join('')
      : '<li class="none">Nothing by that name. Try a ward, an area or a main road.</li>';
    $('hits').hidden = false;
  };
  const choose = li => {
    const p = found[li.dataset.i]; if (!p) return;
    $('hits').hidden = true; $('q').value = p[0]; $('q').blur();
    if (p[3] === 'ward') return selectWard(wardByNo(p[4]), 'ward');
    map.flyTo({ center: [p[1], p[2]], zoom: p[3] === 'area' ? 14.6 : 15.6, duration: 1200 });
    if (p[3] === 'street') pickNamed(p[0], [p[1], p[2]]);
    else { state.tab = 'streets'; view(); }
  };
  $('hits').onclick = e => { const li = e.target.closest('li[data-i]'); if (li) choose(li); };
  $('hits').onkeydown = e => { if (e.key === 'Enter') { const li = e.target.closest('li[data-i]'); if (li) choose(li); } };
  $('q').onkeydown = e => { if (e.key === 'Enter') { const li = $('hits').querySelector('li[data-i]'); if (li) choose(li); } if (e.key === 'Escape') $('hits').hidden = true; };
  document.addEventListener('click', e => { if (!e.target.closest('.search')) $('hits').hidden = true; });

  $('locate').onclick = () => {
    if (!navigator.geolocation) return toast('This browser can\'t share your location.');
    $('locate').textContent = 'Finding you';
    navigator.geolocation.getCurrentPosition(pos => {
      $('locate').textContent = 'Near me';
      const at = [pos.coords.longitude, pos.coords.latitude];
      if (at[0] < CITY.bounds[0][0] || at[0] > CITY.bounds[1][0] || at[1] < CITY.bounds[0][1] || at[1] > CITY.bounds[1][1]) return toast('You seem to be outside Bengaluru. The map covers Bengaluru for now.');
      map.getSource('me').setData({ type: 'Feature', geometry: { type: 'Point', coordinates: at }, properties: {} });
      state.tab = 'streets';
      map.flyTo({ center: at, zoom: 15.6, duration: 1400 });
      const w = wardAt(at);
      map.once('moveend', () => { if (w) selectWard(w, false); else view(); });
    }, () => { $('locate').textContent = 'Near me'; toast('Couldn\'t get your location. Search for your area instead.'); }, { enableHighAccuracy: true, timeout: 10000 });
  };

  draw();
  if (hash.get('w') && wardByNo(hash.get('w'))) selectWard(wardByNo(hash.get('w')), 'ward');
  else if (hash.get('s')) {
    const at = hash.get('s').split(',').map(Number);
    if (at.length === 2 && at.every(Number.isFinite)) {
      map.jumpTo({ center: at, zoom: 15.6 });
      map.once('idle', () => { const p = map.project(at), f = map.queryRenderedFeatures([[p.x - 10, p.y - 10], [p.x + 10, p.y + 10]], { layers: ['streets'] })[0]; if (f) pickStreet(f, { lng: at[0], lat: at[1] }); });
    }
  }
  window.shade = { state, map, draw, selectWard, wards, ranked, city, wardColour, onDark, WARD_STOPS, wardAt, wardByNo, centre, bbox, nth, place, esc, toast, pickHour,
    places: () => places, CITY, STREET_ZOOM, MONTHS, INK };
  document.dispatchEvent(new CustomEvent('shade:ready'));        // the front door (intro.js) takes it from here
})();
