/* India shade map: Bengaluru. By Neha Naveen. */
(async function () {
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const SHORT = MONTHS.map(m => m.slice(0, 3));
  const HOURS = ['9 am', 'noon', '4 pm'];
  const HEX = '0123456789abcdef';
  const RAMP = [[0, [249, 217, 73]], [7, [143, 207, 122]], [15, [27, 120, 55]]];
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
        dark: { type: 'raster', tileSize: 256, maxzoom: 16, tiles: [esri('Canvas/World_Dark_Gray_Base')] },
        labels: { type: 'raster', tileSize: 256, maxzoom: 16, tiles: [esri('Canvas/World_Dark_Gray_Reference')] },
        sat: { type: 'raster', tileSize: 256, maxzoom: 19, tiles: [esri('World_Imagery')] } },
      layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#0e1612' } },
        { id: 'dark', type: 'raster', source: 'dark' },
        { id: 'sat', type: 'raster', source: 'sat', layout: { visibility: 'none' } }] }
  });
  const ready = new Promise(r => map.once('load', r));
  ready.then(() => { const el = document.querySelector('.maplibregl-ctrl-attrib'); if (el && innerWidth <= 760) { el.classList.remove('maplibregl-compact-show'); el.removeAttribute('open'); } });   // listen now: the data may arrive after the map has loaded
  map.touchZoomRotate.disableRotation();
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  map.addControl(new maplibregl.AttributionControl({ compact: true,
    customAttribution: 'Esri, Maxar, Earthstar Geographics, HERE, Garmin · © OpenStreetMap contributors · Meta and WRI canopy height' }));

  let city, places = [];
  try {
    city = await fetch('data/bengaluru.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error('no data'); return r.json(); });
  } catch (e) {
    $('sunline').innerHTML = '<b>The street scores are being worked out.</b><small>Check back in a little while.</small>';
    return;
  }
  fetch(`data/bengaluru_places.json?v=${city.updated}-${city.pieces}`).then(r => r.json()).then(p => { places = p; }).catch(() => {});
  $('stats').textContent = `${city.pieces.toLocaleString('en-IN')} street pieces, ${city.km.toLocaleString('en-IN')} km of streets. ` +
    `${city.tree_cover}% of street edges have a tree overhead. Updated ${city.updated}.`;

  const slot = () => state.month * 3 + state.hour;
  const pct = ch => Math.round(HEX.indexOf(ch) / 15 * 20) * 5;          // nearest 5%
  const colour = v => {                                                   // v from 0 to 15
    const [a, b] = v <= 7 ? [RAMP[0], RAMP[1]] : [RAMP[1], RAMP[2]];
    const t = (v - a[0]) / (b[0] - a[0]);
    return `rgb(${a[1].map((c, i) => Math.round(c + (b[1][i] - c) * t)).join(',')})`;
  };
  const shadeExpr = () => ['index-of', ['slice', ['get', 's'], slot(), slot() + 1], HEX];
  const colourExpr = () => ['interpolate', ['linear'], shadeExpr(), 0, '#f9d949', 7, '#8fcf7a', 15, '#1b7837'];
  const compass = b => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.floor(((b + 22.5) % 360) / 45)];

  await ready;
  map.addSource('streets', { type: 'vector', 
    // The build stamp in the address makes browsers fetch fresh tiles after every rebuild.
    url: 'pmtiles://' + new URL(`data/bengaluru.pmtiles?v=${city.updated}-${city.pieces}`, location.href).href });
  const cls = (a, b, c, d) => ['match', ['get', 'c'], 0, a, 1, b, 2, c, d];
  const width = extra => ['interpolate', ['exponential', 1.6], ['zoom'],
    10, ['+', cls(1.6, 1.1, 0.7, 0.7), extra], 13, ['+', cls(3, 2.4, 1.8, 1.2), extra],
    16, ['+', cls(9, 7, 6, 4.5), extra], 18, ['+', cls(22, 18, 15, 11), extra]];
  map.addLayer({ id: 'casing', type: 'line', source: 'streets', 'source-layer': 'streets', layout: { 'line-cap': 'round', 'line-join': 'round', visibility: 'none' },
    paint: { 'line-color': 'rgba(0,0,0,.55)', 'line-width': width(2) } });
  map.addLayer({ id: 'streets', type: 'line', source: 'streets', 'source-layer': 'streets', layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': colourExpr(), 'line-width': width(0), 'line-opacity': 0.95 } });
  map.addSource('pick', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'pick', type: 'line', source: 'pick', layout: { 'line-cap': 'round' },
    paint: { 'line-color': '#fff', 'line-width': width(5), 'line-opacity': 0.9, 'line-gap-width': 0 } }, 'streets');
  map.addLayer({ id: 'labels', type: 'raster', source: 'labels' });

  function sunLine() {
    const [el, az] = city.sun[slot()], dir = compass(az), when = `${MONTHS[state.month]}, ${HOURS[state.hour]}`;
    const how = el >= 80 ? 'almost straight overhead, so only a tree right above you gives shade'
      : el >= 60 ? `high, a little to the ${dir}, so shadows are short`
      : el >= 45 ? `partway up in the ${dir}, so trees on the ${dir} side of a street shade part of it`
      : `low in the ${dir}, so trees on the ${dir} side of a street throw long shadows across it`;
    $('sunline').innerHTML = `<b>${when}:</b> the sun is ${Math.round(el)}° up, ${how}.` +
      `<small>Across Bengaluru, ${Math.round(city.mean[slot()])}% of street edges are in tree shade, and ${Math.round(city.no_shade[slot()])}% of streets have almost none.</small>`;
  }

  function card() {
    const p = state.pick;
    $('card').hidden = !p;
    if (!p) return;
    const s = p.s, now = pct(s[slot()]);
    let grid = '<div class="yeargrid"><span></span>' + SHORT.map(m => `<span class="m">${m[0]}</span>`).join('');
    HOURS.forEach((h, hi) => {
      grid += `<span>${h}</span>` + SHORT.map((m, mi) => {
        const ch = s[mi * 3 + hi];
        return `<div class="c${mi === state.month && hi === state.hour ? ' on' : ''}" style="background:${colour(HEX.indexOf(ch))}" title="${MONTHS[mi]}, ${h}: about ${pct(ch)}%"></div>`;
      }).join('');
    });
    const ll = `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;
    $('card').innerHTML = `<button class="close" id="close" aria-label="Close">&times;</button><h2>${p.n || 'Unnamed street'}</h2>` +
      `<p class="note">This stretch of the street</p>` +
      `<p class="big">${now}%<small>in tree shade, ${MONTHS[state.month]} at ${HOURS[state.hour]}</small></p>` +
      grid + '</div><p class="note">Its whole year: yellow is open sun, green is shade.</p>' +
      `<div class="facts"><div><b>${p.t}%</b><span>has a tree overhead</span></div><div><b>${p.r}%</b><span>of Bengaluru streets are less shady at noon</span></div></div>` +
      `<div class="btns"><a target="_blank" rel="noopener" href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${ll}">See it in Street View</a>` +
      `<a class="ghost" target="_blank" rel="noopener" href="https://earth.google.com/web/@${ll},900a,350d,35y,0h,50t,0r">Google Earth</a></div>`;
    $('close').onclick = () => { state.pick = null; map.getSource('pick').setData({ type: 'FeatureCollection', features: [] }); card(); };
  }

  function lists() {
    const row = s => `<li><button data-lng="${s.lng}" data-lat="${s.lat}"><b>${s.name}</b><span>${s.noon}% shade</span></button></li>`;
    $('lists').innerHTML = `<h3>Shadiest long streets (noon, across the year)</h3><ol class="streets">${city.shadiest.slice(0, 6).map(row).join('')}</ol>` +
      `<h3>Barest long streets</h3><ol class="streets">${city.barest.slice(0, 6).map(row).join('')}</ol>`;
  }

  function draw() {
    [...$('months').children].forEach((b, i) => b.setAttribute('aria-checked', i === state.month));
    [...$('hours').children].forEach((b, i) => b.setAttribute('aria-checked', i === state.hour));
    map.setPaintProperty('streets', 'line-color', colourExpr());
    sunLine(); card();
  }

  map.on('click', e => {
    const pad = 7, box = [[e.point.x - pad, e.point.y - pad], [e.point.x + pad, e.point.y + pad]];
    const f = map.queryRenderedFeatures(box, { layers: ['streets'] })[0];
    if (!f) return;
    const coords = f.geometry.type === 'LineString' ? f.geometry.coordinates : f.geometry.coordinates[0];
    let len = 0;
    for (let i = 1; i < coords.length; i++) {
      const dx = (coords[i][0] - coords[i - 1][0]) * 108400, dy = (coords[i][1] - coords[i - 1][1]) * 110600;
      len += Math.hypot(dx, dy);
    }
    state.pick = { ...f.properties, lng: e.lngLat.lng, lat: e.lngLat.lat, len };
    map.getSource('pick').setData({ type: 'Feature', geometry: f.geometry, properties: {} });
    card();
    if (window.innerWidth <= 760) $('card').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  map.on('mousemove', 'streets', () => map.getCanvas().style.cursor = 'pointer');
  map.on('mouseleave', 'streets', () => map.getCanvas().style.cursor = '');

  $('months').innerHTML = SHORT.map((m, i) => `<button role="radio" aria-label="${MONTHS[i]}" data-m="${i}">${m[0]}</button>`).join('');
  $('months').onclick = e => { const m = e.target.dataset.m; if (m !== undefined) { state.month = +m; stop(); draw(); } };
  $('hours').innerHTML = HOURS.map((h, i) => `<button role="radio" data-h="${i}">${h}</button>`).join('');
  $('hours').onclick = e => { const h = e.target.dataset.h; if (h !== undefined) { state.hour = +h; draw(); } };
  $('base').onclick = e => {
    const b = e.target.dataset.base; if (!b) return;
    state.base = b;
    [...$('base').children].forEach(x => x.setAttribute('aria-checked', x.dataset.base === b));
    map.setLayoutProperty('sat', 'visibility', b === 'sat' ? 'visible' : 'none');
    map.setLayoutProperty('dark', 'visibility', b === 'sat' ? 'none' : 'visible');
    map.setLayoutProperty('labels', 'visibility', b === 'sat' ? 'none' : 'visible');
    map.setLayoutProperty('casing', 'visibility', b === 'sat' ? 'visible' : 'none');
    map.setPaintProperty('streets', 'line-opacity', b === 'sat' ? 0.8 : 0.95);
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
      '<li>Nothing found. Try a neighbourhood name.</li>';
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
    else $('sunline').innerHTML = '<b>You seem to be outside Bengaluru.</b><small>Other cities are coming. For now, search for a Bengaluru area above.</small>';
  });

  lists(); draw();
  window.shade = { state, map, draw };
})();
