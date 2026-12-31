// The light behind the page is one furnace. It starts behind the logo, sinks to the bottom edge with the first scroll and stays there, turning slowly from
// pink to plum on the way down. Scrolling makes it swell and throw sparks, and the pointer lights the blocks it passes. Nothing moves when nobody does.
(() => {
  const sky = document.createElement('div'); sky.className = 'sky'; sky.setAttribute('aria-hidden', 'true');
  sky.innerHTML = '<i class="lamp"></i><i class="fire"></i><i class="fire late"></i><canvas></canvas>'; document.body.prepend(sky);
  const [lamp, fire, late, canvas] = sky.children, root = document.documentElement, clamp = (x) => Math.min(1, Math.max(0, x)), ease = (t) => t * t * (3 - 2 * t);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
  const light = (y, heat) => {
    const gone = ease(clamp(y / (innerHeight * 0.9))), way = clamp(y / Math.max(1, root.scrollHeight - innerHeight));
    lamp.style.opacity = 1 - gone; lamp.style.transform = `translate3d(${-gone * 14}vw,${gone * 46}vh,0)`;
    const size = `translate3d(0,${(1 - gone) * 34}%,0) scale(${1 + heat * 0.08},${1 + heat * 0.32})`, glow = (0.35 + 0.65 * gone) * (0.8 + heat * 0.2);
    fire.style.transform = late.style.transform = size; fire.style.opacity = glow * (1 - way * 0.75); late.style.opacity = glow * way;
  };
  if (still) { light(innerHeight * 0.4, 0); return; }
  const CELL = 22, cells = new Map(), pen = canvas.getContext('2d'); let sharp = 1, at = scrollY, last = scrollY, heat = 0, busy = false, px = -1, py = -1, before = performance.now();
  const warm = (cx, cy, by, max = 1) => { const k = `${cx},${cy}`, c = cells.get(k); if (c) c.h = Math.min(max, c.h + by); else if (cells.size < 420) cells.set(k, { cx, cy, h: Math.min(max, by), tone: Math.random() }); };
  const fit = () => { sharp = Math.min(2, devicePixelRatio || 1); canvas.width = innerWidth * sharp; canvas.height = innerHeight * sharp; wake(); };
  const paint = (dt) => {
    pen.setTransform(sharp, 0, 0, sharp, 0, 0); pen.clearRect(0, 0, innerWidth, innerHeight);
    for (const [k, c] of cells) {
      c.h -= dt * (c.up ? 0.55 : 0.8); if (c.up) c.lift = (c.lift ?? 0) + dt * c.up; if (c.h <= 0) { cells.delete(k); continue; }
      const y = c.cy * CELL - scrollY - (c.lift ?? 0); if (y < -CELL || y > innerHeight) continue;
      const s = (CELL - 5) * (c.up ? 0.5 : 0.7 + 0.3 * c.h); pen.fillStyle = `rgba(${c.tone > 0.72 ? '190,122,236' : '240,120,190'},${(ease(clamp(c.h)) * (c.up ? 0.6 : 0.26)).toFixed(3)})`;
      pen.fillRect(c.cx * CELL + (CELL - s) / 2, y + (CELL - s) / 2, s, s);
    }
  };
  const step = (now) => {
    const dt = Math.min(0.05, (now - before) / 1000); before = now; const moved = Math.abs(scrollY - last); last = scrollY;
    at += (scrollY - at) * (1 - Math.exp(-dt * 7)); heat += (clamp(moved / 60) - heat) * (1 - Math.exp(-dt * (moved ? 6 : 1.8)));
    if (!touch && heat > 0.12 && Math.random() < heat * dt * 34) { const cx = Math.floor(((Math.random() + Math.random()) / 2) * innerWidth / CELL), cy = Math.floor((scrollY + innerHeight - 8) / CELL); cells.set(`s${now}`, { cx, cy, h: 1, tone: Math.random(), up: 90 + Math.random() * 150 }); }
    light(at, heat); if (!touch) paint(dt); busy = cells.size > 0 || heat > 0.004 || Math.abs(scrollY - at) > 0.5; if (busy) requestAnimationFrame(step);
  };
  const wake = () => { if (!busy) { busy = true; before = performance.now(); requestAnimationFrame(step); } };
  addEventListener('scroll', wake, { passive: true }); addEventListener('resize', touch ? wake : fit);
  addEventListener('landed', () => lamp.animate([{ scale: 1 }, { scale: 1.32, offset: 0.2 }, { scale: 1 }], { duration: 1500, easing: 'ease-out' }));
  if (touch) { canvas.remove(); wake(); return; }
  addEventListener('pointermove', (e) => {
    const x = e.clientX, y = e.clientY + scrollY; if (px < 0) { px = x; py = y; } const far = Math.hypot(x - px, y - py), n = Math.min(14, Math.ceil(far / CELL));
    for (let i = 1; i <= n; i++) { const cx = Math.floor((px + (x - px) * i / n) / CELL), cy = Math.floor((py + (y - py) * i / n) / CELL); warm(cx, cy, 0.7); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (Math.random() < 0.45) warm(cx + dx, cy + dy, 0.35, 0.7); }
    px = x; py = y; wake();
  }, { passive: true });
  addEventListener('sparks', ({ detail: { x, y, n } }) => { for (let i = 0; i < n; i++) cells.set(`b${performance.now()}${i}`, { cx: Math.floor(x / CELL + (Math.random() - 0.5) * (n > 20 ? 16 : 5)), cy: Math.floor((y + scrollY) / CELL), h: 0.8 + Math.random() * 0.5, tone: Math.random(), up: 70 + Math.random() * 260 }); wake(); });
  fit();
})();
