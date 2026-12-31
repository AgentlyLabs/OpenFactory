// The page moves with the scroll: headings light up word by word, the terminal stands up, cards rise into place, and a
// block travels down the handover. Everything is plain and in place without this file or with reduced motion.
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const root = document.documentElement, all = (q) => [...document.querySelectorAll(q)], items = [], clamp = (x) => Math.min(1, Math.max(0, x)), out = (x) => 1 - (1 - x) ** 3;
  root.classList.add('moves');
  // from and to say where the element's top is on the screen, as a share of its height, when it starts and when it is done
  const track = (el, from, to, draw, tall = false) => items.push({ el, from, to, draw, tall, p: -1 });
  for (const h of all('section:not(.hero) h2, .relay h3')) {
    const words = []; const split = (node) => { for (const n of [...node.childNodes]) { if (n.nodeType === 1) split(n); else if (n.nodeType === 3 && n.data.trim()) { const f = document.createDocumentFragment(); for (const part of n.data.split(/(\s+)/)) { if (!part.trim()) { f.append(part); continue; } const w = document.createElement('i'); w.className = 'lit'; w.textContent = part; words.push(w); f.append(w); } n.replaceWith(f); } } }; split(h);
    track(h, 0.95, 0.5, (p) => words.forEach((w, i) => { const q = out(clamp(p * (words.length + 3) / 4 - i / 4 + 0)); w.style.opacity = 0.1 + 0.9 * q; w.style.transform = q < 1 ? `translateY(${(1 - q) * 14}px)` : ''; }));
  }
  const rise = (el, late = 0) => track(el, 1.02 - late * 0.05, 0.7 - late * 0.05, (p) => { const q = out(p); el.style.opacity = q; el.style.transform = p < 1 ? `translateY(${(1 - q) * 90}px) scale(${0.94 + 0.06 * q})` : ''; });
  all('.bento > .card').forEach((el) => rise(el, el.classList.contains('w7') ? 1 : 0)); all('.grid > li').forEach((el, i) => rise(el, i % 3)); all('.belt, .tree').forEach((el) => rise(el)); all('.head p, .relay > div > p, .relay dl > *, .rooms .sub, .rooms .cta, .app, .shots, .own li, .own-box, .faq details').forEach((el) => rise(el));
  all('.pic img').forEach((el) => track(el, 1, 0.15, (p) => { el.style.transform = `scale(${1.22 - 0.22 * p})`; }));
  const machine = document.querySelector('.machine');
  if (machine) track(machine, 1, 0.3, (p) => { const q = out(p); machine.style.transform = p < 1 ? `perspective(1500px) rotateX(${(1 - q) * 26}deg) scale(${0.88 + 0.12 * q})` : ''; });
  const list = document.querySelector('.relay ol'); if (list) {
    const rider = document.createElement('s'), hands = [...list.children]; rider.className = 'rider'; rider.setAttribute('aria-hidden', 'true'); list.append(rider);
    track(list, 0.72, 0.42, (p) => { const y = p * list.offsetHeight; rider.style.transform = `translateY(${Math.min(y, list.offsetHeight - 40)}px)`; rider.style.opacity = p > 0.01 && p < 0.985 ? 1 : 0; for (const li of hands) li.classList.toggle('on', y >= li.offsetTop - 4); }, true);
  }
  // Chips arrive one by one, the wordmark at the end fills in block by block, and a card's edge lights up under the pointer.
  const chips = all('.chips li[data-said]'); if (chips.length) track(chips[0].parentNode, 0.82, 0.42, (p) => chips.forEach((c, i) => { const q = out(clamp(p * 2.2 - i * 0.24)); c.style.opacity = q; c.style.transform = q < 1 ? `translateY(${(1 - q) * 26}px) scale(${0.8 + 0.2 * q})` : ''; }));
  const sign = document.querySelector('footer .word'); if (sign) track(sign, 1, 0.72, (p) => { sign.style.clipPath = p < 1 ? `inset(0 ${100 - Math.round(p * 52) / 52 * 100}% 0 0)` : ''; });
  for (const c of all('.card, .grid > li')) c.addEventListener('pointermove', (e) => { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', `${e.clientX - r.left}px`); c.style.setProperty('--my', `${e.clientY - r.top}px`); }, { passive: true });
  // On a touch screen nothing follows the finger: each part plays once, by the clock, when it comes into view.
  if (matchMedia('(pointer: coarse)').matches) {
    const run = (i) => { const from = performance.now(), ms = i.tall ? 2600 : 750, go = (now) => { const p = clamp((now - from) / ms); i.draw(p); if (p < 1) requestAnimationFrame(go); }; requestAnimationFrame(go); };
    const seen = new IntersectionObserver((list) => { for (const e of list) { const above = e.boundingClientRect.bottom < 0; if (!e.isIntersecting && !above) continue; seen.unobserve(e.target); for (const i of items) if (i.el === e.target) above ? i.draw(1) : run(i); } }, { rootMargin: '0px 0px -6% 0px' });
    for (const i of items) { i.draw(0); seen.observe(i.el); } return;
  }
  let at = scrollY, busy = false;
  const measure = () => {
    const max = root.scrollHeight - innerHeight; for (const i of items) { let y = 0; for (let e = i.el; e; e = e.offsetParent) y += e.offsetTop; i.a = y - innerHeight * i.from; i.b = Math.min(y + (i.tall ? i.el.offsetHeight : 0) - innerHeight * i.to, max - 2); if (i.b <= i.a) i.a = i.b - 200; i.p = -1; } draw(); };
  const draw = () => { for (const i of items) { const p = clamp((at - i.a) / (i.b - i.a)); if (p !== i.p) { i.p = p; i.draw(p); } } };
  const step = () => { at += (scrollY - at) * 0.16; if (Math.abs(scrollY - at) < 0.4) { at = scrollY; busy = false; } draw(); if (busy) requestAnimationFrame(step); };
  addEventListener('scroll', () => { if (!busy) { busy = true; requestAnimationFrame(step); } }, { passive: true });
  addEventListener('resize', measure); addEventListener('load', measure); new ResizeObserver(measure).observe(document.body); measure();
})();
