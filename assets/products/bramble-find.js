/* Bramble's rental search: a real map, made-up homes, and the checks Bramble adds to each one. */
(function () {
  'use strict';
  const { esc, plural } = Kit, money = n => Kit.money(n, Number(n) % 1 !== 0), L = BrambleLogic, MAP = window.BRAMBLE_MAP;
  const icon = name => {
    const paths = {
      heart:'M20.5 5.5a5.6 5.6 0 0 0-8.5.6 5.6 5.6 0 0 0-8.5-.6C-1 10 5 16 12 21c7-5 13-11 8.5-15.5Z',
      work:'M3 7h18v13H3zM8 7V4h8v3M3 12q9 4 18 0M12 12v4',
      center:'M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM12 2v5M12 17v5M2 12h5M17 12h5',
      bed:'M2 18V6M22 18v-7Q22 9 20 9h-9v6M2 15h20M8 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
      bath:'M2 12h20M4 12v2q0 5 5 5h6q5 0 5-5v-2M6 12V5q0-4 4-2l2 2M10 7l4-4M7 19l-1 2M17 19l1 2',
      size:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6M8 16l8-8',
      rotate:'M5 15c-6-2-4-8 7-8s14 6 4 9l-4 1m3-4-4 4 4 3',
      arrow:'M4 12h16m-6-6 6 6-6 6',
      sort:'M8 20V4L4 8M16 4v16l4-4',
      pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z'
    };
    return `<svg class="symbol" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
  };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const trace = (list, shut) => {
    const p = new Path2D();
    for (const raw of list) { let x = 0, y = 0; for (let i = 0; i < raw.length; i += 2) { x += raw[i]; y += raw[i + 1]; if (i) p.lineTo(x, y); else p.moveTo(x, y); } if (shut) p.closePath(); }
    return p;
  };
  const land = { water: trace(MAP.water.flat(), true), green: trace(MAP.green.flat(), true), roads: [MAP.r0, MAP.r1, MAP.r2, MAP.r3].map(r => trace(r)) };
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

  /* A map you can drag, pinch and zoom. Pins are real buttons laid over the drawing. */
  const makeMap = (box, { onPin, onTap }) => {
    box.innerHTML = `<canvas class="map" tabindex="0" role="img" aria-label="Map of the Jupiter, Florida area. Use the arrow keys to move and plus or minus to zoom."></canvas><div class="pins"></div>
      <div class="zoom"><button type="button" data-act="fit" aria-label="Show all results on map" title="Fit all homes">${icon("center")}</button><button type="button" data-zoom="1.6" aria-label="Zoom in">+</button><button type="button" data-zoom="0.625" aria-label="Zoom out">−</button></div>
      <small class="credit">Map © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>, <a href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noopener">Overture Maps</a></small>`;
    const canvas = box.querySelector('canvas'), pinBox = box.querySelector('.pins'), g = canvas.getContext('2d');
    let w = 0, h = 0, at = { x: 1850, y: 2150, k: 0.17 }, homes = [], extra = [], chosen = null, frame = 0, fly = 0, live = false, bounds = null;
    const spot = p => [(p.x - at.x) * at.k + w / 2, (p.y - at.y) * at.k + h / 2];
    // Retain the true geographic point. Move only its label, then draw a leader back to it.
    const place = () => {
      const marks = Array.from(pinBox.children, b => {
        const [x, y] = spot(b.spot);
        return { b, x, y, width: b.offsetWidth, height: b.offsetHeight };
      });
      const floor = h - box.querySelector('.credit').offsetHeight - 6;
      const used = [{ left: w - 61, right: w, top: 0, bottom: 148 }];
      for (const {b,x,y,width,height} of marks) {
        b.style.visibility = 'hidden';
        if (x < 0 || y < 0 || x > w || y > h) continue;
        const origin = clamp(x - width / 2, 5, w - width - 5);
        const base = clamp(y - height, 6, floor - height);
        let best = null, score = Infinity;
        const lefts = [origin, ...used.flatMap(r => [r.left - width - 6, r.right + 6])];
        const tops = [base, ...used.flatMap(r => [r.top - height - 6, r.bottom + 6])];
        for (const left of lefts) for (const top of tops) {
          const right = left + width, bottom = top + height;
          if (left < 4 || top < 4 || right > w - 4 || bottom > floor) continue;
          const cost = (left - origin) ** 2 + (top - base) ** 2;
          if (cost >= score || used.some(r => left < r.right + 4 && right > r.left - 4 && top < r.bottom + 4 && bottom > r.top - 4)) continue;
          score = cost;
          best = { left, top, right, bottom };
        }
        if (!best) continue;
        used.push(best);
        const dx = x - (best.left + width / 2), dy = y - best.bottom;
        b.style.transform = `translate(${Math.round(best.left)}px,${Math.round(best.top)}px)`;
        b.style.visibility = '';
        b.style.setProperty('--lead', Math.hypot(dx,dy) > 7 ? Math.hypot(dx,dy)+'px' : '0px');
        b.style.setProperty('--angle', Math.atan2(dy,dx)+'rad');
      }
    };
    const paint = () => {
      frame = 0; if (!w) return; const d = canvas.width / w, k = at.k;
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#faf4eb'; g.fillRect(0, 0, canvas.width, canvas.height);
      g.setTransform(k * d, 0, 0, k * d, (w / 2 - at.x * k) * d, (h / 2 - at.y * k) * d);
      g.fillStyle = '#d5e4cd'; g.fill(land.green, 'evenodd'); g.fillStyle = '#bddedc'; g.fill(land.water, 'evenodd');
      g.lineJoin = g.lineCap = 'round';
      const big = clamp(k / 0.17, 1, 7), road = (i, px, color) => { g.strokeStyle = color; g.lineWidth = px / k; g.stroke(land.roads[i]); };
      if (k > 0.28) { road(3, 0.8 * big, '#d8d6cb'); road(3, 0.55 * big, '#fff'); }
      road(2, 1 * big, k > 0.28 ? '#cfccbf' : '#dedbd0'); if (k > 0.28) road(2, 0.75 * big, '#fff');
      road(1, 1.7 * big, '#cbc7b8'); road(1, 1.2 * big, '#fff'); road(0, 2.4 * big, '#d9a441'); road(0, 1.6 * big, '#fbdc8f');
      g.setTransform(d, 0, 0, d, 0, 0); g.textAlign = 'center'; g.font = '600 13px "DM Sans",system-ui,sans-serif'; g.lineWidth = 4; g.strokeStyle = '#ffffffd9'; g.fillStyle = '#544354';
      for (const [name, [x, y]] of Object.entries(MAP.towns)) { const [a, b] = spot({ x, y }); g.strokeText(name, a, b); g.fillText(name, a, b); }
      const sea = spot({ x: 3020, y: 1900 }); g.font = 'italic 500 14px Fraunces,Georgia,serif'; g.fillStyle = '#346361'; g.fillText('Atlantic Ocean', sea[0], sea[1]);
      place();
    };
    const ask = () => { if (!frame) frame = requestAnimationFrame(paint); };
    const least = () => Math.max(w / (MAP.box[2] - MAP.box[0]), h / (MAP.box[3] - MAP.box[1]));
    const move = (x, y, k) => { k = clamp(k, least(), 2.4); at = { k, x: clamp(x, MAP.box[0] + w / 2 / k, MAP.box[2] - w / 2 / k), y: clamp(y, MAP.box[1] + h / 2 / k, MAP.box[3] - h / 2 / k) }; ask(); };
    const zoom = (f, px = w / 2, py = h / 2) => { const k = clamp(at.k * f, least(), 2.4), x = at.x + (px - w / 2) / at.k, y = at.y + (py - h / 2) / at.k; move(x - (px - w / 2) / k, y - (py - h / 2) / k, k); };
    const glide = (x, y, k) => {
      const a = at, id = ++fly; if (calm || !w) return move(x, y, k); const t0 = performance.now();
      const step = t => { if (id !== fly) return; const p = Math.min(1, (t - t0) / 420), e = 1 - Math.pow(1 - p, 3); move(a.x + (x - a.x) * e, a.y + (y - a.y) * e, a.k * Math.pow(k / a.k, e)); if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    };
    const fit = (list, quick) => {
      list = list.filter(h => !h.unplaced);
      if (!list.length || !w) return; const xs = list.map(p => p.x), ys = list.map(p => p.y), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys);
      const k = Math.min((w - 110) / Math.max(400, b - a), (h - 120) / Math.max(400, d - c), 0.6); (quick ? move : glide)((a + b) / 2, (c + d) / 2 - 14 / k, k);
    };
    const pins = () => {
      const had = document.activeElement && pinBox.contains(document.activeElement) && document.activeElement.dataset.id;
      pinBox.replaceChildren(...homes.map(m => { const b = document.createElement('button'); b.type = 'button'; b.className = 'pin' + (m.id === chosen ? ' on' : '') + (m.saved ? ' saved' : '') + (m.mine ? ' mine' : ''); b.dataset.id = m.id; if (m.id === chosen) b.setAttribute('aria-current', 'true'); b.spot = m; b.innerHTML = `<b>${m.saved ? '♥ ' : ''}${money(m.rent)}</b>`; b.setAttribute('aria-label', m.name + ', ' + money(m.rent) + ' a month'); return b; }),
        ...extra.map(m => { const s = document.createElement('span'); s.className = 'work'; s.spot = m; s.innerHTML = '<b>Work</b>'; return s; }));
      if (had) { const b = pinBox.querySelector('[data-id="' + CSS.escape(had) + '"]'); if (b) b.focus({ preventScroll: true }); }
      place();
    };
    pinBox.addEventListener('click', e => { const b = e.target.closest('.pin'); if (b) onPin(b.dataset.id); });
    box.querySelector('.zoom').addEventListener('click', e => { const f = +e.target.dataset.zoom; if (f) glide(at.x, at.y, clamp(at.k * f, least(), 2.4)); });
    canvas.addEventListener('keydown', e => {
      const s = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] }[e.key], z = { '+': 1.4, '=': 1.4, '-': 1 / 1.4 }[e.key];
      if (s) { e.preventDefault(); move(at.x + s[0] / at.k, at.y + s[1] / at.k, at.k); } if (z) { e.preventDefault(); zoom(z); }
    });
    /* The wheel scrolls the page until the visitor has clicked the map. */
    canvas.addEventListener('wheel', e => { if (!live && !e.ctrlKey) return; e.preventDefault(); fly++; const r = canvas.getBoundingClientRect(); zoom(Math.exp(-clamp(e.deltaY, -120, 120) * 0.0025), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    box.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') live = false; });
    const fingers = new Map(); let far = 0, gap = 0;
    canvas.addEventListener('pointerdown', e => { live = true; fly++; canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 1) far = 0; gap = 0; });
    canvas.addEventListener('pointermove', e => {
      const was = fingers.get(e.pointerId); if (!was) return; const now = [e.clientX, e.clientY]; far += Math.hypot(now[0] - was[0], now[1] - was[1]); fingers.set(e.pointerId, now);
      if (fingers.size === 1) { if (far > 3) move(at.x - (now[0] - was[0]) / at.k, at.y - (now[1] - was[1]) / at.k, at.k); return; }
      const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), r = canvas.getBoundingClientRect(); if (gap) zoom(d / gap, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); gap = d;
    });
    const lift = e => { const one = fingers.size === 1; if (!fingers.delete(e.pointerId)) return; gap = 0; if (one && far < 6 && e.type === 'pointerup') { const r = canvas.getBoundingClientRect(); onTap({ x: at.x + (e.clientX - r.left - w / 2) / at.k, y: at.y + (e.clientY - r.top - h / 2) / at.k }); } };
    canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
    const size = () => {
      const r = box.getBoundingClientRect(); if (!r.width || (r.width === w && r.height === h)) return; const first = !w; w = r.width; h = r.height; const d = Math.min(2, devicePixelRatio || 1);
      canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); if (first && bounds) fit(bounds, true); else move(at.x, at.y, at.k); if (frame) { cancelAnimationFrame(frame); } paint();
    };
    const watch = new ResizeObserver(size); watch.observe(box);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(ask);
    return {
      show(list, work, on) { homes = list.filter(h => !h.unplaced); extra = work ? [work] : []; chosen = on; if (!bounds) bounds = list; if (!w) size(); pins(); },
      fit: list => fit(list), focus(p) { glide(p.x, p.y, Math.max(at.k, 0.34)); }, center: () => ({ x: at.x, y: at.y }), stop() { watch.disconnect(); fly++; if (frame) cancelAnimationFrame(frame); }
    };
  };

  /* Look around a room: a 360 photo drawn on the inside of a ball. */
  const makeLook = (box, src, name) => {
    box.innerHTML = `<canvas class="look" tabindex="0" role="img" aria-label="360 view of ${esc(name)}. Drag, or use the arrow keys, to look around."></canvas><span class="hint">Drag to look around</span>`;
    const canvas = box.querySelector('canvas'), gl = canvas.getContext('webgl'), hint = box.querySelector('.hint'); let yaw = 0.6, pitch = -0.08, dead = false, drag = null, spin = !calm, last = 0;
    if (!gl) { box.innerHTML = '<p class="note">This browser can’t show the 360 view. The photos still work.</p>'; return { stop() {} }; }
    const make = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, make(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(prog, make(gl.FRAGMENT_SHADER, 'precision highp float;varying vec2 v;uniform sampler2D t;uniform vec3 c;void main(){vec3 d=normalize(vec3(v.x*c.z*.85,v.y*.85,1.));float a=cos(c.y),b=sin(c.y);d=vec3(d.x,d.y*a+d.z*b,d.z*a-d.y*b);float y=atan(d.x,d.z)+c.x;gl_FragColor=texture2D(t,vec2(fract(y/6.2831853+.5),acos(clamp(d.y,-1.,1.))/3.1415927));}'));
    gl.linkProgram(prog); gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
    const cam = gl.getUniformLocation(prog, 'c'); let ready = false;
    const paint = t => {
      if (dead) return; const d = Math.min(2, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
      if (spin && last) yaw += Math.min(50, t - last) * 0.00012; last = t; gl.uniform3f(cam, yaw, pitch, w / Math.max(1, h)); gl.drawArrays(gl.TRIANGLES, 0, 3); if (spin) requestAnimationFrame(paint); else last = 0;
    };
    const redraw = () => { if (ready && !spin) requestAnimationFrame(paint); };
    const halt = () => { spin = false; hint.hidden = true; };
    const img = new Image(); img.onload = () => { if (dead) return; gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); ready = true; requestAnimationFrame(paint); }; img.src = src;
    canvas.addEventListener('pointerdown', e => { halt(); drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if (!drag) return; const f = 1.7 / canvas.clientHeight; yaw -= (e.clientX - drag[0]) * f; pitch = clamp(pitch + (e.clientY - drag[1]) * f, -1.2, 1.2); drag = [e.clientX, e.clientY]; redraw(); });
    for (const k of ['pointerup', 'pointercancel']) canvas.addEventListener(k, () => { drag = null; });
    canvas.addEventListener('keydown', e => { const s = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key]; if (!s) return; e.preventDefault(); halt(); yaw += s[0]; pitch = clamp(pitch + s[1], -1.2, 1.2); redraw(); });
    return { stop() { dead = true; const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext(); } };
  };

  const pic = (name, alt, lazy) => `<img src="/assets/products/homes/${name}.webp" width="900" height="600" alt="${esc(alt)}"${lazy ? ' loading="lazy"' : ''}>`;
  /*
   * get() returns the saved state. keep() saves it. got(home) starts the move-in plan. check(home) opens the payment check.
   */
  window.BrambleFind = ({ view, get, keep, undo, got, check, ask }) => {
    let map = null, look = null, open = null, shot = 0, panel = 'list', mode = null, spot = null, asked = false, voice = null, scroll = 0, way = null, pause = 0;
    let fromSaved = false, releaseSwitch, listingDraft = null;
    const all = () => Homes.concat(get().mine).map(h => ({ ...h, saved: get().saved.includes(h.id) }));
    let sort = 'featured';
    const shown = () => {
      const homes = all(), selected = homes.filter(h => L.matches(h, get().filter));
      const featured = h => h.mine ? -1 : h.id === 'duplex' ? 0 : h.id === 'loft' ? 1 : 2;
      const value = { featured, rent: h => h.rent, cost: L.upfront, work: h => h.unplaced || !get().work ? Infinity : L.miles(h, get().work) }[sort];
      return selected.sort((a,b) => value(a) - value(b));
    };
    const find = id => all().find(h => h.id === id);
    const away = h => { const w = get().work; return h.unplaced ? "Off map" : w ? L.miles(h, w).toFixed(1) + '\u00a0mi to\u00a0work' : ''; };
    const rooms = h => (h.beds ? plural(h.beds, 'bed') : 'Studio') + (h.baths ? ' · ' + plural(h.baths, 'bath') : '') + (h.size ? ' · ' + h.size.toLocaleString('en-US') + '\u00a0sq\u00a0ft' : '');
    const heart = h => `<button type="button" class="heart" data-act="save" data-id="${esc(h.id)}" data-key="save-${esc(h.id)}" aria-pressed="${h.saved}" aria-label="Save ${esc(h.name)}">${icon("heart")}</button>`;
    const quiet = () => { clearTimeout(pause); if (voice) { voice.pause(); voice = null; } if (look) { look.stop(); look = null; } };

    const card = h => {
      const odd = L.inspect(h, all()).length, rest = L.leftover(get().cash, h);
      const specs = [['bed', h.beds ? plural(h.beds, 'bed') : 'Studio'], ['bath', h.baths && plural(h.baths, 'bath')], ['size', h.size && h.size.toLocaleString('en-US') + ' ft²']];
      return `<li class="listing" data-id="${esc(h.id)}">
        <button type="button" class="open" data-act="open" data-id="${esc(h.id)}" data-key="open-${esc(h.id)}">
          <span class="cover">${h.photos ? pic(h.photos[0][0], '', true) : '<span class="blank">' + icon('pin') + 'Your listing</span>'}
          ${odd ? '<strong class="flag">Check listing first</strong>' : h.look ? '<span class="photo-tag">' + icon('rotate') + '360°</span>' : ''}</span>
          <span class="text">
            <span class="card-price"><b class="price">${money(h.rent)}<small> /mo</small></b>${icon('arrow')}</span>
            <strong>${esc(h.name)}</strong>
            <span class="sub">${[h.town, away(h)].filter(Boolean).map(esc).join(' · ')}</span>
            <span class="specs">${specs.filter(x => x[1]).map(([k,v]) => `<span>${icon(k)}${v}</span>`).join('')}</span>
            <span class="total">${money(L.upfront(h))} to move in${odd ? '<b class="late">Verify first</b>' : rest == null ? '' : `<b class="${rest < 0 ? 'late' : 'positive'}">${rest < 0 ? amount(rest) + ' short' : amount(rest) + ' left'}</b>`}</span>
          </span>
        </button>${heart(h)}
      </li>`;
    };
    const list = () => {
      const some = shown(), kept = get().saved.filter(find).length;
      const pool = all(), budget = get().cash;
      const count = Kit.validAmount(budget) ? some.filter(h => L.leftover(budget, h) >= 0 && !L.inspect(h, pool).length).length : null;
      return `<div class="row head">
          <h2>${plural(some.length, 'home')}</h2>
          <button type="button" class="link" data-act="compare" data-key="compare" ${kept ? '' : 'hidden'}>Compare ${kept} saved</button>
          <label class="sort">${icon('sort')}<select id="sort" data-key="sort" aria-label="Sort homes">
            ${[['featured','Featured'],['rent','Lowest rent'],['cost','Move-in cost'],['work','Nearest work']].map(([k,t])=>`<option value="${k}" ${sort === k ? 'selected' : ''}>${t}</option>`).join('')}
          </select></label></div>
        ${some.length && count != null ? `<p class="fit-count" role="status"><b>${count} of ${some.length}</b> within your ${amount(budget)} move-in budget. Flagged listings excluded.</p>` : ''}
        ${some.length ? `<ul class="homes">${some.map(card).join('')}</ul>` : '<p style="margin:12px 0">No homes match these filters.</p><button type="button" class="btn quiet" data-act="clear">Clear filters</button>'}
        <button type="button" class="add" data-act="mine" data-key="mine">${listingDraft ? 'Continue your unfinished listing' : '+ Add a home on the map'}</button>`;
    };
    const stage = h => {
      if (!h.photos) return '';
      return `<div class="stagebox">${shot === 'look' ? '' : '<button class="expand" data-act="expand" type="button" aria-label="View large photos">⤢ &nbsp; Photos</button>'}<div class="shot" id="shot">${shot === 'look' ? '' : pic(h.photos[shot][0], h.photos[shot][1])}</div>${shot === 'look' || h.photos.length < 2 ? '' : `<button type="button" class="turn prev" data-act="prev" aria-label="Previous photo">‹</button><button type="button" class="turn next" data-act="next" data-key="next" aria-label="Next photo">›</button>`}</div>
        <div class="thumbs">${h.photos.map((p, i) => `<button type="button" data-act="shot" data-n="${i}" data-key="shot-${i}" aria-pressed="${shot === i}" aria-label="${esc(p[1])}">${pic(p[0], '')}</button>`).join('')}${h.look ? `<button type="button" class="around" data-act="look" data-key="look" aria-pressed="${shot === 'look'}">360°<span>Look around</span></button>` : ''}</div>`;
    };
    const enlarge = () => {
      const h = find(open);
      if (!h?.photos) return;
      let current = Number(shot) || 0;
      const modal = document.createElement('dialog');
      modal.id = 'roomViewer';
      modal.setAttribute('aria-label', h.name + ' photos');
      modal.innerHTML = `<div class="row"><h2>${esc(h.name)}</h2><button type="button" data-close>Close ×</button></div>
        <figure><img alt=""><figcaption aria-live="polite"></figcaption></figure>
        <div class="photo-step"><button type="button" data-photo-step="-1">← Previous</button><button type="button" data-photo-step="1">Next →</button></div>`;
      const turn = delta => {
        current = (current + delta + h.photos.length) % h.photos.length;
        const [src, title] = h.photos[current], image = modal.querySelector('img');
        image.src = '/assets/products/homes/' + src + '.webp';
        image.alt = title;
        modal.querySelector('figcaption').textContent = title + ' · ' + (current + 1) + ' of ' + h.photos.length;
      };
      modal.addEventListener('click', e => {
        if (e.target.hasAttribute('data-close')) modal.close();
        if (e.target.dataset.photoStep) turn(+e.target.dataset.photoStep);
      });
      modal.addEventListener('keydown', e => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); turn(e.key === 'ArrowRight' ? 1 : -1); }
      });
      let start;
      modal.querySelector('figure').addEventListener('touchstart', e => { start = e.touches.length === 1 ? e.touches[0].clientX : null; }, {passive:true});
      modal.querySelector('figure').addEventListener('touchend', e => {
        const dx = e.changedTouches[0].clientX - start;
        if (start != null && Math.abs(dx) > 50) turn(dx < 0 ? 1 : -1);
        start = null;
      });
      modal.addEventListener('close', () => modal.remove(), {once:true});
      document.body.append(modal);
      turn(0);
      modal.showModal();
    };
    const talk = h => !asked || !h.reply ? '' : `<div class="talk"><p class="you">Hi, is this still available? When could I see it?</p><div class="them"><small>${esc(h.by)}${h.voicemail ? ' left a voicemail' : ''}</small>${h.voicemail ? `<button type="button" class="btn quiet" data-act="voice" data-key="voice" id="voice">${voice ? 'Stop' : 'Play voicemail'}</button>` : ''}<p>${esc(h.reply)}</p></div>${h.voicemail ? '<button type="button" class="btn" data-act="check" data-key="check">Check it before you pay</button>' : ''}</div>`;
    const detail = h => {
      const odd = L.inspect(h, all());
      return `<div class="row head"><button type="button" class="link" data-act="back" data-key="back">← ${fromSaved ? 'Saved homes' : 'All homes'}</button>${heart(h)}</div>${stage(h)}
        <div class="row" style="margin-top:14px"><b class="price big">${money(h.rent)}<small> a month</small></b><span class="sub">${esc([h.town, away(h)].filter(Boolean).join(' · '))}</span></div><h2>${esc(h.name)}</h2><p class="sub">${rooms(h)}${h.pets == null ? ' · Ask about pets' : h.pets ? ' · Pets OK' : ' · No pets'}</p>${h.about ? `<p style="margin-top:8px">${esc(h.about)}</p>` : ''}
        ${odd.length ? `<div class="mismatch" style="margin:14px 0 0"><b>Slow down on this one.</b>${odd.map(o => `<br>${esc(o.text)}`).join('')}</div>` : ''}
        <dl class="cost"><dt>First month</dt><dd>${money(h.rent)}</dd><dt>Deposit</dt><dd>${money(h.deposit)}</dd>${h.fee ? `<dt>Application fee</dt><dd>${money(h.fee)}</dd>` : ''}${h.moving ? `<dt>Other move-in costs</dt><dd>${money(h.moving)}</dd>` : ''}<dt><b>To move in</b></dt><dd><b>${money(L.upfront(h))}</b></dd>${h.recurring ? `<dt>Monthly with extras</dt><dd>${money(L.monthly(h))}</dd>` : ''}</dl>
        <div class="cash"><label for="cash">Cash you have to move in ($)</label><input id="cash" type="number" min="0" step="any" inputmode="decimal" autocomplete="off" value="${esc(get().cash)}" data-key="cash" aria-describedby="cashAnswer"><p id="cashAnswer" role="status">${afford(h)}</p></div><div id="ways">${ways(h)}</div>
        ${talk(h)}<div class="acts" id="acts">${h.mine ? `<button type="button" class="btn" data-act="check" data-key="check">Check it before you pay</button>` : asked ? '' : '<button type="button" class="btn quiet" data-act="ask" data-key="ask">Preview a reply</button>'}
        ${h.voicemail ? '' : '<button type="button" class="btn" data-act="got" data-key="got">Plan this move</button>'}${h.mine ? '<button type="button" class="link" data-act="editHome">Edit home</button><button type="button" class="link" data-act="drop" data-key="drop">Remove</button>' : ''}</div>`;
    };
    const amount = n => money(Math.abs(n), n % 1 !== 0);
    /* A listing with warning signs never reads as good news, however affordable it is. */
    const afford = h => {
      const n = L.leftover(get().cash, h); if (n == null) return '';
      return (n > 0 ? `You’d have ${amount(n)} left.` : n < 0 ? `You’re ${amount(n)} short.` : 'Your cash covers it, with nothing left.') + (L.inspect(h, all()).length ? ' Check this listing before you pay anything.' : '');
    };
    const request = (h, s) => `Hi, I’d like to rent ${h.name}. Could I pay ${s.now ? amount(s.now) + ' of the deposit when I move in and the other ' + amount(s.later) : 'the ' + amount(s.later) + ' deposit'} with next month’s rent? I’m happy to put it in the lease. Thank you.`;
    const saveBy = gap => { const n = L.weeks(gap, get().weekly); return n == null ? '' : n > 104 ? 'That would take more than two years.' : `That takes ${plural(n, 'week')}, until about ${Kit.addDays(new Date(), n * 7).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}.`; };
    /* What a visitor could do when the cash falls short. All closed at first, and one open at a time. A suspicious listing gets no help paying for it. */
    const ways = h => {
      const cash = get().cash, n = L.leftover(cash, h); if (n == null || n >= 0) return '';
      const s = L.split(cash, h), fit = L.within(cash, h, shown(), all()), odd = L.inspect(h, all()).length, row = (id, title, body) => `<details name="way" data-way="${id}"${way === id ? ' open' : ''}><summary>${title}</summary><div>${body}</div></details>`;
      const out = [
        s && !odd && row('split', 'Ask to pay part of the deposit later', `<p>Pay ${s.now ? amount(s.now) + ' of the deposit now and ' + amount(s.later) : 'the ' + amount(s.later) + ' deposit'} with next month’s rent. That month would cost ${amount(s.next)}.</p><blockquote>${esc(request(h, s))}</blockquote><button type="button" class="btn quiet" data-act="copySplit" data-key="copySplit">Copy message</button><p class="sub">They can say no. If they agree, get it in writing before you pay.</p>`),
        !odd && row('save', `Save the ${amount(n)} first`, `<div class="cash"><label for="weekly">You can save each week ($)</label><input id="weekly" type="number" min="0" step="any" inputmode="decimal" autocomplete="off" value="${esc(get().weekly)}" data-key="weekly" aria-describedby="weekAnswer"><p id="weekAnswer" role="status">${saveBy(-n)}</p></div><p class="sub">Someone else could rent it before then.</p>`),
        fit.length && row('homes', `See ${plural(fit.length, 'home')} your cash covers`, `<ul>${fit.map(f => `<li><button type="button" class="link" data-act="open" data-id="${esc(f.id)}">${esc(f.name)}</button><span class="sub">${money(f.rent)} a month · ${f.beds ? plural(f.beds, 'bed') : 'Studio'}${f.pets === false ? ' · No pets' : ''} · ${amount(L.leftover(cash, f))} left</span></li>`).join('')}</ul>`)
      ].filter(Boolean);
      return out.length ? `<h3>${odd ? 'Look at these instead' : 'Ways to make it work'}</h3>${out.join('')}` : '';
    };
    /* The options wait for a pause in typing before they first appear, then stay in step with the amount. */
    const paintWays = () => {
      clearTimeout(pause); const paint = () => { const box = document.getElementById('ways'), h = open && find(open); if (box && h) box.innerHTML = ways(h); }, box = document.getElementById('ways');
      if (box.innerHTML || !ways(find(open))) paint(); else pause = setTimeout(paint, 700);
    };
    const gap = (h, cash = get().cash) => { const n = L.leftover(cash, h); return n == null ? '' : `<span class="gap">${n > 0 ? amount(n) + ' left' : n < 0 ? amount(n) + ' short' : 'Nothing left'}</span>`; };
    const chart = (some, cash = get().cash, example = false) => {
      const budget = L.leftover(cash, {});
      const ceiling = Math.max(1, budget || 0, ...some.map(L.upfront));
      return some.map(h => {
        const total = L.upfront(h), rest = L.leftover(cash, h);
        const home = example ? `<strong>${esc(h.name)}</strong>`
          : `<button type="button" class="link" data-act="open" data-id="${esc(h.id)}">${esc(h.name)}</button>${heart(h)}`;
        return `<article class="budget-row${L.inspect(h, all()).length ? ' flagged' : ''}${rest !== null && rest < 0 ? ' short' : ''}">
          <div class="row compare-heading">${h.photos ? pic(h.photos[0][0], '') : ''}${home}</div>
          <div class="row"><strong>${amount(total)} to move in</strong>${gap(h, cash)}</div>
          <div class="cost-track" aria-hidden="true"><span style="width:${100 * total / ceiling}%"></span>${budget == null ? '' : `<i style="left:${100 * budget / ceiling}%"></i>`}</div>
          <span class="sub">${money(h.rent)} rent · ${money(h.deposit)} deposit · ${money(h.fee)} fees${h.moving ? " · " + money(h.moving) + " other" : ""}</span>
          ${rest < 0 && !L.inspect(h, all()).length && L.weeks(-rest, example ? weeklyInput.value : get().weekly) ? `<p class="saving-time">Save the gap in ${plural(L.weeks(-rest, example ? weeklyInput.value : get().weekly), 'week')} at this pace.</p>` : ''}
          ${example ? `<button type="button" class="link" aria-label="Open ${esc(h.name)}" data-preview="${h.id}">Open home →</button>` : ''}
          ${L.inspect(h, example ? Homes : all()).length ? '<b class="late">Check this listing before you pay anything.</b>' : ''}
        </article>`;
      }).join('');
    };
    // Edits are a sandbox until the visitor chooses to bring these numbers along.
    const demo = document.getElementById("sampleComparison");
    const launch = document.getElementById("compareSample");
    const cashInput = demo.querySelector("#sampleCash");
    const weeklyInput = demo.querySelector('#sampleWeekly');
    const pair = ["duplex", "loft"].map(id => Homes.find(h => h.id === id));
    const carry = demo.querySelector('#useBudget');
    const renderPair = () => {
      Kit.fieldIssue(weeklyInput, weeklyInput.validity.badInput || (weeklyInput.value && !Kit.validAmount(weeklyInput.value, 0.01)) ? 'Use a positive amount with up to two decimals.' : '');
      Kit.fieldIssue(cashInput, cashInput.validity.badInput || (cashInput.value && !Kit.validAmount(cashInput.value)) ? 'Use a nonnegative amount with up to two decimals.' : '');
      demo.querySelector(".sample-costs").innerHTML = chart(pair, cashInput.value, true);
      demo.querySelectorAll('[data-preview]').forEach(btn => {
        btn.disabled = carry.checked && (!Kit.validAmount(cashInput.value) || weeklyInput.validity.badInput ||
          (weeklyInput.value !== '' && !Kit.validAmount(weeklyInput.value, 0.01)));
      });
    };
    launch.hidden = false;
    launch.addEventListener("click", () => {
      cashInput.value = "4000"; weeklyInput.value = "50";
      carry.checked = !Kit.validAmount(get().cash) && !Kit.validAmount(get().weekly);
      renderPair(); demo.showModal(); demo.scrollTop = 0;
    });
    carry.addEventListener('change', renderPair);
    cashInput.addEventListener("input", renderPair);
    weeklyInput.addEventListener('input', renderPair);
    demo.addEventListener('click', event => {
      const target = event.target.closest('[data-preview]');
      if (!target) return;
      demo.close();
      if (!map) document.getElementById('tab-find').click();
      if (carry.checked) {
        get().cash = cashInput.value; get().weekly = weeklyInput.value;
        keep(); bar();
      }
      panel = 'list';
      fromSaved = false;
      show(target.dataset.preview);
      view.querySelector('.panel').scrollIntoView({ block:'start', behavior:'instant' });
    });
    const compare = () => {
      const some = get().saved.map(find).filter(Boolean), low = f => Math.min(...some.map(f)), row = (name, f, val) => `<tr><th scope="row">${name}</th>${some.map(h => `<td${val && some.length > 1 && Number.isFinite(val(h)) && val(h) === low(val) ? ' class="best"' : ''}>${f(h)}</td>`).join('')}</tr>`, w = get().work;
      return `<div class="row head"><button type="button" class="link" data-act="back" data-key="back">← All homes</button></div><h2>Saved homes</h2>${some.length ? `<div class="cash">
          <label for="savedCash">Move-in budget ($)</label>
          <input id="savedCash" type="number" min="0" step="any" inputmode="decimal" value="${esc(get().cash)}" placeholder="Enter cash available">
          <p class="sub">The marker shows your budget. Compare what you’d pay up front.</p>
        </div>
        <div class="budget-list" aria-live="polite">${chart(some)}</div><h3>Side by side</h3><div class="scroll" tabindex="0" role="region" aria-label="Saved homes compared"><table class="versus"><thead><tr><td></td>${some.map(h => `<th scope="col"><button type="button" class="link" data-act="open" data-id="${esc(h.id)}">${esc(h.name)}</button></th>`).join('')}</tr></thead><tbody>
        ${row('Rent', h => money(h.rent), h => h.rent)}${row('Monthly with extras', h => money(L.monthly(h)), L.monthly)}${row('Deposit', h => money(h.deposit))}${row('Fees & other costs', h => money(+h.fee + (+h.moving || 0)))}${row('To move in', h => money(L.upfront(h)) + gap(h), L.upfront)}${w ? row('To work', h => h.unplaced ? 'Off map' : L.miles(h, w).toFixed(1) + ' mi', h => h.unplaced ? Infinity : L.miles(h, w)) : ''}${row('Bedrooms', h => h.beds || 'Studio')}${row('Size', h => h.size ? h.size.toLocaleString('en-US') + '\u00a0sq\u00a0ft' : 'Not given')}${row('Pets', h => h.pets == null ? 'Ask' : h.pets ? 'Yes' : 'No')}${row('Heads-up', h => L.inspect(h, all()).length ? '<b class="late">Check first</b>' : 'Not verified')}</tbody></table></div><p class="sub" style="margin-top:10px">Green marks the lowest number in each highlighted row. Distances are straight lines from the work pin.</p>` : '<p style="margin-top:8px">Tap a heart to save a home, and it shows up here.</p>'}`;
    };
    const form = () => {
      const dollars = (name, title, initial = '', min = 0) => `<label>${title} ($)<input name="${name}" type="number" min="${min}" max="99999.99" step="0.01" value="${initial}" inputmode="decimal" required></label>`;
      return `<div class="row head"><button type="button" class="link" data-act="back" data-key="back">← All homes</button></div>
        <h2>${listingDraft?.id ? 'Edit home' : 'Add a home'}</h2>
        ${listingDraft?.id === get().listing?.id && listingDraft?.id ? '<p class="note">Your plan keeps the original numbers. Edit its budget separately to reflect a new quote.</p>' : ''}
        <p class="sub">${spot.unplaced ? 'This home will appear in Saved without a map pin.' : 'Your map pin is set.'} The numbers and nickname stay in this browser. Use a nickname instead of a full address.</p>
        <form id="found" class="fields">
          <label class="wide">Home nickname<input name="name" required pattern=".*\\S.*" maxlength="50" data-key="f-name" placeholder="e.g. Oak Street upstairs"></label>
          ${dollars('rent', 'Monthly rent', '', 0.01)}${dollars('deposit', 'Deposit')}
          ${dollars('fee', 'Application fees', 0)}${dollars('moving', 'Other upfront costs', 0)}
          ${dollars('recurring', 'Monthly extras', 0)}
          <label>Bedrooms<input name="beds" type="number" min="0" max="9" value="1" inputmode="numeric" required></label>
          <label class="wide">Pet policy<select name="pets"><option value="">Ask first</option><option value="yes">Pets allowed</option><option value="no">No pets</option></select></label>
          <p class="wide sub">Include moving expenses and any extra rent due at signing in upfront costs. Monthly extras such as utilities only affect the monthly estimate.</p>
          <div class="wide row"><button class="btn">Save home</button><button type="button" class="link" data-act="discardListing">Discard listing</button></div>
        </form>`;
    };

    // Preview the other half of a listing without changing selection, focus or map zoom.
    const preview = target => {
      if (panel !== 'list' || !map) return;
      const source = target?.closest?.('.listing, .pin');
      const id = source?.dataset.id;
      const match = el => el.classList.toggle('linked', el.dataset.id === id);
      view.querySelectorAll('.listing, .pin').forEach(match);
      if (source?.matches('.pin')) {
        const row = view.querySelector('.listing.linked'), box = view.querySelector('.panel');
        if (!row || box.scrollHeight <= box.clientHeight) return;
        const r = row.getBoundingClientRect(), b = box.getBoundingClientRect();
        if (r.top < b.top || r.bottom > b.bottom) box.scrollTop += r.top - b.top - (b.height - r.height) / 2;
      }
    };
    // Scrolling a focused item into view can fire pointerover on an unrelated row.
    // Only a deliberate move should switch the preview away from keyboard focus.
    view.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch') return;
      const item = event.target.closest('.pin, .listing');
      if (item && !item.classList.contains('linked')) preview(item);
    });
    view.addEventListener('pointerout', event => {
      const item = event.target.closest('.pin, .listing');
      if (item && !item.contains(event.relatedTarget)) preview(document.activeElement);
    });
    view.addEventListener('focusin', event => preview(event.target));
    view.addEventListener('focusout', event => preview(event.relatedTarget));
    const pins = () => {
      if (!map) return;
      const saved = get().saved.map(find).filter(Boolean);
      const active = panel === 'compare' || (panel === 'home' && fromSaved);
      const points = active ? saved : shown();
      if (open && !points.some(h => h.id === open) && find(open)) points.push(find(open));
      map.show(points, get().work, open);
      const button = view.querySelector('[data-act=saved]');
      if (button) {
        button.innerHTML = icon('heart') + 'Saved (' + saved.length + ')';
        button.setAttribute('aria-pressed', String(panel === 'compare'));
      }
    };
    const draw = (key, top) => {
      const box = view.querySelector('.panel'); if (!box) return;
      if (look) { look.stop(); look = null; } const h = open && find(open); if (panel === 'home' && !h) panel = 'list';
      box.dataset.panel = panel;
      Kit.draw(box, panel === 'home' ? detail(h) : panel === 'compare' ? compare() : panel === 'form' ? form() : list(), key); pins(); if (top !== undefined) box.scrollTop = top;
      document.getElementById('addHome').lastChild.textContent = listingDraft ? 'Resume draft' : 'Add a home';
      if (panel === 'form' && listingDraft) {
        const inputs = box.querySelector('#found').elements;
        for (const [key, value] of Object.entries(listingDraft.fields)) inputs[key].value = value;
      }
      const budget = view.querySelector('#searchCash');
      if (budget && document.activeElement !== budget) budget.value = get().cash;
      if (box.contains(document.activeElement)) preview(document.activeElement);
      if (panel === 'home' && shot === 'look') look = makeLook(document.getElementById('shot'), `/assets/products/homes/${h.look}-360.webp`, h.name);
    };
    const show = id => { quiet(); if (panel !== 'home') fromSaved = panel === 'compare'; if (panel === 'list') scroll = view.querySelector('.panel').scrollTop; const h = find(id); if (!h) return; open = id; panel = 'home'; shot = 0; asked = false; way = null; aim(null); draw('back', 0); if (!h.unplaced) map.focus(h); const box = view.querySelector('.panel'), r = box.getBoundingClientRect(); if (!Kit.flags.touring && (innerWidth <= 860 || r.top > innerHeight * 0.6)) box.scrollIntoView({ block: 'start', behavior: 'instant' }); };
    const back = () => {
      if (panel === 'home' && fromSaved) { act.saved(); return; }
      quiet();
      const was = open, wasSaved = panel === 'compare';
      open = null;
      fromSaved = false;
      panel = 'list';
      aim(null);
      draw(was ? 'open-' + was : null, scroll);
      if ((was || wasSaved) && shown().length) map.fit(shown());
      if (wasSaved) view.querySelector('[data-act=saved]').focus({preventScroll:true});
    };
    const aim = m => { mode = m; const b = view.querySelector('.aim'); if (!b) return; b.hidden = !m; view.querySelector('.mapbox').classList.toggle('aiming', !!m); if (m) b.querySelector('span').textContent = m === 'work' ? 'Tap the map where you work.' : 'Tap the map where the place is.'; };
    const land = p => {
      const m = mode; if (!m) return; p = { x: Math.round(p.x), y: Math.round(p.y) }; aim(null);
      if (m === 'work') { get().work = p; keep(); draw(); Kit.say('Work pin set. Distances are straight lines from the pin.'); } else { spot = p; panel = 'form'; draw('f-name', 0); view.querySelector('.panel').scrollIntoView({block:'start',behavior:'instant'}); }
    };
    document.getElementById('addHome').addEventListener('click', () => {
      if (Kit.flags.touring) return;
      if (!map) document.getElementById('tab-find').click();
      quiet(); aim(null); open = null; fromSaved = false;
      spot = listingDraft?.spot || { unplaced: true };
      panel = 'form'; draw('f-name', 0);
      view.querySelector('.panel').scrollIntoView({block:'start',behavior:'instant'});
    });
    const act = {
      editHome() {
        const h = find(open);
        if (!h?.mine) return;
        const start = () => {
          spot = h.unplaced ? {unplaced:true} : {x:h.x,y:h.y};
          const { name, rent, deposit, fee, beds, moving = 0, recurring = 0, pets } = h;
          listingDraft = { id:h.id, spot, fields:{name, rent, deposit, fee, beds, moving, recurring, pets:pets == null ? '' : pets ? 'yes' : 'no'} };
          panel = 'form'; draw('f-name', 0);
          view.querySelector('.panel').scrollIntoView({block:'start',behavior:'instant'});
        };
        if (listingDraft?.id === open) { panel = 'form'; spot = listingDraft.spot; draw('f-name',0); return; }
        if (listingDraft) ask({ title:'Discard your unfinished listing?', text:'Editing another home will replace the current draft.', keep:'Keep draft', replace:'Discard draft' }, start);
        else start();
      },
      fit() { map.fit(panel === 'compare' ? get().saved.map(find).filter(Boolean) : shown()); },
      // Both views stay mounted, including map zoom, current photo and unsaved text.
      jump(b) {
        const target = document.getElementById(b.getAttribute("aria-controls"));
        target.scrollIntoView({ block: "start", behavior: "instant" });
      },
      expand: enlarge,
      saved() {
        if (panel === 'list') scroll = view.querySelector('.panel').scrollTop;
        quiet();
        fromSaved = false;
        open = null;
        aim(null);
        panel = 'compare';
        draw('back', 0);
        map.fit(get().saved.map(find).filter(Boolean));
        view.querySelector('.panel').scrollIntoView({block: innerWidth <= 860 ? 'start' : 'nearest'});
      },
      open: b => show(b.dataset.id), back, compare() { act.saved(); }, discardListing() {
        const clear = () => { listingDraft = null; back(); };
        if (!listingDraft) return clear();
        ask({ title:'Discard listing?', text:'The unfinished listing will be lost.', keep:'Keep editing', replace:'Discard listing' }, clear);
      },
      mine() {
        if (listingDraft) { spot = listingDraft.spot; panel = 'form'; draw('f-name', 0); return; }
        aim('mine'); view.querySelector('.mapbox').scrollIntoView({ block: 'nearest' }); view.querySelector('.aim button').focus({ preventScroll: true }); },
      save(b) { const s = get(), id = b.dataset.id; s.saved = s.saved.includes(id) ? s.saved.filter(x => x !== id) : s.saved.concat(id); keep(); draw('save-' + id, view.querySelector('.panel').scrollTop); },
      clear() { get().filter = { max: 0, beds: 0, pets: false }; keep(); bar(); draw(); map.fit(shown()); }, shot(b) { shot = +b.dataset.n; draw('shot-' + shot); }, look() { shot = 'look'; draw('look'); },
      next() { shot = (shot + 1) % find(open).photos.length; draw('next'); }, prev() { const n = find(open).photos.length; shot = (shot + n - 1) % n; draw('next'); },
      ask() { asked = true; draw(find(open).voicemail ? 'voice' : 'got'); view.querySelector('.talk').scrollIntoView({ block: 'nearest' }); },
      voice() {
        if (voice) { voice.pause(); voice = null; } else { const a = voice = new Audio('/assets/products/audio/voicemail.mp3'), over = () => { if (voice === a) { voice = null; const b = document.getElementById('voice'); if (b) b.textContent = 'Play voicemail'; } }; a.onended = over; a.play().catch(over); }
        const b = document.getElementById('voice'); if (b) b.textContent = voice ? 'Stop' : 'Play voicemail';
      },
      copySplit() { const h = find(open); Kit.copyAndSay(request(h, L.split(get().cash, h)), 'Message copied.'); },
      got() { const h = find(open); quiet(); got(h); }, check() { const h = find(open); quiet(); check(h, L.inspect(h, all())); },
      drop() {
        const place = get().mine.find(h => h.id === open);
        if (!place) return;
        if (listingDraft?.id === place.id) {
          Kit.say('Save or discard your edits before removing this home.');
          act.editHome(); return;
        }
        ask({ title:'Remove ' + place.name + '?', text:'This removes the place from your list and saved homes. You can undo the removal.', keep:'Keep home', replace:'Remove home' }, () => {
          if (open !== place.id) return;
          const s = get(), id = open, at = s.mine.findIndex(h => h.id === id), heart = s.saved.indexOf(id);
          s.mine = s.mine.filter(h => h.id !== id); s.saved = s.saved.filter(x => x !== id); keep(); open = null; back();
          undo.offer(place.name + ' removed.', () => {
            const now = get(); now.mine.splice(at, 0, place); if (heart >= 0) now.saved.splice(heart, 0, id); keep(); Kit.say(place.name + ' is back.');
            /* Go back to the place, unless the visitor has moved on to something else. */
            if (map && panel === 'list') show(id); else if (map && panel === 'compare') draw('back'); else pins();
          });
          const status = document.querySelector('.undo.on [role=status]');
          if (status) { status.tabIndex = -1; status.focus({ preventScroll:true }); }
        });
      },
      work() { aim('work'); view.querySelector('.mapbox').scrollIntoView({block:'nearest',behavior:'instant'}); view.querySelector('.aim button').focus({ preventScroll: true }); }, center() { land(map.center()); }, cancel() { aim(null); }
    };
    const bar = () => { const f = view.querySelector('.filters'); if (!f) return; f.elements.searchCash.value = get().cash; const s = get().filter; f.elements.max.value = s.max; f.elements.beds.value = s.beds; f.elements.pets.checked = s.pets; };
    view.addEventListener('click', e => { const b = e.target.closest('.find [data-act]'); if (b && act[b.dataset.act]) act[b.dataset.act](b); });
    view.addEventListener('change', e => {
      if (e.target.id === 'sort') { sort = e.target.value; draw('sort', 0); return; }
      if (e.target.id === 'searchCash') return;
      const f = e.target.closest('.filters'); if (!f) return; get().filter = { max: +f.elements.max.value, beds: +f.elements.beds.value, pets: f.elements.pets.checked }; keep(); quiet(); open = null; panel = 'list'; draw(null, 0); if (shown().length) map.fit(shown()); });
    view.addEventListener('input', e => {
      if (e.target.form?.id === 'found') {
        document.getElementById('addHome').lastChild.textContent = 'Resume draft';
        listingDraft = { id:listingDraft?.id, spot, fields: Object.fromEntries(new FormData(e.target.form)) };
        return;
      }
      const id = e.target.id, h = open && find(open);
      if (['cash','savedCash','weekly','searchCash'].includes(id)) {
        const invalid = e.target.validity.badInput || (e.target.value !== '' && !Kit.validAmount(e.target.value));
        Kit.fieldIssue(e.target, invalid ? 'Use a nonnegative amount with up to two decimals. Previous budget kept.' : '');
        if (invalid) {
          if (id === 'cash') {
            clearTimeout(pause);
            document.getElementById('cashAnswer').textContent = '';
            document.getElementById('ways').replaceChildren();
          }
          if (id === 'weekly') document.getElementById('weekAnswer').textContent = '';
          return;
        }
      }
      if (id === 'searchCash') {
        get().cash = e.target.value; keep();
        if (panel !== 'form') draw();
      }
      if (id === 'cash' || id === 'savedCash') view.querySelector('#searchCash').value = e.target.value;
      if (id === 'savedCash') {
        get().cash = e.target.value;
        keep();
        const updated = document.createElement('template');
        updated.innerHTML = compare();
        for (const selector of ['.budget-list', '.versus']) {
          view.querySelector(selector).replaceChildren(...updated.content.querySelector(selector).childNodes);
        }
      }
      if (id === 'cash') { get().cash = e.target.value; keep(); document.getElementById('cashAnswer').textContent = afford(h); paintWays(); }
      if (id === 'weekly') { get().weekly = e.target.value; keep(); document.getElementById('weekAnswer').textContent = saveBy(-L.leftover(get().cash, h)); }
    });
    view.addEventListener('focusout', e => {
      const t = e.target;
      if (['cash','savedCash','weekly','searchCash'].includes(t.id) && t.getAttribute('aria-invalid') === 'true') {
        t.value = get()[t.id === 'weekly' ? 'weekly' : 'cash'];
        if (t.isConnected) {
          t.dispatchEvent(new Event('input', { bubbles:true }));
          Kit.say('Previous amount restored.');
        }
      }
    });
    view.addEventListener('toggle', e => { const id = e.target.dataset.way; if (!id || !e.target.isConnected) return; if (e.target.open) way = id; else if (way === id) way = null; }, true);
    view.addEventListener('submit', e => {
      if (e.target.classList.contains('filters')) e.preventDefault(); if (e.target.id !== 'found') return; e.preventDefault(); const f = e.target.elements, n = k => Math.max(0, Number(f[k].value) || 0), s = get(), name = f.name.value.trim(); if (!name) return;
      const editing = listingDraft?.id, index = s.mine.findIndex(h => h.id === editing);
      const h = { id: editing || 'm' + Date.now().toString(36), mine: true, name, rent: n('rent'), deposit: n('deposit'), fee: n('fee'), moving: n('moving'), recurring: n('recurring'),
        beds: Math.round(n('beds')), pets: f.pets.value === '' ? null : f.pets.value === 'yes', ...spot };
      listingDraft = null;
      if (index >= 0) {
        if (s.mine[index].moveIn) h.moveIn = s.mine[index].moveIn;
        s.mine[index] = h;
      }
      else { s.mine.push(h); s.saved.push(h.id); }
      s.filter = { max: 0, beds: 0, pets: false }; keep(); bar(); panel = 'list'; draw(); show(h.id);
      Kit.say(index >= 0 ? 'Home updated.' : h.unplaced ? 'Added to Saved.' : 'Added to your map.');
    });
    document.addEventListener('demohold', () => { if (!voice) return; voice.pause(); voice = null; const b = document.getElementById('voice'); if (b) b.textContent = 'Play voicemail'; });
    const opt = (v, t) => `<option value="${v}">${t}</option>`;
    return {
      draw() {
        quiet(); if (map) map.stop();
        releaseSwitch?.();
        view.innerHTML = `<div class="find">
          <form class="filters">
            <label class="budget-label">Move-in budget ($)<input type="number" id="searchCash" inputmode="decimal" step="0.01" min="0" placeholder="Any amount" autocomplete="off"></label>
            <label>Monthly rent<select name="max">${opt(0, 'Any rent')}${[1500, 1800, 2000, 2250, 2500, 3000, 3500, 4500].map(n => opt(n, 'Up to ' + money(n))).join('')}</select></label>
            <label>Bedrooms<select name="beds">${opt(0, 'Any')}${[1, 2, 3, 4].map(n => opt(n, n + '+ beds')).join('')}</select></label>
            <label class="tickbox"><input type="checkbox" name="pets">Pets OK</label>
            <button type="button" class="btn quiet" data-act="work" data-key="work">${icon('work')}Set work</button>
            <button type="button" class="btn quiet" data-act="saved">Saved</button>
          </form>
          <nav class="map-switch" aria-label="Rental views">
            <button type="button" data-act="jump" data-jump="list" aria-controls="rentalList">List</button>
            <button type="button" data-act="jump" data-jump="map" aria-controls="rentalMap">Map</button>
          </nav>
          <div class="panel" id="rentalList"></div>
          <div class="mapbox" id="rentalMap"><div class="mapin"></div><div class="aim" role="status" hidden><span></span><button type="button" class="link" data-act="center">Use the middle of the map</button><button type="button" class="link" data-act="cancel">Cancel</button></div></div>
        </div>`;
        const nav = view.querySelector(".map-switch");
        const mapBox = view.querySelector(".mapbox");
        const current = () => {
          const below = mapBox.getBoundingClientRect().top < innerHeight * 0.5;
          nav.querySelectorAll("button").forEach((b,i) => {
            if (!!i === below) b.setAttribute("aria-current", "location");
            else b.removeAttribute("aria-current");
          });
        };
        const observer = new IntersectionObserver(current, {threshold:[0,0.5,1]});
        observer.observe(view.querySelector(".mapbox"));
        current();
        releaseSwitch = () => observer.disconnect();
        map = makeMap(view.querySelector('.mapin'), { onPin: show, onTap: land }); bar(); draw();
      },
      draft: () => listingDraft,
      setDraft(draft) { listingDraft = draft; sort = 'featured'; },
      leave() { releaseSwitch?.(); quiet(); if (map) { map.stop(); map = null; } mode = null; }, home() { fromSaved = false; open = null; panel = 'list'; shot = 0; asked = false; scroll = 0; }
    };
  };
})();
