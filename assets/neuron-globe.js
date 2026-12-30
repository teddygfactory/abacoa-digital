// The homepage network. Every neuron is a real link; this file draws the cells
// around those links, carries signals to the centre, and lets visitors drag it.
(() => {
  const root = document.documentElement;
  const globe = document.getElementById('globe');
  if (!globe) return;
  const canvas = globe.querySelector('canvas');
  const links = [...globe.querySelectorAll('.neuron')];
  const caption = document.getElementById('globeCaption');
  const motion = document.getElementById('motionToggle');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const SIZE = .405;            // globe radius as a share of the canvas
  const PAD = 1.2;              // the drawing extends past the globe so no branch is cut off
  const CAMERA = 4.2;           // distance used for perspective
  const HOME = { yaw: 0, pitch: -.08 };

  // The markup gives each neuron a flat position; add depth so the globe has a front and back.
  const DEPTH = [0, .42, .5, .3, .52, .4, .5, .3, .5];
  const cells = links.map((link, i) => {
    const x = (parseFloat(link.style.getPropertyValue('--x')) / 100 - .5) / SIZE;
    const y = (.5 - parseFloat(link.style.getPropertyValue('--y')) / 100) / SIZE;
    return { x, y, z: DEPTH[i] || 0 };
  });

  let paused = reduced.matches, visible = true, active = 0, raf = 0, last = 0, time = 0;
  let yaw = HOME.yaw, pitch = HOME.pitch, spinYaw = 0, spinPitch = 0, drag = null, moved = 0;
  let width = 1, height = 1;
  const power = links.map(() => 0);
  const pointer = { x: 0, y: 0 };
  const network = createNetwork(canvas, cells);

  function project(p) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const x = p.x * cy + p.z * sy, z0 = p.z * cy - p.x * sy;
    const y = p.y * cp - z0 * sp, z = p.y * sp + z0 * cp;
    const scale = CAMERA / (CAMERA - z);
    return { x: (.5 + x * SIZE * scale) * width, y: (.5 - y * SIZE * scale) * height, z };
  }
  function placeLinks() {
    links.forEach((link, i) => {
      const p = project(cells[i]);
      // Keep every label inside the globe so none is cut off on a phone.
      const half = link.offsetWidth / 2;
      const x = Math.max(half - 6, Math.min(width - half + 6, p.x));
      link.style.transform = `translate(${x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,var(--lift))`;
      if (!i) return;
      const front = Math.max(0, Math.min(1, (p.z + .7) / .9));
      link.style.opacity = (.35 + .65 * front).toFixed(2);
      link.style.zIndex = p.z > 0 ? 2 : 1;
    });
  }
  function draw() {
    if (!network) return;
    placeLinks();
    network.render({ yaw, pitch, time, power, light: root.dataset.theme === 'light' });
  }
  function resize() {
    const rect = globe.getBoundingClientRect();
    width = Math.max(1, rect.width); height = Math.max(1, rect.height);
    network?.resize(width, height);
    draw();
  }

  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    const step = Math.min(50, now - last) / 1000; last = now;
    let settling = false;
    links.forEach((_, i) => {
      const target = i === active && active ? 1 : 0;
      power[i] += (target - power[i]) * Math.min(1, step * 7);
      if (Math.abs(target - power[i]) > .01) settling = true;
    });
    if (!paused) time += step;
    if (drag) { yaw += spinYaw; pitch += spinPitch; spinYaw = spinPitch = 0; settling = true; }
    else {
      // Sway gently, and hold still while someone is choosing a neuron.
      const hold = active || globe.matches(':hover');
      const goalYaw = HOME.yaw + (paused ? 0 : Math.sin(time * .32) * .2 * (hold ? 0 : 1)) + pointer.x * .16;
      const goalPitch = HOME.pitch + (paused ? 0 : Math.sin(time * .23) * .07 * (hold ? 0 : 1)) + pointer.y * .1;
      const ease = Math.min(1, step * 1.8);
      yaw += (goalYaw - yaw) * ease; pitch += (goalPitch - pitch) * ease;
      if (Math.abs(goalYaw - yaw) + Math.abs(goalPitch - pitch) > .002) settling = true;
    }
    draw();
    if (!paused || settling) raf = requestAnimationFrame(frame);
  }
  function wake() {
    if (raf || !network || !visible || document.hidden) return;
    last = performance.now(); raf = requestAnimationFrame(frame);
  }

  function describe(index) {
    active = index;
    caption.classList.toggle("has-topic", index > 0);
    links.forEach((link, i) => link.classList.toggle('is-active', i === index && i > 0));
    const link = links[index], go = caption.querySelector('a');
    caption.querySelector('strong').textContent = link.dataset.title;
    caption.querySelector('p').textContent = link.dataset.copy;
    go.href = link.getAttribute('href');
    go.textContent = link.dataset.go + ' →';
    wake();
  }
  links.forEach((link, index) => {
    link.draggable = false;
    link.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch' && !drag) describe(index); });
    link.addEventListener('focus', () => describe(index));
    // A drag that ends on a neuron should not open it.
    link.addEventListener('click', event => { if (event.detail && moved > 8) event.preventDefault(); });
  });

  globe.addEventListener('pointerdown', event => {
    moved = 0;
    if (event.button) return;
    drag = { x: event.clientX, y: event.clientY, id: event.pointerId };
  });
  window.addEventListener('pointermove', event => {
    if (drag && event.pointerId === drag.id) {
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      moved += Math.abs(dx) + Math.abs(dy);
      drag.x = event.clientX; drag.y = event.clientY;
      if (moved > 8) {
        globe.classList.add('is-dragging');
        spinYaw += dx / width * 3;
        if (event.pointerType !== 'touch') spinPitch += -dy / height * 2;
        wake();
      }
    }
  }, { passive: true });
  function release() {
    if (!drag) return;
    drag = null; globe.classList.remove('is-dragging');
    yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); // return home the short way round
    wake();
  }
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  globe.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || drag || paused) return;
    const rect = globe.getBoundingClientRect();
    pointer.x = (event.clientX - rect.left) / rect.width - .5;
    pointer.y = (event.clientY - rect.top) / rect.height - .5;
  });
  globe.addEventListener('pointerleave', () => { pointer.x = pointer.y = 0; });
  // Keep the selected destination while the pointer travels into its caption.
  globe.closest('.globe-shell').addEventListener('pointerleave', () => {
    if (!drag && !caption.contains(document.activeElement)) describe(Math.max(0, links.indexOf(document.activeElement)));
  });

  function syncMotion() {
    root.classList.toggle('motion-paused', paused);
    if (motion) {
      motion.textContent = paused ? '▶ Enable motion' : 'Ⅱ Pause motion';
      motion.setAttribute('aria-pressed', String(paused));
    }
    if (paused) document.querySelectorAll('video').forEach(video => video.pause());
    wake();
  }
  motion?.addEventListener('click', () => { paused = !paused; syncMotion(); });
  reduced.addEventListener('change', () => { paused = reduced.matches; syncMotion(); });
  if (!reduced.matches) root.classList.add('motion-ready');
  syncMotion();
  if (!network) return; // The links keep their flat positions when WebGL is unavailable.

  globe.classList.add('is-ready');
  new ResizeObserver(resize).observe(globe);
  new IntersectionObserver(entries => { visible = entries[0].isIntersecting; wake(); }).observe(globe);
  document.addEventListener('visibilitychange', wake);
  document.addEventListener('abacoa-theme-change', draw);
  document.fonts?.ready.then(draw);
  resize(); wake();

  function createNetwork(canvas, cells) {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' });
    if (!gl) return null;

    // A fixed seed keeps the same shape on every visit.
    let seed = 7;
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const spread = amount => (rand() - .5) * amount;
    const ribbon = [], dots = [];
    const add = (a, b, s) => ({ x: a.x + b.x * s, y: a.y + b.y * s, z: a.z + b.z * s });
    const unit = v => { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
    const CORNERS = [[0, -1], [0, 1], [1, -1], [1, -1], [0, 1], [1, 1]];

    // A line is a ribbon that always faces the viewer, so it can taper like a real branch.
    function line(points, region, phase, w0, w1, glow) {
      const n = points.length - 1;
      for (let i = 0; i < n; i++) {
        const a = points[i], b = points[i + 1], t0 = i / n, t1 = (i + 1) / n;
        for (const [end, side] of CORNERS) {
          const t = end ? t1 : t0;
          ribbon.push(a.x, a.y, a.z, b.x, b.y, b.z, end, side, t, phase, region, w0 + (w1 - w0) * t, glow);
        }
      }
    }
    const dot = (p, size, region, glow) => dots.push(p.x, p.y, p.z, size, region, glow);

    function branch(start, direction, length, region, phase, thickness, depth) {
      const points = [start]; let p = start, d = direction;
      for (let i = 0; i < 7; i++) {
        d = unit({ x: d.x + spread(.75), y: d.y + spread(.75), z: d.z + spread(.75) });
        p = add(p, d, length / 7); points.push(p);
      }
      line(points, region, phase, thickness, thickness * .3, .62);
      if (depth) {
        for (const at of [3, 5, 7]) {
          if (rand() < .82) branch(points[at], unit({ x: d.x + spread(1.9), y: d.y + spread(1.9), z: d.z + spread(1.9) }), length * .58, region, phase + .2, thickness * .45, depth - 1);
        }
      } else dot(p, 5 + rand() * 4, region, .8);
    }
    function strand(from, to, region, bow, w0, w1, glow, phase) {
      const side = unit({ x: spread(1), y: spread(1), z: spread(1) }), points = [];
      const wave = 2 + rand() * 2, start = rand() * 6;
      for (let i = 0; i <= 20; i++) {
        const t = i / 20, lift = Math.sin(t * Math.PI) * bow, ripple = Math.sin(t * wave * Math.PI + start) * .022 * Math.sin(t * Math.PI);
        points.push({ x: from.x + (to.x - from.x) * t + side.x * lift + side.y * ripple, y: from.y + (to.y - from.y) * t + side.y * lift - side.x * ripple, z: from.z + (to.z - from.z) * t + side.z * lift + ripple });
      }
      line(points, region, phase, w0, w1, glow);
    }

    // The nine cells and the strands that connect them.
    cells.forEach((cell, region) => {
      const core = region === 0;
      const count = core ? 22 : 11;
      for (let i = 0; i < count; i++) {
        const y = 1 - 2 * (i + .5) / count, a = i * 2.39996, r = Math.sqrt(1 - y * y);
        branch(cell, { x: Math.cos(a) * r, y, z: Math.sin(a) * r }, core ? .34 : .24, region, rand(), core ? 3.2 : 2.7, 2);
      }
      dot(cell, core ? 120 : 62, region, .5);
      dot(cell, core ? 34 : 24, region, 1);
      if (core) return;
      for (let i = 0; i < 4; i++) strand(cell, cells[0], region, .06 + i * .07, i ? 1.3 : 2.8, i ? .8 : 1.8, i ? .55 : 1, rand());
      const next = region === cells.length - 1 ? 1 : region + 1;
      for (let i = 0; i < 2; i++) strand(cell, cells[next], region, .16 + i * .1, 1.3, 1.1, .5, rand());
    });

    // A fine outer web gives the globe its shape.
    const shell = [];
    for (let i = 0; i < 330; i++) {
      const y = 1 - 2 * (i + .5) / 330, a = i * 2.39996, r = Math.sqrt(1 - y * y), s = .98 + spread(.16);
      const p = { x: Math.cos(a) * r * s, y: y * s, z: Math.sin(a) * r * s };
      let region = 1, best = 9;
      for (let j = 1; j < cells.length; j++) {
        const d = (p.x - cells[j].x) ** 2 + (p.y - cells[j].y) ** 2 + (p.z - cells[j].z) ** 2;
        if (d < best) { best = d; region = j; }
      }
      shell.push({ ...p, region });
      dot(p, i % 9 ? 3 + rand() * 3 : 11, region, i % 9 ? .6 : .9);
    }
    shell.forEach((p, i) => {
      shell.map((q, j) => [j, (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2])
        .filter(([j]) => j > i).sort((a, b) => a[1] - b[1]).slice(0, 3)
        .forEach(([j]) => {
          const q = shell[j], m = { x: (p.x + q.x) / 2 * 1.02 + spread(.05), y: (p.y + q.y) / 2 * 1.02 + spread(.05), z: (p.z + q.z) / 2 * 1.02 + spread(.05) };
          line([p, m, q], p.region, rand(), .8, .8, .34);
        });
    });

    const COMMON = `
      precision highp float;
      uniform vec2 uView, uTurn; uniform float uTime, uRatio, uPower[9];
      vec3 turn(vec3 p) {
        float cy = cos(uTurn.x), sy = sin(uTurn.x), cp = cos(uTurn.y), sp = sin(uTurn.y);
        vec3 q = vec3(p.x * cy + p.z * sy, p.y, p.z * cy - p.x * sy);
        return vec3(q.x, q.y * cp - q.z * sp, q.y * sp + q.z * cp);
      }
      vec2 flat2(vec3 p) { return p.xy * ${(SIZE * 2 / PAD).toFixed(4)} * ${CAMERA.toFixed(1)} / (${CAMERA.toFixed(1)} - p.z); }
      float depth(vec3 p) { return smoothstep(-1.15, 1., p.z); }`;
    const lineProgram = build(`${COMMON}
      attribute vec3 aFrom, aTo; attribute vec2 aCorner; attribute vec3 aFlow; attribute vec2 aLook;
      varying float vSide, vT, vPhase, vLight, vPower;
      void main() {
        vec3 a = turn(aFrom), b = turn(aTo); vec3 p = mix(a, b, aCorner.x);
        vec2 dir = (flat2(b) - flat2(a)) * uView; dir = dir / max(length(dir), .0001);
        float power = uPower[int(aFlow.z)];
        float w = (aLook.x * (.55 + .75 * depth(p)) * (1. + power * .55) + .7) * uRatio;
        gl_Position = vec4(flat2(p) + vec2(-dir.y, dir.x) * aCorner.y * w / uView, 0., 1.);
        vSide = aCorner.y; vT = aFlow.x; vPhase = aFlow.y; vPower = power;
        vLight = aLook.y * (.16 + .84 * depth(p));
      }`, `
      precision highp float;
      uniform float uTime; uniform vec3 uBase, uHot; uniform float uGain;
      varying float vSide, vT, vPhase, vLight, vPower;
      void main() {
        float edge = 1. - vSide * vSide;
        // A signal is a bright head with a fading tail that runs along the branch.
        float head = fract(uTime * (.16 + vPower * .3) + vPhase) * 1.5;
        float gap = head - vT;
        float signal = gap > 0. ? exp(-gap * 13.) : exp(gap * 90.);
        float light = vLight * edge * (.5 + vPower * .7);
        float spark = signal * vLight * edge * (.95 + vPower * .9);
        float a = clamp((light + spark) * uGain, 0., 1.);
        gl_FragColor = vec4(mix(uBase, uHot, clamp(signal + vPower * .35, 0., 1.)) * a, a);
      }`);
    const dotProgram = build(`${COMMON}
      attribute vec3 aAt; attribute vec3 aLook; varying float vLight, vPower;
      void main() {
        vec3 p = turn(aAt); vPower = uPower[int(aLook.y)];
        float beat = 1. + .07 * sin(uTime * 1.6 + aLook.y * 1.7);
        gl_Position = vec4(flat2(p), 0., 1.);
        gl_PointSize = aLook.x * uRatio * (.6 + .6 * depth(p)) * beat * (1. + vPower * .6) * clamp(uView.x / uRatio / 560., .62, 1.2);
        vLight = aLook.z * (.2 + .8 * depth(p));
      }`, `
      precision highp float;
      uniform vec3 uBase, uHot; uniform float uGain; varying float vLight, vPower;
      void main() {
        float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard;
        float halo = pow(1. - r, 2.4), centre = smoothstep(.34, .12, r);
        float a = clamp((halo * .75 + centre * .8) * vLight * (1. + vPower * .5) * uGain, 0., 1.);
        gl_FragColor = vec4(mix(uBase, uHot, clamp(centre + vPower * .3, 0., 1.)) * a, a);
      }`);
    if (!lineProgram || !dotProgram) return null;
    const lineData = buffer(ribbon), dotData = buffer(dots);
    const LINE_LAYOUT = [['aFrom', 3], ['aTo', 3], ['aCorner', 2], ['aFlow', 3], ['aLook', 2]];
    const DOT_LAYOUT = [['aAt', 3], ['aLook', 3]];
    let ratio = 1;

    function build(vertex, fragment) {
      const program = gl.createProgram();
      for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
    }
    function buffer(values) {
      const id = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, id); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(values), gl.STATIC_DRAW);
      return { id, length: values.length };
    }
    function pass(program, data, layout, mode, state) {
      const stride = layout.reduce((sum, [, size]) => sum + size, 0);
      gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, data.id);
      let offset = 0;
      for (const [name, size] of layout) {
        const at = gl.getAttribLocation(program, name);
        gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride * 4, offset * 4);
        offset += size;
      }
      const at = name => gl.getUniformLocation(program, name);
      gl.uniform2f(at('uView'), canvas.width, canvas.height); gl.uniform2f(at('uTurn'), state.yaw, state.pitch);
      gl.uniform1f(at('uTime'), state.time + 3); gl.uniform1f(at('uRatio'), ratio);
      gl.uniform1fv(at('uPower[0]'), state.power);
      gl.uniform3fv(at('uBase'), state.light ? [.56, .36, .06] : [.86, .66, .27]);
      gl.uniform3fv(at('uHot'), state.light ? [.36, .2, .02] : [1, .95, .76]);
      gl.uniform1f(at('uGain'), state.light ? 1.15 : .92);
      gl.drawArrays(mode, 0, data.length / stride);
    }
    gl.enable(gl.BLEND); gl.clearColor(0, 0, 0, 0);
    return {
      resize(w, h) {
        ratio = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(w * PAD * ratio); canvas.height = Math.round(h * PAD * ratio);
        gl.viewport(0, 0, canvas.width, canvas.height);
      },
      render(state) {
        // Light adds up on the dark theme and behaves like ink on the light one.
        gl.blendFunc(gl.ONE, state.light ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE);
        gl.clear(gl.COLOR_BUFFER_BIT);
        pass(lineProgram, lineData, LINE_LAYOUT, gl.TRIANGLES, state);
        pass(dotProgram, dotData, DOT_LAYOUT, gl.POINTS, state);
      }
    };
  }
})();
