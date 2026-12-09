/* India shade map: Bengaluru. By Neha Naveen. */
(async function () {
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const SHORT = MONTHS.map(m => m.slice(0, 3));
  const HOURS = ['9 am', 'noon', '4 pm'];
  const HEX = '0123456789abcdef';
  const INK = '#26233A', SUN = '#FFD23F', CORAL = '#FF5A36', MINT = '#2EC4B6', DEEP = '#14506E';
  const RAMP = [[0, [255, 90, 54]], [5, [255, 210, 63]], [10, [46, 196, 182]], [15, [20, 80, 110]]];   // open sun to full shade
  const SKY = ['#FFE0B5', '#BFEBFF', '#FFCB77'];
  const CITY = { centre: [77.5946, 12.9716], bounds: [[77.44, 12.82], [77.80, 13.16]] };
  const $ = id => document.getElementById(id);
  const state = { month: new Date().getMonth(), hour: 1, base: 'map', pick: null, playing: null };
  const esri = p => `https://server.arcgisonline.com/ArcGIS/rest/services/${p}/MapServer/tile/{z}/{y}/{x}`;

  const protocol = new pmtiles.Protocol();
  maplibregl.addProtocol('pmtiles', protocol.tile);
  const map = new maplibregl.Map({
    container: 'map', attributionControl: false, minZoom: 9.5, maxZoom: 18, dragRotate: false,
    center: CITY.centre, zoom: 11.2, maxBounds: [[76.9, 12.4], [78.3, 13.6]],
    style: { version: 8, sources: {
        base: { type: 'raster', tileSize: 256, maxzoom: 16, tiles: [esri('Canvas/World_Light_Gray_Base')] },
        labels: { type: 'raster', tileSize: 256, maxzoom: 16, tiles: [esri('Canvas/World_Light_Gray_Reference')] },
        sat: { type: 'raster', tileSize: 256, maxzoom: 19, tiles: [esri('World_Imagery')] } },
      layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#FFF4DC' } },
        { id: 'base', type: 'raster', source: 'base', paint: { 'raster-opacity': 0.5 } },
        { id: 'sat', type: 'raster', source: 'sat', layout: { visibility: 'none' } }] }
  });
  const ready = new Promise(r => map.once('load', r));   // listen now: the data may arrive after the map has loaded
  ready.then(() => { const el = document.querySelector('.maplibregl-ctrl-attrib'); if (el && innerWidth <= 800) { el.classList.remove('maplibregl-compact-show'); el.removeAttribute('open'); } });
  map.touchZoomRotate.disableRotation();
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  map.addControl(new maplibregl.AttributionControl({ compact: true,
    customAttribution: 'Esri, Maxar, Earthstar Geographics, HERE, Garmin. © OpenStreetMap contributors. Meta and WRI canopy height' }));

  let city, places = [];
  try {
    city = await fetch('data/bengaluru.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error('no data'); return r.json(); });
  } catch (e) {
    $('sunline').innerHTML = '<b>The street scores are still being worked out.</b><small>Come back in a few minutes.</small>';
    return;
  }
  const stamp = `${city.updated}-${city.pieces}`;
  fetch(`data/bengaluru_places.json?v=${stamp}`).then(r => r.json()).then(p => { places = p; }).catch(() => {});
  const [y, mo, d] = city.updated.split('-');
  $('stats').textContent = `${city.pieces.toLocaleString('en-IN')} stretches of street, ${city.km.toLocaleString('en-IN')} km in all. ` +
    `${city.tree_cover}% of street edges have a tree overhead. Updated ${+d} ${SHORT[+mo - 1]} ${y}.`;

  const slot = () => state.month * 3 + state.hour;
  const pct = ch => Math.round(HEX.indexOf(ch) / 15 * 20) * 5;          // nearest 5%
  const colour = v => {                                                   // v from 0 (open sun) to 15 (full shade)
    let i = 0; while (i < RAMP.length - 2 && v > RAMP[i + 1][0]) i++;
    const [a, b] = [RAMP[i], RAMP[i + 1]], t = Math.min(1, Math.max(0, (v - a[0]) / (b[0] - a[0])));
    return `rgb(${a[1].map((c, k) => Math.round(c + (b[1][k] - c) * t)).join(',')})`;
  };
  const onDark = v => v > 9 ? '#fff' : INK;
  const shadeExpr = () => ['index-of', ['slice', ['get', 's'], slot(), slot() + 1], HEX];
  const colourExpr = () => ['interpolate', ['linear'], shadeExpr(), 0, CORAL, 5, SUN, 10, MINT, 15, DEEP];
  const compass = b => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.floor(((b + 22.5) % 360) / 45)];

  await ready;
  map.addSource('streets', { type: 'vector',
    // The build stamp in the address makes browsers fetch fresh tiles after every rebuild.
    url: 'pmtiles://' + new URL(`data/bengaluru.pmtiles?v=${stamp}`, location.href).href });
  const cls = (a, b, c, e) => ['match', ['get', 'c'], 0, a, 1, b, 2, c, e];
  const width = extra => ['interpolate', ['exponential', 1.6], ['zoom'],
    10, ['+', cls(1.7, 1.2, 0.8, 0.8), extra], 13, ['+', cls(3.2, 2.6, 2, 1.4), extra],
    16, ['+', cls(9, 7, 6, 4.5), extra], 18, ['+', cls(22, 18, 15, 11), extra]];
  const round = { 'line-cap': 'round', 'line-join': 'round' };
  map.addLayer({ id: 'casing', type: 'line', source: 'streets', 'source-layer': 'streets', minzoom: 12.5, layout: round,
    paint: { 'line-color': INK, 'line-width': width(1.6), 'line-opacity': ['interpolate', ['linear'], ['zoom'], 12.5, 0, 14, 0.75] } });
  map.addSource('pick', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'pick', type: 'line', source: 'pick', layout: round, paint: { 'line-color': INK, 'line-width': width(8) } });
  map.addLayer({ id: 'streets', type: 'line', source: 'streets', 'source-layer': 'streets', layout: round,
    paint: { 'line-color': colourExpr(), 'line-width': width(0) } });
  map.addLayer({ id: 'labels', type: 'raster', source: 'labels' });

  /* The sky: where the sun sits at the chosen month and hour, and how long a tree's shadow gets. */
  const GROUND = 150, CX = 190, TREE = 60;
  const sunAt = (month, hour) => {
    const el = city.sun[month * 3 + hour][0], r = el * Math.PI / 180;
    return [hour === 0 ? CX - 150 * Math.cos(r) : hour === 2 ? CX + 150 * Math.cos(r) : CX, GROUND - 120 * Math.sin(r), el];
  };
  $('sky').innerHTML = `<svg viewBox="0 0 380 190" role="radiogroup" aria-label="Time of day">
    <rect class="air" width="380" height="150"/>
    <path class="path" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-dasharray="1 7"/>
    <rect y="150" width="380" height="40" fill="#F4E3B1"/><line x2="380" y1="150" y2="150" stroke="${INK}" stroke-width="2"/>
    <ellipse class="shadow" cy="158" ry="8" fill="${DEEP}" opacity=".85"/>
    <rect x="184.5" y="116" width="11" height="36" rx="3" fill="#8A5A3B" stroke="${INK}" stroke-width="2"/>
    <g fill="${MINT}" stroke="${INK}" stroke-width="2"><circle cx="171" cy="109" r="16"/><circle cx="209" cy="109" r="16"/><circle cx="190" cy="97" r="24"/></g>
    <g stroke="${INK}" stroke-width="2"><path d="M262 140v10M268 140v10" stroke-linecap="round"/><rect x="258" y="124" width="14" height="19" rx="6" fill="${CORAL}"/><circle cx="265" cy="117" r="6.5" fill="#F7C9A3"/></g>
    ${HOURS.map((h, i) => `<g class="spot" role="radio" tabindex="0" data-h="${i}" aria-label="${h}"><circle r="13"/>` +
      `<rect x="${[26, 156, 286][i]}" y="160" width="68" height="23" rx="11.5" stroke="${INK}" stroke-width="2"/><text x="${[60, 190, 320][i]}" y="176">${h}</text></g>`).join('')}
    <g class="sun"><g stroke="${INK}" stroke-width="2.4" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map(a =>
      `<line x1="0" y1="-21" x2="0" y2="-27" transform="rotate(${a})"/>`).join('')}</g><circle r="16" fill="${SUN}" stroke="${INK}" stroke-width="2"/></g></svg>`;
  const sky = $('sky').firstChild;
  function drawSky() {
    const pts = [0, 1, 2].map(h => sunAt(state.month, h)), [x, y, el] = pts[state.hour];
    const cx = 2 * pts[1][0] - (pts[0][0] + pts[2][0]) / 2, cy = 2 * pts[1][1] - (pts[0][1] + pts[2][1]) / 2;
    sky.querySelector('.air').setAttribute('fill', SKY[state.hour]);
    sky.querySelector('.path').setAttribute('d', `M${pts[0][0]} ${pts[0][1]}Q${cx} ${cy} ${pts[2][0]} ${pts[2][1]}`);
    sky.querySelector('.sun').style.transform = `translate(${x}px, ${y}px)`;
    const len = Math.min(150, TREE / Math.tan(el * Math.PI / 180)), dir = [1, 0, -1][state.hour], sh = sky.querySelector('.shadow');
    sh.style.cx = (CX + dir * len / 2) + 'px'; sh.style.rx = (dir ? 28 + len / 2 : 30 + len * 0.25) + 'px';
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
    $('sunline').innerHTML = `<b>${MONTHS[state.month]} at ${HOURS[state.hour]}.</b> The sun is ${Math.round(el)}° up, ${how}.` +
      `<small>Across Bengaluru, ${Math.round(city.mean[slot()])}% of street edges are in tree shade and ${Math.round(city.no_shade[slot()])}% of streets have almost none.</small>`;
  }

  function card() {
    const p = state.pick;
    $('card').hidden = !p;
    if (!p) return;
    const s = p.s, v = HEX.indexOf(s[slot()]);
    let grid = '<div class="yeargrid"><span></span>' + SHORT.map(m => `<span class="m">${m[0]}</span>`).join('');
    HOURS.forEach((h, hi) => {
      grid += `<span>${h}</span>` + SHORT.map((m, mi) => {
        const ch = s[mi * 3 + hi];
        return `<div class="c${mi === state.month && hi === state.hour ? ' on' : ''}" style="background:${colour(HEX.indexOf(ch))}" title="${MONTHS[mi]} at ${h}: about ${pct(ch)}%"></div>`;
      }).join('');
    });
    const ll = `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;
    $('card').innerHTML = `<button class="close" id="close" aria-label="Close">&times;</button><h2>${p.n || 'A street with no name'}</h2>` +
      `<p class="note">This stretch of the street</p>` +
      `<div class="big"><b style="background:${colour(v)};color:${onDark(v)}">${pct(s[slot()])}%</b><span>in tree shade in ${MONTHS[state.month]} at ${HOURS[state.hour]}</span></div>` +
      grid + '</div><p class="note">Its whole year, from open sun (coral) to full shade (deep blue).</p>' +
      `<div class="facts"><div><b>${p.t}%</b><span>of it has a tree overhead</span></div><div><b>${p.r}%</b><span>of Bengaluru streets are less shady at noon</span></div></div>` +
      `<div class="btns"><a target="_blank" rel="noopener" href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${ll}">Open Street View</a>` +
      `<a class="ghost" target="_blank" rel="noopener" href="https://earth.google.com/web/@${ll},900a,350d,35y,0h,50t,0r">Open Google Earth</a></div>`;
    $('close').onclick = () => { state.pick = null; map.getSource('pick').setData({ type: 'FeatureCollection', features: [] }); card(); };
  }

  function lists() {
    const row = s => `<li><button data-lng="${s.lng}" data-lat="${s.lat}"><i style="background:${colour(s.noon / 100 * 15)}"></i><b>${s.name}</b><span>${s.noon}% shade</span></button></li>`;
    $('lists').innerHTML = `<h3>Shadiest long streets at noon</h3><ol class="streets">${city.shadiest.slice(0, 6).map(row).join('')}</ol>` +
      `<h3>Barest long streets</h3><ol class="streets">${city.barest.slice(0, 6).map(row).join('')}</ol>`;
  }

  function draw() {
    [...$('months').children].forEach((b, i) => b.setAttribute('aria-checked', i === state.month));
    map.setPaintProperty('streets', 'line-color', colourExpr());
    drawSky(); sunLine(); card();
  }

  map.on('click', e => {
    const pad = 7, box = [[e.point.x - pad, e.point.y - pad], [e.point.x + pad, e.point.y + pad]];
    const f = map.queryRenderedFeatures(box, { layers: ['streets'] })[0];
    if (!f) return;
    state.pick = { ...f.properties, lng: e.lngLat.lng, lat: e.lngLat.lat };
    map.getSource('pick').setData({ type: 'Feature', geometry: f.geometry, properties: {} });
    card();
    $('card').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  map.on('mousemove', 'streets', () => map.getCanvas().style.cursor = 'pointer');
  map.on('mouseleave', 'streets', () => map.getCanvas().style.cursor = '');

  $('months').innerHTML = SHORT.map((m, i) => `<button role="radio" aria-label="${MONTHS[i]}" data-m="${i}">${m[0]}</button>`).join('');
  $('months').onclick = e => { const m = e.target.dataset.m; if (m !== undefined) { state.month = +m; stop(); draw(); } };
  $('base').onclick = e => {
    const b = e.target.dataset.base; if (!b) return;
    state.base = b;
    [...$('base').children].forEach(x => x.setAttribute('aria-checked', x.dataset.base === b));
    map.setLayoutProperty('sat', 'visibility', b === 'sat' ? 'visible' : 'none');
    map.setLayoutProperty('base', 'visibility', b === 'sat' ? 'none' : 'visible');
    map.setLayoutProperty('labels', 'visibility', b === 'sat' ? 'none' : 'visible');
  };
  function stop() { if (state.playing) { clearInterval(state.playing); state.playing = null; $('play').innerHTML = '&#9654;'; } }
  $('play').onclick = () => {
    if (state.playing) return stop();
    $('play').innerHTML = '&#10073;&#10073;';
    state.playing = setInterval(() => { state.month = (state.month + 1) % 12; draw(); }, 1200);
  };

  // Search areas and main roads, all in the browser.
  const fly = (lng, lat, z) => map.flyTo({ center: [lng, lat], zoom: z || 15.2, duration: 1200 });
  $('q').oninput = () => {
    const q = $('q').value.trim().toLowerCase();
    if (q.length < 2) { $('hits').hidden = true; return; }
    const starts = [], has = [];
    for (const p of places) {
      const n = p[0].toLowerCase(), i = n.indexOf(q);
      if (i === 0) starts.push(p); else if (i > 0) has.push(p);
      if (starts.length >= 8) break;
    }
    const hits = starts.concat(has).sort((a, b) => (a[3] === 'area' ? 0 : 1) - (b[3] === 'area' ? 0 : 1)).slice(0, 8);
    $('hits').innerHTML = hits.map(p => `<li data-lng="${p[1]}" data-lat="${p[2]}" data-kind="${p[3]}">${p[0]}<small>${p[3]}</small></li>`).join('') ||
      '<li>Nothing by that name. Try a neighbourhood, like Jayanagar.</li>';
    $('hits').hidden = false;
  };
  $('hits').onclick = e => {
    const li = e.target.closest('li[data-lng]'); if (!li) return;
    fly(+li.dataset.lng, +li.dataset.lat, li.dataset.kind === 'area' ? 14.6 : 15.4);
    $('hits').hidden = true; $('q').value = li.firstChild.textContent; $('q').blur();
  };
  $('q').onkeydown = e => { if (e.key === 'Enter') { const li = $('hits').querySelector('li[data-lng]'); if (li) li.click(); } };
  $('lists').onclick = e => { const b = e.target.closest('button[data-lng]'); if (b) fly(+b.dataset.lng, +b.dataset.lat, 15); };
  $('locate').onclick = () => navigator.geolocation && navigator.geolocation.getCurrentPosition(pos => {
    const { longitude: lng, latitude: lat } = pos.coords;
    if (lng > CITY.bounds[0][0] && lng < CITY.bounds[1][0] && lat > CITY.bounds[0][1] && lat < CITY.bounds[1][1]) fly(lng, lat, 16);
    else $('sunline').innerHTML = '<b>You seem to be outside Bengaluru.</b><small>More cities are on the way. For now, search for a Bengaluru area above.</small>';
  });

  lists(); draw();
  window.shade = { state, map, draw };
})();
