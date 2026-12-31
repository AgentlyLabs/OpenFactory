// The hero's sculpture: a few thousand small blocks, the ones the logo is made of. The page opens with them: they build the logo, large, it stamps once and moves
// to its place while the headline sharpens from blocks into type. Then it works: boxes ride the belt and are stamped. It shows each AI's mark once, and a click shows
// the next. The pointer pushes and turns it, Copy bursts it, and the scroll sends it down into the terminal.
// Plain WebGL2, no libraries. With reduced motion it is the logo, standing still; without WebGL2 there is no picture.
(() => {
  const hero = document.querySelector('.hero'), canvas = hero?.querySelector('.space canvas'), seat = hero?.querySelector('.sculpt'); if (!canvas || !seat) return;
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true }); if (!gl) { canvas.remove(); return; }
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, label = seat.querySelector('.name'), space = canvas.parentNode;
  const N = matchMedia('(pointer: coarse)').matches ? 3300 : 6000, BODY = matchMedia('(pointer: coarse)').matches ? 2700 : 4300, WIDE = 3.4, D = 9, MOVE = 2.1, HOLD = 2.3;
  const VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 iA; layout(location=3) in vec4 iB; layout(location=4) in vec3 iCa; layout(location=5) in vec3 iCb; layout(location=6) in vec3 iR; layout(location=7) in vec2 iK;
  uniform float uT, uTime, uScroll, uBurst; uniform float uFloor; uniform vec2 uHalf, uShift, uTurn, uFlat; uniform vec3 uSweep; uniform vec3 uMouse; uniform float uDrop, uLive, uS, uRun, uHead, uHit, uDone, uSpray; out vec3 vPos, vNor, vCol, vLoc; out float vFly, vDeep;
  mat3 turn(vec3 a, float g) { float c = cos(g), s = sin(g), t = 1. - c; return mat3(t*a.x*a.x+c, t*a.x*a.y+s*a.z, t*a.x*a.z-s*a.y, t*a.x*a.y-s*a.z, t*a.y*a.y+c, t*a.y*a.z+s*a.x, t*a.x*a.z+s*a.y, t*a.y*a.z-s*a.x, t*a.z*a.z+c); }
  void main() {
    float late = .5 * clamp((mix(iA.x, iB.x, uSweep.z) - uSweep.x) / uSweep.y, 0., 1.) + .16 * iR.x, e = clamp((uT - late * .62) / .55, 0., 1.); e = e * e * e * (e * (e * 6. - 15.) + 10.);
    float k = sin(3.14159 * e), size = mix(iA.w, iB.w, e) * (1. - .22 * k), a = iR.y * 6.283 + e * 2.6;
    vec3 p = mix(iA.xyz, iB.xyz, e); p += k * vec3(cos(a) * (.25 + iR.x * .55), sin(a) * (.25 + iR.z * .5), .5 + iR.z * 1.3);
    p += normalize(p + (iR - .5) * .6) * uBurst * (.5 + iR.x * 1.6);
    float hot = 0.; vec3 cb = iCb;
    if (uDrop > .5) { float q0 = clamp((uT - .6 * clamp((iB.y + 1.75) / 3.5, 0., 1.) - .1 * abs(iB.x) / 1.9 - .03 * iR.x) / .27, 0., 1.), q1 = 1. - pow(1. - q0, 3.); e = 1.; k = 0.; p = iB.xyz + vec3(0., (1. - q1) * 3.2, 0.); size = iB.w * smoothstep(0., .12, q0); hot = (1. - q1) * 1.4; }
    if (uLive > .5) {
      if (iK.x == 1.) { p.x += uRun; size = uS * .46 * (1. - smoothstep(26.4, 27.6, abs(p.x) / uS)); cb = mix(vec3(.107, .107, .15), vec3(.905, .905, .94), iK.y > -.5 ? 1. : iK.y > -1.5 ? uDone : 0.); if (iK.y == -1.) hot += uHit * .8; }
      if (iK.x == 2.) { p.y += uHead * uS; hot += uHit * .35; }
      if (iK.x == 3.) cb *= .72 + .62 * step(.5, fract((p.x - uRun) / (4. * uS) + .002));
    }
    if (iK.x == 4. && uSpray < 1.) { float a4 = iR.y * 6.283, v4 = .7 + iR.x * 1.9; p = vec3(cos(a4) * v4 * uSpray * 1.25, -.2 * uS * 27. + sin(a4 * .5) * v4 * .8 * uSpray - 1.7 * uSpray * uSpray, .35 + sin(a4) * v4 * uSpray); size = uS * .5 * (1. - uSpray) * step(.001, uSpray); hot += 1. - uSpray; cb = mix(vec3(.87, .19, .5), vec3(.9), step(.6, iR.z)); }
    float cy = cos(uTurn.x), sy = sin(uTurn.x), cx = cos(uTurn.y), sx = sin(uTurn.y); mat3 R = mat3(1,0,0, 0,cx,sx, 0,-sx,cx) * mat3(cy,0,-sy, 0,1,0, sy,0,cy); float flat_ = uFlat.x + uFlat.y * (1. - e); R = R * (1. - flat_) + mat3(1.) * flat_; p = R * p;
    vec2 d = p.xy - uMouse.xy; float near = exp(-dot(d, d) * 5.) * uMouse.z; p += vec3(normalize(d + 1e-4) * near * .34, near * .75);
    float f = clamp(uScroll * 1.7 - iR.x * .55 - (p.y + 1.7) * .12, 0., 1.) * min(1., uScroll * 14.), g = f * f; size *= 1. - smoothstep(.35, .95, f); p += vec3((iR.y - .5) * 2.6 * f, -5.2 * g * (.7 + iR.z * .5) + sin(f * 3.14) * .5 * iR.z, (iR.z - .4) * 3. * f);
    mat3 S = R * turn(normalize(iR - .5), (k * 3.4 + f * 7. + near * 1.3 + uBurst * 2.) * (.4 + iR.y));
    p += S * aPos * size; vPos = p; vNor = S * aNor; vDeep = 0.; if (uFloor < 0.) { vDeep = p.y - uFloor; p.y = 2. * uFloor - p.y; } vLoc = aPos; vCol = mix(iCa, cb, uDrop > .5 || uLive > .5 ? 1. : smoothstep(.3, .8, e)); vFly = max(max(k, near), hot);
    float w = D - p.z; gl_Position = vec4(p.xy / uHalf * D + uShift * w, ((w - 1.) / 24. * 2. - 1.) * w, w);
  }`.replace(/\bD\b/g, D.toFixed(1));
  const FS = `#version 300 es
  precision highp float; in vec3 vPos, vNor, vCol, vLoc; in float vFly, vDeep; uniform float uFloor; out vec4 o;
  void main() {
    vec3 n = normalize(vNor), V = normalize(vec3(0., 0., 9.) - vPos), K = normalize(vec3(-.55, .8, .75)), B = normalize(vec3(.9, -.25, .3));
    float key = max(dot(n, K), 0.), back = max(dot(n, B), 0.), up = n.y * .5 + .5; vec3 q = abs(vLoc); float m = max(min(max(q.x, q.y), max(q.y, q.z)), min(max(q.x, q.z), max(q.x, q.y))), edge = smoothstep(.8, .97, m);
    vec3 c = vCol * (key * 1.02 + up * .16 + .07) + vCol * vec3(1., .62, .82) * back * .3 + vCol * edge * .13;
    c += pow(max(dot(n, normalize(K + V)), 0.), 42.) * .3 + pow(1. - max(dot(n, V), 0.), 5.) * .12 * vec3(1., .75, .9); c += vCol * vFly * .3; c *= mix(.62, 1., smoothstep(-1., .5, vPos.z + .4));
    c = c / (1. + max(max(c.r, c.g), c.b) * .16); float seen = uFloor < 0. ? .34 * (1. - smoothstep(0., .85, vDeep)) * step(0., vDeep) : 1.; o = vec4(pow(c, vec3(1. / 2.2)) * seen, seen);
  }`;
  const prog = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); gl.attachShader(prog, x); } gl.linkProgram(prog);
  const U = {}; for (const n of ['uT', 'uTime', 'uScroll', 'uBurst', 'uHalf', 'uShift', 'uTurn', 'uMouse', 'uFlat', 'uSweep', 'uFloor', 'uDrop', 'uLive', 'uS', 'uRun', 'uHead', 'uHit', 'uDone', 'uSpray']) U[n] = gl.getUniformLocation(prog, n);

  // The forms. A mark is read from its own drawing on the page; the logo is written out, one letter a pixel.
  let salt = 7; const rnd = () => ((salt = (salt * 16807) % 2147483647) - 1) / 2147483646, lin = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
  const INK = { d: '#a04a80', p: '#f078be', w: '#f4f4f8', k: '#17171b', g: '#5c5c6c', b: '#3d3d4a' };
  const LOGO = ['.........ddddddddd.........', '.........ddddddddd.........', '.........ppppppppp.........', '.........ppwkpwkpp.........', '.........ppkkpkkpp.........', '.........ppppppppp.........', '.........ppppppppp.........', '..........ddddddd..........', '............ddd............', '...........................', '.ggggg.....wwwww.....wwwww.', '.ggggg.....wwwww.....wwwww.', '.ggggg.....wwwww.....wwwww.', '.ggggg.....wwwww.....wwwww.', 'bbbbbbbbbbbbbbbbbbbbbbbbbbb', 'bbbbbbbbbbbbbbbbbbbbbbbbbbb'];
  const solid = (cells, step, deep) => { const out = []; for (const [x, y, col, more = [0, 0]] of cells) for (let z = 0; z < deep; z++) out.push([x, y, (z - (deep - 1) / 2) * step, step * 0.46, ...col, ...more]); return out; };
  const fill = (list) => {
    const at = [...list]; for (let i = at.length; i < N; i++) { const a = rnd() * 6.283, r = 1.75 + rnd() * 0.75, loose = i - list.length < 14; at.push([Math.cos(a) * r, (rnd() - 0.5) * 3.6, Math.sin(a) * r * 0.8, loose ? 0.012 + rnd() * 0.014 : 0, ...lin(loose && rnd() < 0.4 ? '#f078be' : '#8a8a96'), !loose && i - list.length < 74 ? 4 : 0, 0]); }
    return at.slice(0, N).map((v) => [v[0] + rnd() * 0.5, v]).sort((a, b) => a[0] - b[0]).map((v) => v[1]);
  };
  const CELL = WIDE * 1.08 / 54;
  const logo = () => {
    const s = CELL, cells = []; LOGO.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') for (let i = 0; i < 4; i++) cells.push([(x * 2 + (i & 1) - 26.5) * s, (15.5 - y * 2 - (i >> 1)) * s, lin(INK[ch]), y < 10 ? [2, 0] : y < 14 ? [1, x < 7 ? -1 : x < 17 ? 0 : 1] : [3, 0]]); }));
    // The next box waits before the belt, unseen until it rides in.
    const wait = cells.filter((c) => c[3][0] === 1 && c[3][1] === -1).map(([x, y, col]) => [x - 20 * s, y, col, [1, -2]]), deep = Math.floor((BODY - 70) / (cells.length + wait.length));
    return fill([...solid(cells, s, deep), ...solid(wait, s, deep).map((v) => { v[3] = 0; return v; })]);
  };
  const mark = async (svg) => {
    const G = 40, c = document.createElement('canvas'), copy = svg.cloneNode(true), col = getComputedStyle(svg).color; c.width = c.height = G * 4; copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); copy.setAttribute('width', G * 4); copy.setAttribute('height', G * 4); copy.style.color = col;
    const img = new Image(); img.src = 'data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(copy)); await img.decode(); const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, G * 4, G * 4); const px = g.getImageData(0, 0, G * 4, G * 4).data;
    const s = WIDE * 0.86 / G, cells = []; for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { let r = 0, gg = 0, b = 0, a = 0; for (let j = 0; j < 16; j++) { const i = ((y * 4 + (j >> 2)) * G * 4 + x * 4 + (j & 3)) * 4, w = px[i + 3]; r += px[i] * w; gg += px[i + 1] * w; b += px[i + 2] * w; a += w; } if (a > 16 * 255 * 0.46) cells.push([(x - G / 2 + 0.5) * s, (G / 2 - 0.5 - y) * s, [r, gg, b].map((v) => (v / a / 255) ** 2.2)]); }
    if (!cells.length) throw new Error('empty'); return { at: fill(solid(cells, s, Math.min(5, Math.max(1, Math.floor((BODY - 70) / cells.length))))), tint: col };
  };

  const cube = []; for (const [n, u, v] of [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) cube.push(...n.map((x, i) => x + a * u[i] + b * v[i]), ...n);
  const vao = gl.createVertexArray(), put = (loc, n, stride, off, div) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, stride, off); if (div) gl.vertexAttribDivisor(loc, 1); };
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(cube), gl.STATIC_DRAW); put(0, 3, 24, 0); put(1, 3, 24, 12);
  const data = new Float32Array(N * 19), buf = gl.createBuffer(); for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) data[i * 19 + 14 + j] = rnd();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); put(2, 4, 76, 0, 1); put(3, 4, 76, 16, 1); put(4, 3, 76, 32, 1); put(5, 3, 76, 44, 1); put(6, 3, 76, 56, 1); put(7, 2, 76, 68, 1);
  const load = (a, b) => { for (let i = 0; i < N; i++) { data.set(a[i].slice(0, 4), i * 19); data.set(b[i].slice(0, 4), i * 19 + 4); data.set(a[i].slice(4, 7), i * 19 + 8); data.set(b[i].slice(4, 7), i * 19 + 11); } gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); };

  const ours = { name: 'OpenFactory', title: 'OpenFactory', at: logo(), tint: '#f078be' }, forms = [ours]; ours.at.forEach((v, i) => { data[i * 19 + 17] = v[7]; data[i * 19 + 18] = v[8]; }); const dust = ours.at.map((v) => { const a = rnd() * 6.283, r = 3 + rnd() * 3; return [Math.cos(a) * r, Math.sin(a) * r, (rnd() - 0.5) * 5, 0, v[4], v[5], v[6]]; });
  let now = 0, from = performance.now(), W = 1, H = 1, half = [1, 1], shift = [0, 0], unit = 100, visible = true, raf = 0, last = 0, clock = 0, mouse = null, push = 0, aim = [0, 0], lean = [0, 0], burst = 0, flat = [0, 0], sweep = [-1.7, 3.4, 0], act = 0, floor = -1.24, spin = 0, cam = 1, live = false, beat = 0, struck = false, spray = 1, toured = 0, rounds = 0, run = 0, head = 0, hit = 0, done = 0, pull = 0, grab = null;
  const show = (f) => { dispatchEvent(new CustomEvent('sculpt', { detail: f.title })); if (label) { label.classList.remove('in'); setTimeout(() => { label.textContent = f.name; label.classList.add('in'); }, calm ? 0 : 900); } space.style.setProperty('--tint', f.tint); };
  const place = () => { const c = canvas.getBoundingClientRect(), s = seat.getBoundingClientRect(), sharp = Math.min(devicePixelRatio || 1, 2); W = c.width; H = c.height; canvas.width = Math.round(W * sharp); canvas.height = Math.round(H * sharp); unit = Math.min(s.width / 3.5, s.height / 3.3); half = [W / 2 / unit, H / 2 / unit]; shift = [(s.left + s.width / 2 - c.left) / W * 2 - 1, 1 - (s.top + s.height / 2 - c.top) / H * 2]; if (calm) draw(1); };
  const draw = (t) => {
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.useProgram(prog); gl.bindVertexArray(vao);
    gl.uniform1f(U.uT, t); gl.uniform1f(U.uTime, clock); gl.uniform1f(U.uScroll, calm ? 0 : Math.min(1, Math.max(0, scrollY / Math.max(1, hero.offsetHeight * 0.8)))); gl.uniform1f(U.uBurst, burst); const near = 1 / (1 + (W > 700 ? 0.62 : 0.2) * (1 - cam)); gl.uniform2f(U.uHalf, half[0] * near, half[1] * near); gl.uniform2f(U.uShift, W > 700 ? shift[0] * cam : shift[0], W > 700 ? shift[1] * cam + 0.04 * (1 - cam) : shift[1]);
    gl.uniform1f(U.uDrop, act === 1 ? 1 : 0); gl.uniform1f(U.uLive, live ? 1 : 0); gl.uniform1f(U.uS, CELL); gl.uniform1f(U.uRun, run * CELL); gl.uniform1f(U.uHead, head); gl.uniform1f(U.uHit, hit); gl.uniform1f(U.uDone, done); gl.uniform1f(U.uSpray, spray);
    gl.uniform2f(U.uTurn, calm ? -0.4 : Math.sin(clock * 0.42) * 0.38 - 0.2 + lean[0] * 0.4 + spin, 0.16 + Math.sin(clock * 0.31) * 0.07 + lean[1] * 0.25); gl.uniform3f(U.uMouse, aim[0], aim[1], grab ? 0 : push); gl.uniform2f(U.uFlat, ...flat); gl.uniform3f(U.uSweep, ...sweep);
    gl.uniform1f(U.uFloor, 1); gl.disable(gl.BLEND); gl.frontFace(gl.CCW); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, N);
    { gl.uniform1f(U.uFloor, floor); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE_MINUS_DST_ALPHA, gl.ONE); gl.frontFace(gl.CW); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, N); }
  };
  const go = (n) => { const a = forms[now], at = live ? a.at.map((v) => v[7] === 1 ? [v[0] + run * CELL, v[1], v[2], Math.abs(v[0] / CELL + run) < 27 ? CELL * 0.46 : 0, ...v.slice(4)] : v) : a.at; live = false; run = head = hit = done = 0; now = n; load(at, forms[n].at); show(forms[n]); last = from = performance.now(); };
  // One stroke of the factory: the boxes move on by one place, the head draws back, comes down and leaves the box white. It ends exactly as it began.
  const BEAT = 1.9, ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const work = (dt) => {
    beat += dt / BEAT; if (beat >= 1) { beat -= 1; struck = false; done = 0; rounds++; }
    run = 20 * ease(beat / 0.46); const b = beat - 0.5; head = b < 0 ? 0 : b < 0.13 ? 3.2 * ease(b / 0.13) : b < 0.175 ? 3.2 - 5 * ((b - 0.13) / 0.045) ** 2 : b < 0.24 ? -1.8 : -1.8 * (1 - ease((b - 0.24) / 0.2));
    if (b >= 0.175 && !struck) { struck = true; hit = 1; done = 1; spray = 0; }
  };
  // The opening. The headline is read off the page letter by letter, so what sharpens is exactly the type that then stands there.
  const BUILD = 1.12, GLIDE = 1.15, TYPE = 0.95, root = document.documentElement; let type = null;
  const read = () => {
    const h = hero.querySelector('h1'), box = h.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1), w = Math.ceil(box.width), high = Math.ceil(box.height + 16), sheet = (a, b) => { const c = document.createElement('canvas'); c.width = a; c.height = b; return c.getContext('2d', { willReadFrequently: true }); }, g = sheet(w * k, high * k), look = getComputedStyle(h);
    g.scale(k, k); g.font = `${look.fontWeight} ${look.fontSize} ${look.fontFamily}`; g.letterSpacing = '0px'; const f = g.measureText('x'), tall = f.fontBoundingBoxAscent + f.fontBoundingBoxDescent, walk = document.createTreeWalker(h, NodeFilter.SHOW_TEXT), range = document.createRange(); let end = 0;
    for (let n; (n = walk.nextNode());) { g.fillStyle = getComputedStyle(n.parentNode).color; for (let i = 0; i < n.data.length; i++) if (n.data[i].trim()) { range.setStart(n, i); range.setEnd(n, i + 1); const b = range.getBoundingClientRect(); end = Math.max(end, b.right - box.left); g.fillText(n.data[i], b.left - box.left, b.top - box.top + (b.height - tall) / 2 + f.fontBoundingBoxAscent); } }
    const px = g.getImageData(0, 0, w * k, high * k).data, unit = Math.max(3, Math.round(parseFloat(look.fontSize) / 24)), sizes = [unit * 4, unit * 2, unit].map((s) => { const out = []; for (let y = 0; y < high; y += s) for (let x = 0; x < w; x += s) { let a = 0, n = 0, at = -1; for (let j = 0.5; j < s; j += Math.max(1, s / 5)) for (let i = 0.5; i < s; i += Math.max(1, s / 5)) { const o = ((Math.floor((y + j) * k)) * w * k + Math.floor((x + i) * k)) * 4; n++; if (px[o + 3] > 110) { a++; at = o; } } if (a / n > 0.42) out.push([x, y, `rgb(${px[at]},${px[at + 1]},${px[at + 2]})`]); } return [s, out]; });
    const over = document.createElement('canvas'); over.className = 'type'; over.width = w * k; over.height = high * k; over.style.width = `${w}px`; over.style.height = `${high}px`; h.append(over); const o = over.getContext('2d');
    // From left to right each place is a big pink block, then finer ones, then the type itself.
    return { over, draw: (t) => { const edge = t * (end + 300), at = (d) => edge - d; o.setTransform(k, 0, 0, k, 0, 0); o.clearRect(0, 0, w, high); const clean = at(300); if (clean > 0) o.drawImage(g.canvas, 0, 0, clean * k, high * k, 0, 0, clean, high); for (const [n, from, to] of [[2, 300, 180], [1, 180, 80], [0, 80, 0]]) { const [s, list] = sizes[n], a = Math.max(0, Math.floor(at(from) / sizes[0][0]) * sizes[0][0]), b = Math.floor(at(to) / sizes[0][0]) * sizes[0][0]; for (const [x, y, ink] of list) if (x >= (n === 2 ? at(from) : a) && x < b) { o.fillStyle = n === 2 ? ink : n === 1 ? '#f8b3da' : '#f078be'; o.fillRect(x, y, s - (n === 2 ? 0.4 : 1), s - (n === 2 ? 0.4 : 1)); } } } };
  };
  const enter = () => { act = 1; cam = 0; load(ours.at, ours.at); show(ours); from = last = performance.now(); };
  const strike = (ms) => { try { type = read(); } catch { /* expected: a headline that cannot be read just appears */ root.classList.add('said'); } act = 2; from = ms; live = true; beat = 0.675; run = 20; struck = false; dispatchEvent(new Event('landed')); setTimeout(() => root.classList.add('ready'), 560); };
  const settle = () => { act = 0; cam = 1; type?.over.remove(); type = null; root.classList.add('said', 'ready'); live = true; };
  const skip = () => { if (act === 1) { beat = 0; live = true; } if (act) { from = performance.now() - MOVE * 1000; settle(); } else root.classList.add('said', 'ready'); };
  const step = (ms) => {
    raf = visible ? requestAnimationFrame(step) : 0; const dt = Math.min(0.05, (ms - last) / 1000); last = ms; clock += dt; let t = (ms - from) / 1000;
    if (!grab) { spin += pull * dt; pull *= Math.exp(-dt * 1.6); const home = Math.round(spin / 6.2832) * 6.2832; if (Math.abs(pull) < 1.2) spin += (home - spin) * (1 - Math.exp(-dt * 1.8)); }
    hit *= Math.exp(-dt * 7); spray = Math.min(1, spray + dt / 0.75);
    if (act === 1) { if (t < BUILD) { draw(t); return; } strike(ms); t = 0; }
    if (act === 2) { work(dt); cam = ease(t / GLIDE); type?.draw(Math.min(1, t / TYPE)); if (t > TYPE && type) { root.classList.add('said'); type.over.remove(); type = null; } if (t > GLIDE) { settle(); from = ms - MOVE * 1000; } }
    else if (forms[now] === ours && t > MOVE) { if (!live) { live = true; beat = 0; struck = false; done = 0; rounds = 0; } const was = rounds; work(dt); if (rounds > was && rounds >= 3 && toured < 1 && forms.length > 1 && !grab) { beat = 0; go(1); from = ms; t = 0; } }
    else if (forms[now] !== ours && !grab && t > MOVE + HOLD) { const next = (now + 1) % forms.length; if (!next) toured = 1; go(next); from = ms; t = 0; }
    const e = 1 - Math.exp(-dt * 7); if (mouse) { const c = canvas.getBoundingClientRect(), x = ((mouse[0] - c.left) / W * 2 - 1 - shift[0]) * half[0], y = (1 - (mouse[1] - c.top) / H * 2 - shift[1]) * half[1]; aim[0] += (x - aim[0]) * e * 1.6; aim[1] += (y - aim[1]) * e * 1.6; push += ((Math.hypot(x, y) < 2.6 ? 1 : 0) - push) * e; lean[0] += (Math.max(-1, Math.min(1, x / 5)) - lean[0]) * e * 0.5; lean[1] += (Math.max(-1, Math.min(1, -y / 4)) - lean[1]) * e * 0.5; } else push *= 1 - e;
    floor += ((forms[now] === ours ? -1.24 : -1.56) - floor) * (1 - Math.exp(-dt * 2.4)); burst *= Math.exp(-dt * 3.2); draw(act === 2 || live ? 1.2 : Math.min(1.2, t / MOVE * 1.05));
  };
  load(calm ? ours.at : dust, ours.at); place(); new ResizeObserver(place).observe(hero); document.fonts?.ready.then(place);
  const opens = root.classList.contains('opening') && !calm && scrollY < 40 && !document.hidden;
  if (opens) { for (const e of ['wheel', 'touchmove', 'pointerdown', 'keydown']) addEventListener(e, skip, { once: true, passive: true }); enter(); }
  else { root.classList.add('said', 'ready'); show(ours); }
  if (calm) return;
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') mouse = [e.clientX, e.clientY]; }, { passive: true }); document.documentElement.addEventListener('pointerleave', () => { mouse = null; });
  // It can be taken and turned. A short press still goes to the next mark.
  let turned = 0; seat.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.target.closest('button')) return; grab = e.clientX; turned = 0; pull = 0; seat.classList.add('held'); });
  addEventListener('pointermove', (e) => { if (grab === null) return; const d = e.clientX - grab; grab = e.clientX; turned += Math.abs(d); spin += d * 0.011; pull = pull * 0.6 + d * 0.011 * 60 * 0.4; }); addEventListener('pointerup', () => { grab = null; seat.classList.remove('held'); });
  seat.addEventListener('click', (e) => { if (turned > 6) { e.stopImmediatePropagation(); turned = 0; } }, true);
  window.sculpt = (title) => { if (act) return; const n = title ? forms.findIndex((f) => f.title === title) : (now + 1) % forms.length; burst = 0.5; if (n >= 0 && n !== now) go(n); };
  document.querySelector('[data-copy="#msg"]')?.addEventListener('click', () => { burst = 0.9; });
  new IntersectionObserver(([e]) => { const was = visible; visible = e.isIntersecting; if (visible && (!was || !raf)) { from += was ? 0 : performance.now() - last; last = performance.now(); if (!raf) raf = requestAnimationFrame(step); } }).observe(canvas);
  (async () => { for (const [title, name] of [['Claude', 'Claude Code'], ['ChatGPT', 'Codex'], ['Grok', 'Grok'], ['Antigravity', 'Antigravity'], ['OpenCode', 'OpenCode']]) { const svg = hero.querySelector(`.with [title="${title}"] svg`); if (svg) try { forms.push({ name, title, ...await mark(svg) }); } catch { /* expected: a browser that cannot read the drawing keeps the other forms */ } } })();
})();
