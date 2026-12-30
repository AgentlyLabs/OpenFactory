// The light behind the page: it glides from one side to the other as the page scrolls, takes the colour of the part that is on the screen, and leans
// towards the pointer. On a touch screen it moves only when a new part comes in. With reduced motion it stands still.
(() => {
  const PARTS = { hero: ['pink', 0.76, 0.4], screen: ['green', 0.2, 0.5], does: ['amber', 0.82, 0.45], blocks: ['blue', 0.16, 0.5], files: ['green', 0.84, 0.5], rooms: ['violet', 0.2, 0.45], questions: ['pink', 0.8, 0.55],
    top: ['pink', 0.74, 0.4], 'factory-json': ['violet', 0.2], roles: ['pink', 0.8], workflows: ['blue', 0.2], schedules: ['violet', 0.8], extensions: ['green', 0.2], rules: ['amber', 0.8], board: ['blue', 0.2], limits: ['amber', 0.8], standard: ['green', 0.2], numbers: ['violet', 0.8], departments: ['blue', 0.2], commands: ['green', 0.8], yours: ['pink', 0.5] };
  const parts = [...document.querySelectorAll('main section[id], main > section, footer')].map((el) => ({ el, of: PARTS[el.id || el.classList[0]] ?? ['pink', 0.5, 0.7] }));
  if (!parts.length) return;
  const sky = document.createElement('div'); sky.className = 'sky'; sky.setAttribute('aria-hidden', 'true');
  const light = (name) => { const el = document.createElement('div'); el.className = name; const by = Object.fromEntries(['pink', 'blue', 'green', 'amber', 'violet'].map((c) => { const i = document.createElement('i'); i.className = c; el.append(i); return [c, i]; })); sky.append(el); return { el, by }; };
  const near = light('near'), far = light('far'); document.body.prepend(sky);
  const paint = (one, mix) => { for (const c in one.by) { const o = mix[c] ?? 0, el = one.by[c].style; el.opacity = o; el.visibility = o > 0.004 ? 'visible' : 'hidden'; } };
  const put = (one, x, y) => { one.el.style.transform = `translate3d(${(x * innerWidth).toFixed(1)}px,${(y * innerHeight).toFixed(1)}px,0)`; };
  const show = (a, b, t, dx = 0, dy = 0) => {
    const [ca, xa, ya = 0.5] = a, [cb, xb, yb = 0.5] = b, x = xa + (xb - xa) * t, y = ya + (yb - ya) * t;
    paint(near, ca === cb ? { [ca]: 1 } : { [ca]: 1 - t, [cb]: t }); paint(far, ca === cb ? { [ca]: 1 } : { [cb]: 1 - t, [ca]: t });
    put(near, x + dx, y + dy); put(far, 1 - x - dx * 0.6, 1.1 - y - dy * 0.6);
  };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still || matchMedia('(pointer: coarse)').matches) {
    show(parts[0].of, parts[1].of, 0); if (still) return;
    requestAnimationFrame(() => sky.classList.add('drifts'));
    const seen = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) { const i = parts.findIndex((p) => p.el === e.target); show(parts[i].of, parts[Math.min(i + 1, parts.length - 1)].of, 0); } }, { rootMargin: '-50% 0px -49% 0px' });
    for (const p of parts) seen.observe(p.el); return;
  }
  let at = scrollY, mx = 0, my = 0, px = 0, py = 0, busy = false;
  const measure = () => { for (const p of parts) { const r = p.el.getBoundingClientRect(); p.a = r.top + scrollY; p.b = r.bottom + scrollY; } wake(); };
  const draw = () => {
    const eye = at + innerHeight * 0.5; let i = parts.findIndex((p) => eye < p.b); if (i < 0) i = parts.length - 1;
    // Inside a part the light stays its own colour, and in the last stretch it goes over to the next one.
    const p = parts[i], next = parts[Math.min(i + 1, parts.length - 1)], room = Math.min(innerHeight * 0.6, (p.b - p.a) * 0.4), t = Math.min(1, Math.max(0, (eye - (p.b - room)) / room));
    show(p.of, next.of, t * t * (3 - 2 * t), px * 0.07, py * 0.07 - Math.sin((eye - p.a) / Math.max(1, p.b - p.a) * Math.PI) * 0.12);
  };
  const step = () => { at += (scrollY - at) * 0.09; px += (mx - px) * 0.05; py += (my - py) * 0.05; busy = Math.abs(scrollY - at) > 0.5 || Math.abs(mx - px) > 0.002 || Math.abs(my - py) > 0.002; draw(); if (busy) requestAnimationFrame(step); };
  const wake = () => { if (!busy) { busy = true; requestAnimationFrame(step); } };
  addEventListener('scroll', wake, { passive: true }); addEventListener('resize', measure); addEventListener('load', measure);
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; wake(); }, { passive: true });
  new ResizeObserver(measure).observe(document.body); measure();
})();
