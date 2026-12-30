// The building blocks as one sculpture: each is built from the hero's small blocks, and a changed line rebuilds it.
// Plain WebGL2, no libraries. With reduced motion a form stands still; without WebGL2 the words and files are all there.
(() => {
  const C = { pink: '#f078be', rose: '#a04a80', blue: '#5b9bf0', violet: '#8f83f5', amber: '#e8ab45', teal: '#4fc0bc', green: '#5fc792', white: '#f4f4f8', grey: '#62626f', dark: '#3b3b46', black: '#17171b' };
  // A form is boxes on a coarse grid: x, y, z, width, height, depth, colour. y goes up. The last one drawn wins.
  const person = (x, z, c) => [[x + 2, 7, z + 1, 4, 4, 4, c], [x + 1, 4, z + 1, 6, 2, 4, c], [x, 0, z, 8, 4, 6, c]];
  const TICK = [[0, 5], [1, 4], [2, 3], [3, 2], [4, 3], [5, 4], [6, 5], [7, 6], [8, 7], [9, 8]];
  const FORMS = {
    folder: () => [[0, 0, 0, 22, 15, 1, C.rose], [0, 15, 0, 9, 2, 1, C.rose], [2, 2, 2, 17, 15, 1, C.white], [3, 2, 4, 17, 13, 1, C.grey], [0, 0, 6, 22, 11, 2, C.pink]],
    roles: (n = 2) => { const all = [C.pink, C.violet, C.amber, C.teal], w = n * 10 - 2; return all.slice(0, n).flatMap((c, i) => person(i * 10, i % 2 ? 0 : 3, c)).concat([[-2, -2, -2, w + 4, 1, 13, C.dark]]); },
    workflows: (n = 3, asks = false) => { const cs = n === 3 ? [C.pink, C.violet, C.teal] : [C.pink, C.violet, C.amber, C.teal], out = [];
      cs.forEach((c, i) => out.push([i * 6, 0, 0, 6, 3 + i * 4, 7, i % 2 ? C.dark : C.grey], [i * 6, 3 + i * 4, 0, 6, 2, 7, c])); out.push([2, 6, 2, 3, 3, 3, C.white]);
      if (asks) { const x = (n - 1) * 6, y = 5 + (n - 1) * 4; out.push([x, y, 2, 6, 5, 4, C.amber], [x + 1, y + 5, 3, 1, 3, 1, '#b9812a'], [x + 4, y + 5, 3, 1, 3, 1, '#b9812a'], [x + 1, y + 7, 3, 4, 1, 1, '#b9812a']); } return out; },
    checks: (shield = false) => { const t = TICK.flatMap(([x, y]) => [[x * 2, y * 2 - 4, 4, 2, 5, 3, shield ? C.white : C.green]]); if (!shield) return t; const rows = [], W = [2, 5, 7, 9, 10, 11, 11, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12], inside = (x, y) => y >= 0 && y < 22 && Math.abs(x) <= W[y]; for (let y = 0; y < 22; y++) for (let x = -12; x <= 12; x++) if (inside(x, y)) { const rim = [-1, 0, 1].some((i) => [-1, 0, 1].some((j) => !inside(x + i, y + j))); rows.push([10 + x, y - 6, rim ? 0 : 1, 1, 1, rim ? 5 : 3, rim ? C.teal : C.green]); } return rows.concat(t.map((b) => [b[0] * 0.8 + 2 | 0, b[1] * 0.8 + 1 | 0, 4, 2, 4, 2, C.white])); },
    limits: (open = false) => { const u = open ? 4 : 0, k = '#b9812a'; return [[0, 0, 0, 18, 13, 8, C.amber], [3, 13, 3, 3, 6 + u, 3, k], [12, open ? 17 : 13, 3, 3, open ? 6 : 6, 3, k], [3, 19 + u, 3, 12, 3, 3, k], [8, 5, 7, 2, 5, 1, C.black], [7, 7, 7, 4, 3, 1, C.black]]; },
    standard: (own = false) => { const out = []; for (let i = 0; i < (own ? 4 : 3); i++) { const y = -i * 5, mine = own && i === 3; out.push([0, y, 0, 4, 4, 5, mine ? C.amber : C.green], [6, y, 0, [17, 14, 16, 18][i], 4, 5, mine ? C.amber : C.white]); } return out; },
    numbers: (max = 15) => { const h = [6, 9, 7, 12, 10], out = h.flatMap((v, i) => [[i * 5, 0, 0, 4, Math.min(v, max), 5, C.violet], ...(v > max ? [[i * 5, max, 0, 4, v - max, 5, C.pink]] : [])]); out.push([-2, max > 12 ? 14 : max, 5, 28, 1, 1, C.white], [-2, -2, 0, 28, 1, 6, C.dark]); return out; },
    schedules: () => { const out = []; for (let y = -11; y <= 11; y++) for (let x = -11; x <= 11; x++) { const r = Math.hypot(x, y); if (r < 11.5) out.push([x, y, 0, 1, 1, r > 9 ? 5 : 2, r > 9 ? C.blue : C.dark]); } return out.concat([[0, 0, 2, 1, 7, 2, C.white], [0, 0, 2, 6, 1, 2, C.white], [-1, -1, 2, 3, 3, 3, C.pink]]); },
    extensions: () => [[0, 0, 0, 14, 14, 10, C.grey], [14, 5, 3, 3, 4, 4, C.dark], [19, 3, 1, 7, 8, 8, C.green], [17, 5, 3, 2, 4, 4, C.green], [5, 14, 3, 4, 3, 4, C.dark], [3, 19, 1, 8, 6, 8, C.blue], [5, 17, 3, 4, 2, 4, C.blue], [-12, 3, 1, 7, 8, 8, C.amber], [-5, 5, 3, 2, 4, 4, C.amber], [-3, 5, 3, 3, 4, 4, C.dark]],
    rules: () => { const out = []; for (let y = -11; y <= 11; y++) for (let x = -11; x <= 11; x++) { const r = Math.max(Math.abs(x), Math.abs(y), (Math.abs(x) + Math.abs(y)) * 0.71); if (r < 11.3) out.push([x, y, 0, 1, 1, r > 9.4 ? 5 : 3, r > 9.4 ? C.white : C.pink]); } return out.concat([[-6, -1, 3, 13, 3, 2, C.white]]); },
    board: () => { const col = (x, cards) => [[x, 0, 0, 8, 20, 1, C.dark], ...cards.map((c, i) => [x + 1, 15 - i * 5, 1, 6, 4, 2, c])]; return [...col(0, [C.grey, C.grey, C.grey]), ...col(9, [C.pink, C.violet]), ...col(18, [C.green])]; },
    departments: () => { const small = (x, y, z, a, b) => [[x, y, z, 11, 7, 1, b], [x, y + 7, z, 5, 1, 1, b], [x + 1, y + 1, z + 1, 9, 7, 1, C.white], [x, y, z + 2, 11, 5, 2, a]]; return [...small(6, 10, -2, C.pink, C.rose), ...small(-1, 0, 2, C.blue, '#3a68a8'), ...small(13, 0, 2, C.green, '#3a8562')]; },
    commands: () => [[0, 0, 0, 26, 18, 2, C.dark], [0, 16, 2, 26, 2, 1, C.grey], [3, 11, 2, 2, 2, 2, C.pink], [5, 9, 2, 2, 2, 2, C.pink], [7, 7, 2, 2, 2, 2, C.pink], [5, 5, 2, 2, 2, 2, C.pink], [3, 3, 2, 2, 2, 2, C.pink], [11, 3, 2, 8, 2, 2, C.white]],
    logo: () => { const R = ['...ddddddddd...', '...ddddddddd...', '...ppppppppp...', '...ppwkpwkpp...', '...ppkkpkkpp...', '...ppppppppp...', '...ppppppppp...', '....ddddddd....', '......ddd......', '...............'], M = { d: C.rose, p: C.pink, w: C.white, k: C.black }, out = []; R.forEach((r, y) => [...r].forEach((c, x) => M[c] && out.push([x, 16 - y, 0, 1, 1, 5, M[c]]))); return out.concat([[-6, 1, 0, 5, 4, 5, C.grey], [5, 1, 0, 5, 4, 5, C.white], [16, 1, 0, 5, 4, 5, C.white], [-7, -1, -1, 29, 2, 7, C.dark]]); },
  };
  const lin = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2), WIDE = 3.5, HIGH = 3.1;
  // Every coarse block is cut in two each way, and only what can be seen is kept.
  const build = (boxes) => {
    const at = new Map(), K = (x, y, z) => ((x + 200) * 512 + y + 200) * 512 + z + 200; for (const [x, y, z, w, h, d, c] of boxes) for (let i = Math.round(x * 2); i < Math.round((x + w) * 2); i++) for (let j = y * 2; j < (y + h) * 2; j++) for (let k = z * 2; k < (z + d) * 2; k++) at.set(K(i, j, k), [i, j, k, c]);
    const all = [...at.values()], ext = [0, 1, 2].map((a) => all.reduce(([lo, hi], v) => [Math.min(lo, v[a]), Math.max(hi, v[a])], [1e9, -1e9])), mid = ext.map(([a, b]) => (a + b) / 2), s = Math.min(WIDE / (ext[0][1] - ext[0][0] + 1), HIGH / (ext[1][1] - ext[1][0] + 1));
    return all.filter(([x, y, z]) => !(at.has(K(x + 1, y, z)) && at.has(K(x - 1, y, z)) && at.has(K(x, y + 1, z)) && at.has(K(x, y - 1, z)) && at.has(K(x, y, z + 1)) && at.has(K(x, y, z - 1)))).map(([x, y, z, c]) => [(x - mid[0]) * s, (y - mid[1]) * s, (z - mid[2]) * s, s * 0.47, ...lin(c)]);
  };
  if (typeof document === 'undefined') { globalThis.STAGE = { FORMS, build }; return; }

  const N = 9000, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, made = new Map();
  let salt = 11; const rnd = () => ((salt = (salt * 16807) % 2147483647) - 1) / 2147483646;
  const form = (name, args) => { const key = name + JSON.stringify(args); if (!made.has(key)) { const all = build(FORMS[name](...args)).slice(0, N), n = all.length, out = all.slice(); for (let i = n; i < N; i++) { const v = all[(i * 7919) % n]; out.push([v[0], v[1], v[2], 0, v[4], v[5], v[6]]); } made.set(key, out.map((v) => [v[0] + rnd() * 0.45, v]).sort((a, b) => a[0] - b[0]).map((v) => v[1])); } return made.get(key); };
  const VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 iA; layout(location=3) in vec4 iB; layout(location=4) in vec3 iCa; layout(location=5) in vec3 iCb; layout(location=6) in vec3 iR;
  uniform float uT, uTime; uniform vec2 uHalf, uTurn; uniform vec3 uMouse; out vec3 vPos, vNor, vCol, vLoc; out float vFly;
  mat3 turn(vec3 a, float g) { float c = cos(g), s = sin(g), t = 1. - c; return mat3(t*a.x*a.x+c, t*a.x*a.y+s*a.z, t*a.x*a.z-s*a.y, t*a.x*a.y-s*a.z, t*a.y*a.y+c, t*a.y*a.z+s*a.x, t*a.x*a.z+s*a.y, t*a.y*a.z-s*a.x, t*a.z*a.z+c); }
  void main() {
    float late = .5 * clamp(iA.x / 3.6 + .5, 0., 1.) + .16 * iR.x, e = clamp((uT - late * .62) / .55, 0., 1.); e = e * e * e * (e * (e * 6. - 15.) + 10.);
    float far = min(1., length(iB.xyz - iA.xyz) * 1.4 + abs(iB.w - iA.w) * 12.), k = sin(3.14159 * e) * far, size = mix(iA.w, iB.w, e) * (1. - .2 * k), a = iR.y * 6.283 + e * 2.6;
    vec3 p = mix(iA.xyz, iB.xyz, e); p += k * vec3(cos(a) * (.18 + iR.x * .4), sin(a) * (.18 + iR.z * .4), .4 + iR.z * 1.1);
    float cy = cos(uTurn.x), sy = sin(uTurn.x), cx = cos(uTurn.y), sx = sin(uTurn.y); mat3 R = mat3(1,0,0, 0,cx,sx, 0,-sx,cx) * mat3(cy,0,-sy, 0,1,0, sy,0,cy); p = R * p;
    vec2 d = p.xy - uMouse.xy; float near = exp(-dot(d, d) * 7.) * uMouse.z; p += vec3(normalize(d + 1e-4) * near * .22, near * .6);
    mat3 S = R * turn(normalize(iR - .5), (k * 3.4 + near * 1.1) * (.4 + iR.y));
    p += S * aPos * size; vPos = p; vNor = S * aNor; vLoc = aPos; vCol = mix(iCa, iCb, smoothstep(.3, .8, e)); vFly = max(k, near);
    float w = 9. - p.z; gl_Position = vec4(p.xy / uHalf * 9., ((w - 1.) / 24. * 2. - 1.) * w, w);
  }`;
  const FS = `#version 300 es
  precision highp float; in vec3 vPos, vNor, vCol, vLoc; in float vFly; out vec4 o;
  void main() {
    vec3 n = normalize(vNor), V = normalize(vec3(0., 0., 9.) - vPos), K = normalize(vec3(-.55, .8, .75)), B = normalize(vec3(.9, -.25, .3));
    float key = max(dot(n, K), 0.), back = max(dot(n, B), 0.), up = n.y * .5 + .5; vec3 q = abs(vLoc); float m = max(min(max(q.x, q.y), max(q.y, q.z)), min(max(q.x, q.z), max(q.x, q.y))), edge = smoothstep(.8, .97, m);
    vec3 c = vCol * (key * 1.02 + up * .16 + .07) + vCol * vec3(1., .62, .82) * back * .3 + vCol * edge * .13;
    c += pow(max(dot(n, normalize(K + V)), 0.), 42.) * .22 + pow(1. - max(dot(n, V), 0.), 5.) * .1 * vec3(1., .75, .9); c += vCol * vFly * .3; c *= mix(.66, 1., smoothstep(-1., .5, vPos.z + .4));
    c = c / (1. + max(max(c.r, c.g), c.b) * .16); o = vec4(pow(c, vec3(1. / 2.2)), 1.);
  }`;
  const cube = []; for (const [n, u, v] of [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) cube.push(...n.map((x, i) => x + a * u[i] + b * v[i]), ...n);

  // stage(canvas, first form) gives a way to call the next form: to(name, ...its settings)
  window.stage = (canvas, name, ...args) => {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true }); if (!gl) { canvas.classList.add('none'); return () => {}; }
    const prog = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); gl.attachShader(prog, x); } gl.linkProgram(prog);
    const U = {}; for (const n of ['uT', 'uTime', 'uHalf', 'uTurn', 'uMouse']) U[n] = gl.getUniformLocation(prog, n);
    const put = (loc, n, stride, off, div) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, stride, off); if (div) gl.vertexAttribDivisor(loc, 1); };
    gl.bindVertexArray(gl.createVertexArray()); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(cube), gl.STATIC_DRAW); put(0, 3, 24, 0); put(1, 3, 24, 12);
    const data = new Float32Array(N * 17); for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) data[i * 17 + 14 + j] = rnd();
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); put(2, 4, 68, 0, 1); put(3, 4, 68, 16, 1); put(4, 3, 68, 32, 1); put(5, 3, 68, 44, 1); put(6, 3, 68, 56, 1);
    const MOVE = 1.5; let t = 2, clock = 0, last = 0, raf = 0, seen = false, mouse = null, aim = [0, 0], push = 0, lean = [0, 0], half = [1, 1], W = 1, H = 1, was = '';
    // A new form can be called while the last one is still moving: it starts from where each block is now.
    const load = (b) => { for (let i = 0; i < N; i++) { const o = i * 17, late = 0.5 * Math.min(1, Math.max(0, data[o] / 3.6 + 0.5)) + 0.16 * data[o + 14]; let e = Math.min(1, Math.max(0, (t - late * 0.62) / 0.55)); e = e * e * e * (e * (e * 6 - 15) + 10); for (let j = 0; j < 4; j++) data[o + j] += (data[o + 4 + j] - data[o + j]) * e; for (let j = 0; j < 3; j++) data[o + 8 + j] += (data[o + 11 + j] - data[o + 8 + j]) * e; data.set(b[i].slice(0, 4), o + 4); data.set(b[i].slice(4), o + 11); } gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); };
    const draw = () => { gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.useProgram(prog); gl.uniform1f(U.uT, t); gl.uniform1f(U.uTime, clock); gl.uniform2f(U.uHalf, ...half); gl.uniform2f(U.uTurn, calm ? -0.5 : -0.42 + Math.sin(clock * 0.4) * 0.3 + lean[0] * 0.35, 0.3 + Math.sin(clock * 0.29) * 0.06 + lean[1] * 0.2); gl.uniform3f(U.uMouse, aim[0], aim[1], push); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, N); };
    const step = (ms) => {
      raf = seen && !document.hidden ? requestAnimationFrame(step) : 0; const dt = Math.min(0.05, (ms - last) / 1000); last = ms; clock += dt; t = Math.min(2, t + dt / MOVE); const e = 1 - Math.exp(-dt * 7);
      if (mouse) { const c = canvas.getBoundingClientRect(), x = ((mouse[0] - c.left) / W * 2 - 1) * half[0], y = (1 - (mouse[1] - c.top) / H * 2) * half[1]; aim[0] += (x - aim[0]) * e * 1.6; aim[1] += (y - aim[1]) * e * 1.6; push += ((Math.hypot(x, y) < 2.4 ? 1 : 0) - push) * e; lean[0] += (Math.max(-1, Math.min(1, x / 5)) - lean[0]) * e * 0.5; lean[1] += (Math.max(-1, Math.min(1, -y / 4)) - lean[1]) * e * 0.5; } draw();
    };
    const wake = () => { if (calm) { draw(); return; } if (seen && !raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
    const size = () => { const r = canvas.getBoundingClientRect(), sharp = Math.min(devicePixelRatio || 1, 1.75); if (!r.width) return; W = r.width; H = r.height; canvas.width = Math.round(W * sharp); canvas.height = Math.round(H * sharp); const unit = Math.min(W / 4.5, H / 4.1); half = [W / 2 / unit, H / 2 / unit]; draw(); };
    const to = (n, ...a) => { const key = n + JSON.stringify(a); if (key === was || !FORMS[n]) return; const first = !was; was = key; const b = form(n, a); load(b); if (first) { for (let i = 0; i < N; i++) { const o = i * 17, g = rnd() * 6.283, r = 2.6 + rnd() * 2; data.set(calm ? b[i].slice(0, 4) : [Math.cos(g) * r, Math.sin(g) * r, (rnd() - 0.5) * 4, 0], o); data.set(b[i].slice(4), o + 8); } gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); } t = calm ? 2 : 0; wake(); };
    to(name, ...args); size(); new ResizeObserver(size).observe(canvas);
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(canvas); document.addEventListener('visibilitychange', wake);
    if (!calm) addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') mouse = [e.clientX, e.clientY]; }, { passive: true });
    return to;
  };
})();
