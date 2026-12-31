// The visitor's factory at work. The logo, once for each station, over one long belt: a job rides through, every station leaves its colour on it, and what
// comes out changes the small shop beside it. Nothing here calls an AI: it plays what a real run does. Plain WebGL2, no libraries.
(() => {
  const C = { pink: '#f078be', rose: '#a04a80', violet: '#8f83f5', plum: '#5b50b8', blue: '#5b9bf0', navy: '#3563a8', teal: '#4fc0bc', deep: '#2b7d7a', amber: '#e8ab45', brown: '#a8761f', white: '#f4f4f8', grey: '#62626f', dark: '#3b3b46', black: '#17171b', red: '#e5566a' };
  const GAP = 23, X = (i) => (i - 2.5) * GAP, KEYS = ['build', 'refuse', 'check', 'review', 'security', 'ask'], END = X(5) + 17, START = X(0) - 17, BOX = 13, D = 17, S = 0.1;
  const lin = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
  // Boxes on a grid: group, x, y, z, width, height, depth, colour. y 0 is the belt's top. Group 0 stands still; a station has a still part (1 + 2i) and a moving one (2 + 2i).
  const face = (g, a, b) => [[g, -5, 13, -4, 11, 9, 8, a], [g, -5, 20, -4, 11, 3, 8, b], [g, -4, 11, -3, 9, 2, 6, b], [g, -1, 9, -2, 3, 2, 4, b], [g, -4, 16, 4, 3, 3, 1, C.black], [g, 2, 16, 4, 3, 3, 1, C.black], [g, -4, 18, 4, 1, 1, 1, C.white], [g, 2, 18, 4, 1, 1, 1, C.white]], mast = (g) => [[g, -1, -3, -11, 3, 25, 3, C.dark], [g, -1, 20, -9, 3, 2, 4, C.dark]];
  const parts = () => {
    const at = [[0, START, -3, -5, END - START, 3, 11, C.dark]], put = (i, list) => at.push(...list.map((b) => [b[0], b[1] + X(i), ...b.slice(2)]));
    put(0, [...mast(1), ...face(2, C.pink, C.rose)]); put(3, [...mast(7), ...face(8, C.violet, C.plum)]); put(4, [...mast(9), ...face(10, C.blue, C.navy)]);
    const stop = []; for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) { const r = Math.max(Math.abs(x), Math.abs(y), (Math.abs(x) + Math.abs(y)) * 0.72); if (r < 6.6) stop.push([4, x, y + 16, -8, 1, 1, r > 5.2 ? 3 : 2, r > 5.2 || (y >= -1 && y <= 1 && Math.abs(x) < 4) ? C.white : C.red]); } put(1, [[3, -1, -3, -9, 2, 13, 2, C.grey], ...stop]);
    const tick = [[-4, 0], [-3, -1], [-2, -2], [-1, -1], [0, 0], [1, 1], [2, 2], [3, 3], [4, 4]].map(([x, y]) => [5, x, 22 + y, -1, 1, 2, 2, C.teal]); put(2, [[5, -2, -3, -9, 4, 20, 3, C.grey], [5, -2, -3, 7, 4, 20, 3, C.grey], [5, -2, 17, -9, 4, 3, 19, C.grey], ...tick, [6, -1, 14, -6, 2, 2, 13, C.teal]]);
    put(5, [[11, -1, -3, -9, 3, 21, 3, C.grey], [11, -1, -3, 7, 3, 21, 3, C.grey], [11, -1, 18, -9, 3, 2, 19, C.grey], ...[0, 1, 2, 3].flatMap((k) => [[12, 0, 1 + k * 4, -6, 1, 2, 13, C.amber], [12, 0, 3 + k * 4, -6, 1, 2, 13, C.brown]])]);
    at.push([BOX, -4, 0, -4, 8, 7, 8, C.white]); [['pink', 14], ['teal', 15], ['violet', 16], ['blue', 17]].forEach(([c, g], i) => at.push([g, -4 + i * 2, 0, 4, 2, 7, 1, C[c]], [g, -4 + i * 2, 7, -4, 2, 1, 9, C[c]])); return at;
  };
  const cut = (list) => {
    const at = new Map(), K = (g, x, y, z) => `${g},${x},${y},${z}`; for (const [g, x, y, z, w, h, d, c] of list) for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) for (let k = 0; k < d; k++) at.set(K(g, x + i, y + j, z + k), [g, x + i, y + j, z + k, c]);
    return [...at.values()].filter(([g, x, y, z]) => ![[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].every(([a, b, c]) => at.has(K(g, x + a, y + b, z + c))));
  };
  const VS = `#version 300 es
  precision highp float; layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 iP; layout(location=3) in vec3 iC;
  uniform vec4 uG[18], uF[18]; uniform vec2 uHalf, uTurn; uniform float uCam, uBelt, uFloor; out vec3 vPos, vNor, vCol, vLoc, vGlow; out float vDeep;
  void main() {
    int g = int(iP.w); vec3 c = iP.xyz + .5; float w0 = uG[g].w; vec3 at = vec3(c.x, (c.y + 3.) * w0 - 3., c.z); if (g >= 13) at = c * w0; at += uG[g].xyz; at.x -= uCam; at.y -= 10.;
    vec3 col = iC; if (g == 0 && c.y > -1.) col *= .7 + .75 * step(.5, fract((c.x - uBelt) / 6. + .001));
    float cy = cos(uTurn.x), sy = sin(uTurn.x), cx = cos(uTurn.y), sx = sin(uTurn.y); mat3 R = mat3(1,0,0, 0,cx,sx, 0,-sx,cx) * mat3(cy,0,-sy, 0,1,0, sy,0,cy);
    vec3 p = R * ((at + aPos * .47 * (g >= 13 ? w0 : smoothstep(0., .4, w0))) * ${S}); vPos = p; vNor = R * aNor; vLoc = aPos; vCol = col; vGlow = uF[g].rgb * uF[g].a; vDeep = 0.; if (uFloor < 0.) { vDeep = p.y - uFloor; p.y = 2. * uFloor - p.y; }
    float w = ${D}. - p.z; gl_Position = vec4(p.xy / uHalf * ${D}., ((w - 1.) / 40. * 2. - 1.) * w, w);
  }`;
  const FS = `#version 300 es
  precision highp float; in vec3 vPos, vNor, vCol, vLoc, vGlow; in float vDeep; uniform float uFloor; out vec4 o;
  void main() {
    vec3 n = normalize(vNor), V = normalize(vec3(0., 0., ${D}.) - vPos), K = normalize(vec3(-.5, .85, .7)), B = normalize(vec3(.9, -.25, .3)); vec3 q = abs(vLoc); float m = max(min(max(q.x, q.y), max(q.y, q.z)), min(max(q.x, q.z), max(q.x, q.y))), edge = smoothstep(.82, .97, m);
    vec3 c = vCol * (max(dot(n, K), 0.) * 1.02 + (n.y * .5 + .5) * .16 + .08) + vCol * vec3(1., .62, .82) * max(dot(n, B), 0.) * .3 + vCol * edge * .12; c += pow(max(dot(n, normalize(K + V)), 0.), 42.) * .2 + pow(1. - max(dot(n, V), 0.), 5.) * .1 * vec3(1., .75, .9); c += vGlow * (.35 + .65 * vCol);
    c = c / (1. + max(max(c.r, c.g), c.b) * .16); float seen = uFloor < 0. ? .26 * (1. - smoothstep(0., .9, vDeep)) * step(0., vDeep) : 1.; o = vec4(pow(c, vec3(1. / 2.2)) * seen, seen);
  }`;
  const cube = []; for (const [n, u, v] of [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) cube.push(...n.map((x, i) => x + a * u[i] + b * v[i]), ...n);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, ease = (x) => x * x * (3 - 2 * x), out = (x) => 1 - (1 - x) ** 3, back = (x) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;

  // floor(canvas, place) draws it. place(key, x, y) says where a station's label goes. It gives back the few moves a run is made of.
  window.floor = (canvas, place) => {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true }); if (!gl) return null;
    const prog = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); gl.attachShader(prog, x); } gl.linkProgram(prog); gl.useProgram(prog);
    const U = {}; for (const n of ['uG', 'uF', 'uHalf', 'uTurn', 'uCam', 'uBelt', 'uFloor']) U[n] = gl.getUniformLocation(prog, n);
    const cells = cut(parts()), data = new Float32Array(cells.flatMap(([g, x, y, z, c]) => [x, y, z, g, ...lin(c)])), put = (loc, n, stride, off, div) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, stride, off); if (div) gl.vertexAttribDivisor(loc, 1); };
    gl.bindVertexArray(gl.createVertexArray()); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(cube), gl.STATIC_DRAW); put(0, 3, 24, 0); put(1, 3, 24, 12); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); put(2, 4, 28, 0, 1); put(3, 3, 28, 16, 1);
    const G = Array.from({ length: 18 }, (_, g) => [0, 0, 0, g === 0 ? 1 : 0]), F = Array.from({ length: 18 }, () => [0, 0, 0, 0]), box = { x: START + 6, y: 0, on: 0, marks: [0, 0, 0, 0] }; let belt = 0, cam = 0, half = [7, 3], W = 1, H = 1, raf = 0, last = 0, seen = false, clock = 0, lean = 0, aim = 0, tweens = [], follow = false, turn = [-0.3, 0.34];
    const draw = () => {
      for (const g of [BOX, 14, 15, 16, 17]) { G[g][0] = box.x; G[g][1] = box.y; G[g][3] = box.on * (g === BOX ? 1 : box.marks[g - 14]); }
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); turn = [(follow ? -0.34 : -0.15) + lean * 0.1, 0.34];
      gl.uniform4fv(U.uG, G.flat()); gl.uniform4fv(U.uF, F.flat()); gl.uniform2f(U.uHalf, ...half); gl.uniform2f(U.uTurn, ...turn); gl.uniform1f(U.uCam, cam); gl.uniform1f(U.uBelt, belt);
      gl.uniform1f(U.uFloor, 1); gl.disable(gl.BLEND); gl.frontFace(gl.CCW); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, cells.length); gl.uniform1f(U.uFloor, -1.62); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE_MINUS_DST_ALPHA, gl.ONE); gl.frontFace(gl.CW); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, cells.length);
      KEYS.forEach((k, i) => place(k, ...spot(X(i), -4, 8)));
    };
    const spot = (x, y, z) => { const a = (x + 0.5 - cam) * S, b = (y - 10) * S, c = z * S, cy = Math.cos(turn[0]), sy = Math.sin(turn[0]), cx = Math.cos(turn[1]), sx = Math.sin(turn[1]), px = cy * a + sy * c, pz = -sy * a + cy * c, py = cx * b - sx * pz, w = D - (sx * b + cx * pz); return [(px / half[0] * D / w + 1) / 2 * W, (1 - py / half[1] * D / w) / 2 * H]; };
    const step = (ms) => {
      raf = seen && !document.hidden ? requestAnimationFrame(step) : 0; const dt = Math.min(0.05, (ms - last) / 1000); last = ms; clock += dt; lean += (aim - lean) * (1 - Math.exp(-dt * 4));
      for (const t of [...tweens]) { t.at += dt * 1000; const p = Math.min(1, t.at / t.ms); t.fn(p); if (p === 1) { tweens = tweens.filter((x) => x !== t); t.done(true); } }
      for (const f of F) f[3] *= Math.exp(-dt * (f.slow ?? 5)); if (follow) cam += (Math.max(X(0), Math.min(X(5), box.x)) - cam) * (1 - Math.exp(-dt * 3)); draw();
    };
    const wake = () => { if (calm) { for (const t of tweens) { t.fn(1); t.done(true); } tweens = []; draw(); } else if (seen && !raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
    const go = (ms, fn) => new Promise((done) => { tweens.push({ ms, fn, done, at: 0 }); if (calm) queueMicrotask(wake); else wake(); });
    const size = () => { const r = canvas.getBoundingClientRect(), sharp = Math.min(2, devicePixelRatio || 1); if (!r.width) return; W = r.width; H = r.height; canvas.width = Math.round(W * sharp); canvas.height = Math.round(H * sharp); follow = W < 760; const wide = follow ? 3 : 7.75; half = [wide, wide * H / W]; if (follow) cam = Math.max(X(0), Math.min(X(5), box.x)); else cam = 0; draw(); };
    const flash = (i, c, a = 1) => { for (const g of [1 + i * 2, 2 + i * 2]) { const l = lin(c); F[g].splice(0, 4, l[0], l[1], l[2], a * (g % 2 ? 0.35 : 1)); } }, lit = (c, a = 1) => { for (const g of [13, 14, 15, 16, 17]) F[g].splice(0, 4, ...lin(c), a); };
    new ResizeObserver(size).observe(canvas); new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(canvas); document.addEventListener('visibilitychange', wake); if (!calm) addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') aim = e.clientX / innerWidth * 2 - 1; }, { passive: true });
    const has = {};
    const api = {
      // A station rises out of the floor, or sinks back into it.
      have: (k, on, wait = 0) => { if (has[k] === on) return; has[k] = on; const i = KEYS.indexOf(k), a = G[1 + i * 2][3]; go(560 + wait, (p) => { const q = Math.max(0, (p * (560 + wait) - wait) / 560), v = a + ((on ? 1 : 0) - a) * (on ? back(q) : ease(q)); G[1 + i * 2][3] = G[2 + i * 2][3] = Math.max(0, v); }); if (on && !wait) flash(i, C[{ build: 'pink', refuse: 'red', check: 'teal', review: 'violet', security: 'blue', ask: 'amber' }[k]], 0.7); },
      drop: () => { box.x = START + 6; box.marks = [0, 0, 0, 0]; return go(520, (p) => { box.on = Math.min(1, p * 3); const q = p < 0.7 ? 1 - (p / 0.7) ** 2 : 0.09 * Math.sin((p - 0.7) / 0.3 * Math.PI); box.y = 26 * q; }).then(() => { lit(C.pink, 0.5); }); },
      ride: (k, side = 0) => { const to = k === 'end' ? END - 6 : X(KEYS.indexOf(k)) + side, a = box.x, b = belt, d = to - a; return go(Math.max(420, Math.abs(d) * 27), (p) => { box.x = a + d * ease(p); belt = b + d * ease(p); }); },
      stamp: async (k, times = 1, mark = -1) => { const i = KEYS.indexOf(k), g = G[2 + i * 2], c = C[['pink', '', 'teal', 'violet', 'blue'][i]], down = k === 'check' ? -6 : -1.6; for (let n = 0; n < times; n++) { await go(190, (p) => { g[1] = 3 * ease(p); }); await go(80, (p) => { g[1] = 3 + (down - 3) * p * p; }); lit(c, 1.1); flash(i, c, 0.5); if (mark >= 0) box.marks[mark] = Math.max(box.marks[mark], (n + 1) / times); spark(i); await go(260, (p) => { g[1] = down * (1 - out(p)); }); } },
      refuse: async () => { const g = G[4]; flash(1, C.red, 1.6); lit(C.red, 1.2); await go(150, (p) => { g[2] = 5 * out(p); box.x = X(1) - 2 * out(p); }); await go(420, (p) => { g[0] = Math.sin(p * 22) * 1.1 * (1 - p); }); await go(260, (p) => { g[2] = 5 * (1 - ease(p)); }); },
      wrong: (k) => { lit(C.red, 1.4); flash(KEYS.indexOf(k), C.red, 0.9); const x = box.x; return go(420, (p) => { box.x = x + Math.sin(p * 25) * 0.9 * (1 - p); }); },
      gate: (open) => { const g = G[12], a = g[1], b = open ? 17 : 0; if (open) flash(5, C.amber, 1.2); return go(420, (p) => { g[1] = a + (b - a) * ease(p); }); },
      leave: async () => { const x = box.x; await go(430, (p) => { box.x = x + 11 * p; box.y = 7 * Math.sin(p * Math.PI * 0.8); box.on = 1 - ease(Math.max(0, (p - 0.45) / 0.55)); belt += 0.4; }); }, clear: () => { tweens.forEach((t) => t.done(false)); tweens = []; box.on = 0; for (let i = 0; i < 6; i++) { G[2 + i * 2][0] = G[2 + i * 2][1] = G[2 + i * 2][2] = 0; const v = has[KEYS[i]] ? 1 : 0; G[1 + i * 2][3] = G[2 + i * 2][3] = v; } wake(); },
      wait: (ms) => go(calm ? 0 : ms, () => {}), end: () => { const r = canvas.getBoundingClientRect(), [x, y] = spot(END, 4, 0); return [r.left + Math.min(W, x), r.top + y]; },
    };
    const spark = (i) => { const r = canvas.getBoundingClientRect(), [x, y] = spot(X(i), 6, 0); dispatchEvent(new CustomEvent('sparks', { detail: { x: r.left + x, y: r.top + y, n: 6 } })); };
    size(); return api;
  };
})();
