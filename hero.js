// The hero's sculpture: a few thousand small blocks, the ones the logo is made of, that rebuild themselves from one AI's mark
// to the next and into the logo. The pointer pushes them, Copy bursts them, and the scroll sends them down into the terminal.
// Plain WebGL2, no libraries. With reduced motion it is the logo, standing still; without WebGL2 there is no picture.
(() => {
  const hero = document.querySelector('.hero'), canvas = hero?.querySelector('.space canvas'), seat = hero?.querySelector('.sculpt'); if (!canvas || !seat) return;
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true }); if (!gl) { canvas.remove(); return; }
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, label = seat.querySelector('.name'), space = canvas.parentNode;
  const N = 2700, WIDE = 3.4, D = 9, MOVE = 2.1, HOLD = 2.3;
  const VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 iA; layout(location=3) in vec4 iB; layout(location=4) in vec3 iCa; layout(location=5) in vec3 iCb; layout(location=6) in vec3 iR;
  uniform float uT, uTime, uScroll, uBurst; uniform vec2 uHalf, uShift, uTurn; uniform vec3 uMouse; out vec3 vPos, vNor, vCol, vLoc; out float vFly;
  mat3 turn(vec3 a, float g) { float c = cos(g), s = sin(g), t = 1. - c; return mat3(t*a.x*a.x+c, t*a.x*a.y+s*a.z, t*a.x*a.z-s*a.y, t*a.x*a.y-s*a.z, t*a.y*a.y+c, t*a.y*a.z+s*a.x, t*a.x*a.z+s*a.y, t*a.y*a.z-s*a.x, t*a.z*a.z+c); }
  void main() {
    float late = .5 * clamp(iA.x / 3.4 + .5, 0., 1.) + .16 * iR.x, e = clamp((uT - late * .62) / .55, 0., 1.); e = e * e * e * (e * (e * 6. - 15.) + 10.);
    float k = sin(3.14159 * e), size = mix(iA.w, iB.w, e) * (1. - .22 * k), a = iR.y * 6.283 + e * 2.6;
    vec3 p = mix(iA.xyz, iB.xyz, e); p += k * vec3(cos(a) * (.25 + iR.x * .55), sin(a) * (.25 + iR.z * .5), .5 + iR.z * 1.3);
    p.z += sin(p.x * 2.2 + p.y * 1.4 + uTime * 1.3) * .035; p += normalize(p + (iR - .5) * .6) * uBurst * (.5 + iR.x * 1.6);
    float cy = cos(uTurn.x), sy = sin(uTurn.x), cx = cos(uTurn.y), sx = sin(uTurn.y); mat3 R = mat3(1,0,0, 0,cx,sx, 0,-sx,cx) * mat3(cy,0,-sy, 0,1,0, sy,0,cy); p = R * p;
    vec2 d = p.xy - uMouse.xy; float near = exp(-dot(d, d) * 5.) * uMouse.z; p += vec3(normalize(d + 1e-4) * near * .34, near * .75);
    float f = clamp(uScroll * 1.7 - iR.x * .55 - (p.y + 1.7) * .12, 0., 1.), g = f * f; size *= 1. - smoothstep(.35, .95, f); p += vec3((iR.y - .5) * 2.6 * f, -5.2 * g * (.7 + iR.z * .5) + sin(f * 3.14) * .5 * iR.z, (iR.z - .4) * 3. * f);
    mat3 S = R * turn(normalize(iR - .5), (k * 3.4 + f * 7. + near * 1.3 + uBurst * 2.) * (.4 + iR.y));
    p += S * aPos * size; vPos = p; vNor = S * aNor; vLoc = aPos; vCol = mix(iCa, iCb, smoothstep(.3, .8, e)); vFly = max(k, near);
    float w = D - p.z; gl_Position = vec4(p.xy / uHalf * D + uShift * w, ((w - 1.) / 24. * 2. - 1.) * w, w);
  }`.replace(/\bD\b/g, D.toFixed(1));
  const FS = `#version 300 es
  precision highp float; in vec3 vPos, vNor, vCol, vLoc; in float vFly; out vec4 o;
  void main() {
    vec3 n = normalize(vNor), V = normalize(vec3(0., 0., 9.) - vPos), K = normalize(vec3(-.55, .8, .75)), B = normalize(vec3(.9, -.25, .3));
    float key = max(dot(n, K), 0.), back = max(dot(n, B), 0.), up = n.y * .5 + .5; vec3 q = abs(vLoc); float m = max(min(max(q.x, q.y), max(q.y, q.z)), min(max(q.x, q.z), max(q.x, q.y))), edge = smoothstep(.8, .97, m);
    vec3 c = vCol * (key * 1.02 + up * .16 + .07) + vCol * vec3(1., .62, .82) * back * .3 + vCol * edge * .13;
    c += pow(max(dot(n, normalize(K + V)), 0.), 42.) * .3 + pow(1. - max(dot(n, V), 0.), 5.) * .12 * vec3(1., .75, .9); c += vCol * vFly * .3; c *= mix(.62, 1., smoothstep(-1., .5, vPos.z + .4));
    c = c / (1. + max(max(c.r, c.g), c.b) * .16); o = vec4(pow(c, vec3(1. / 2.2)), 1.);
  }`;
  const prog = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); gl.attachShader(prog, x); } gl.linkProgram(prog);
  const U = {}; for (const n of ['uT', 'uTime', 'uScroll', 'uBurst', 'uHalf', 'uShift', 'uTurn', 'uMouse']) U[n] = gl.getUniformLocation(prog, n);

  // The forms. A mark is read from its own drawing on the page; the logo is written out, one letter a pixel.
  let salt = 7; const rnd = () => ((salt = (salt * 16807) % 2147483647) - 1) / 2147483646, lin = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
  const INK = { d: '#a04a80', p: '#f078be', w: '#f4f4f8', k: '#17171b', g: '#5c5c6c', b: '#3d3d4a' };
  const LOGO = ['.........ddddddddd.........', '.........ddddddddd.........', '.........ppppppppp.........', '.........ppwkpwkpp.........', '.........ppkkpkkpp.........', '.........ppppppppp.........', '.........ppppppppp.........', '..........ddddddd..........', '............ddd............', '...........................', '.ggggg.....wwwww.....wwwww.', '.ggggg.....wwwww.....wwwww.', '.ggggg.....wwwww.....wwwww.', '.ggggg.....wwwww.....wwwww.', 'bbbbbbbbbbbbbbbbbbbbbbbbbbb', 'bbbbbbbbbbbbbbbbbbbbbbbbbbb'];
  const solid = (cells, step, deep) => { const out = []; for (const [x, y, col] of cells) for (let z = 0; z < deep; z++) out.push([x, y, (z - (deep - 1) / 2) * step, step * 0.46, ...col]); return out; };
  const fill = (list) => {
    const at = [...list]; for (let i = at.length; i < N; i++) { const a = rnd() * 6.283, r = 1.75 + rnd() * 0.75, loose = i - list.length < 46; at.push([Math.cos(a) * r, (rnd() - 0.5) * 3.6, Math.sin(a) * r * 0.8, loose ? 0.012 + rnd() * 0.022 : 0, ...lin(loose && rnd() < 0.4 ? '#f078be' : '#8a8a96')]); }
    return at.slice(0, N).map((v) => [v[0] + rnd() * 0.5, v]).sort((a, b) => a[0] - b[0]).map((v) => v[1]);
  };
  const logo = () => { const s = WIDE * 1.08 / 54, cells = []; LOGO.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') for (let i = 0; i < 4; i++) cells.push([(x * 2 + (i & 1) - 26.5) * s, (15.5 - y * 2 - (i >> 1)) * s, lin(INK[ch])]); })); return fill(solid(cells, s, Math.floor((N - 70) / cells.length))); };
  const mark = async (svg) => {
    const G = 40, c = document.createElement('canvas'), copy = svg.cloneNode(true), col = getComputedStyle(svg).color; c.width = c.height = G * 4; copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); copy.setAttribute('width', G * 4); copy.setAttribute('height', G * 4); copy.style.color = col;
    const img = new Image(); img.src = 'data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(copy)); await img.decode(); const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, G * 4, G * 4); const px = g.getImageData(0, 0, G * 4, G * 4).data;
    const s = WIDE * 0.86 / G, cells = []; for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { let r = 0, gg = 0, b = 0, a = 0; for (let j = 0; j < 16; j++) { const i = ((y * 4 + (j >> 2)) * G * 4 + x * 4 + (j & 3)) * 4, w = px[i + 3]; r += px[i] * w; gg += px[i + 1] * w; b += px[i + 2] * w; a += w; } if (a > 16 * 255 * 0.46) cells.push([(x - G / 2 + 0.5) * s, (G / 2 - 0.5 - y) * s, [r, gg, b].map((v) => (v / a / 255) ** 2.2)]); }
    if (!cells.length) throw new Error('empty'); return { at: fill(solid(cells, s, Math.min(5, Math.max(1, Math.floor((N - 70) / cells.length))))), tint: col };
  };

  const cube = []; for (const [n, u, v] of [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) cube.push(...n.map((x, i) => x + a * u[i] + b * v[i]), ...n);
  const vao = gl.createVertexArray(), put = (loc, n, stride, off, div) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, stride, off); if (div) gl.vertexAttribDivisor(loc, 1); };
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(cube), gl.STATIC_DRAW); put(0, 3, 24, 0); put(1, 3, 24, 12);
  const data = new Float32Array(N * 17), buf = gl.createBuffer(); for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) data[i * 17 + 14 + j] = rnd();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); put(2, 4, 68, 0, 1); put(3, 4, 68, 16, 1); put(4, 3, 68, 32, 1); put(5, 3, 68, 44, 1); put(6, 3, 68, 56, 1);
  const load = (a, b) => { for (let i = 0; i < N; i++) { data.set(a[i].slice(0, 4), i * 17); data.set(b[i].slice(0, 4), i * 17 + 4); data.set(a[i].slice(4), i * 17 + 8); data.set(b[i].slice(4), i * 17 + 11); } gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); };

  const ours = { name: 'OpenFactory', title: 'OpenFactory', at: logo(), tint: '#f078be' }, forms = [ours], dust = ours.at.map((v) => { const a = rnd() * 6.283, r = 3 + rnd() * 3; return [Math.cos(a) * r, Math.sin(a) * r, (rnd() - 0.5) * 5, 0, v[4], v[5], v[6]]; });
  let now = 0, from = performance.now(), W = 1, H = 1, half = [1, 1], shift = [0, 0], unit = 100, visible = true, raf = 0, last = 0, clock = 0, mouse = null, push = 0, aim = [0, 0], lean = [0, 0], burst = 0;
  const show = (f) => { dispatchEvent(new CustomEvent('sculpt', { detail: f.title })); if (label) { label.classList.remove('in'); setTimeout(() => { label.textContent = f.name; label.classList.add('in'); }, calm ? 0 : 900); } space.style.setProperty('--tint', f.tint); };
  const place = () => { const c = canvas.getBoundingClientRect(), s = seat.getBoundingClientRect(), sharp = Math.min(devicePixelRatio || 1, 1.75); W = c.width; H = c.height; canvas.width = Math.round(W * sharp); canvas.height = Math.round(H * sharp); unit = Math.min(s.width / 3.5, s.height / 3.3); half = [W / 2 / unit, H / 2 / unit]; shift = [(s.left + s.width / 2 - c.left) / W * 2 - 1, 1 - (s.top + s.height / 2 - c.top) / H * 2]; if (calm) draw(1); };
  const draw = (t) => {
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.useProgram(prog); gl.bindVertexArray(vao);
    gl.uniform1f(U.uT, t); gl.uniform1f(U.uTime, clock); gl.uniform1f(U.uScroll, calm ? 0 : Math.min(1, Math.max(0, scrollY / Math.max(1, hero.offsetHeight * 0.8)))); gl.uniform1f(U.uBurst, burst); gl.uniform2f(U.uHalf, ...half); gl.uniform2f(U.uShift, ...shift);
    gl.uniform2f(U.uTurn, calm ? -0.4 : Math.sin(clock * 0.42) * 0.5 - 0.12 + lean[0] * 0.4, 0.16 + Math.sin(clock * 0.31) * 0.07 + lean[1] * 0.25); gl.uniform3f(U.uMouse, aim[0], aim[1], push); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, N);
  };
  const go = (n) => { const a = forms[now]; now = n; load(a.at, forms[n].at); show(forms[n]); last = from = performance.now(); };
  const step = (ms) => {
    raf = visible ? requestAnimationFrame(step) : 0; const dt = Math.min(0.05, (ms - last) / 1000); last = ms; clock += dt; let t = (ms - from) / 1000;
    if (t > MOVE + (forms[now] === ours ? HOLD + 1.4 : HOLD) && forms.length > 1) { go((now + 1) % forms.length); from = ms; t = 0; }
    const e = 1 - Math.exp(-dt * 7); if (mouse) { const c = canvas.getBoundingClientRect(), x = ((mouse[0] - c.left) / W * 2 - 1 - shift[0]) * half[0], y = (1 - (mouse[1] - c.top) / H * 2 - shift[1]) * half[1]; aim[0] += (x - aim[0]) * e * 1.6; aim[1] += (y - aim[1]) * e * 1.6; push += ((Math.hypot(x, y) < 2.6 ? 1 : 0) - push) * e; lean[0] += (Math.max(-1, Math.min(1, x / 5)) - lean[0]) * e * 0.5; lean[1] += (Math.max(-1, Math.min(1, -y / 4)) - lean[1]) * e * 0.5; } else push *= 1 - e;
    burst *= Math.exp(-dt * 3.2); draw(Math.min(1.2, t / MOVE * 1.05));
  };
  load(calm ? ours.at : dust, ours.at); show(ours); place(); new ResizeObserver(place).observe(hero); document.fonts?.ready.then(place);
  if (calm) return;
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') mouse = [e.clientX, e.clientY]; }, { passive: true }); document.documentElement.addEventListener('pointerleave', () => { mouse = null; });
  window.sculpt = (title) => { const n = title ? forms.findIndex((f) => f.title === title) : (now + 1) % forms.length; burst = 0.5; if (n >= 0 && n !== now) go(n); };
  document.querySelector('[data-copy="#msg"]')?.addEventListener('click', () => { burst = 0.9; });
  new IntersectionObserver(([e]) => { const was = visible; visible = e.isIntersecting; if (visible && (!was || !raf)) { from += was ? 0 : performance.now() - last; last = performance.now(); if (!raf) raf = requestAnimationFrame(step); } }).observe(canvas);
  (async () => { for (const [title, name] of [['Claude', 'Claude Code'], ['ChatGPT', 'Codex'], ['Grok', 'Grok'], ['Antigravity', 'Antigravity'], ['OpenCode', 'OpenCode']]) { const svg = hero.querySelector(`.with [title="${title}"] svg`); if (svg) try { forms.push({ name, title, ...await mark(svg) }); } catch { /* expected: a browser that cannot read the drawing keeps the other forms */ } } })();
})();
