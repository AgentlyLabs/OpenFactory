// The window with the app in it. The real program runs beside this page, on made-up data (terminal/app.js). Here is what the person sees and touches.
const box = document.querySelector('[data-live]'), glass = box.querySelector('.glass'), pre = glass.querySelector('pre'), words = glass.querySelector('textarea');
const spots = [...box.querySelectorAll('[data-spot]')], small = matchMedia('(max-width: 760px)'), from = document.currentScript.src;
const NAMES = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'return', Escape: 'escape', Backspace: 'backspace', Delete: 'delete', Tab: 'tab', ' ': 'space', PageUp: 'pageup', PageDown: 'pagedown', Home: 'home', End: 'end' };
let app, lines = [], one = 1, tall = 1, cols, high, types = false;
const send = (m) => app?.postMessage(m);
const size = () => { [cols, high] = small.matches ? [64, 44] : [132, 38]; };
// Measured before any scaling: the window may still be moving in. Whole pixels, so no line shows between two rows of a drawing.
const fit = () => { pre.style.fontSize = '10px'; const probe = document.createElement('span'); probe.textContent = '0'.repeat(400); pre.append(probe); const w = probe.offsetWidth / 4000; probe.remove(); const pad = parseFloat(getComputedStyle(glass).paddingLeft) * 2, px = Math.floor((glass.clientWidth - pad) / cols / w * 100) / 100; pre.style.fontSize = px + 'px'; one = w * px; tall = Math.round(px * 1.2); pre.style.setProperty('--h', tall + 'px'); pre.style.height = tall * high + 'px'; };
const rows = () => { pre.textContent = ''; lines = Array.from({ length: high }, () => pre.appendChild(document.createElement('div'))); };
const start = () => {
  if (app) return; app = new Worker(new URL('terminal/app.js' + new URL(from).search, from));
  app.onmessage = ({ data: m }) => {
    if (m.rows) { if (!lines.length) rows(); for (const [y, h] of m.rows) if (lines[y]) lines[y].innerHTML = h; }
    if (m.spot !== undefined) { for (const s of spots) { const on = s.dataset.spot === m.spot; s.setAttribute('aria-pressed', on); if (on) { const l = s.parentElement; l.scrollTo({ left: s.offsetLeft - l.offsetLeft - (l.clientWidth - s.offsetWidth) / 2, behavior: 'smooth' }); } } types = m.types; box.classList.toggle('types', types); }
    if (m.over !== undefined) glass.style.cursor = m.over ? 'pointer' : '';
  };
  app.onerror = () => box.classList.add('still');
  send({ do: 'start', w: cols, h: high });
};
size(); fit(); document.fonts?.ready.then(fit); document.fonts?.addEventListener('loadingdone', fit);
new IntersectionObserver((e, eye) => { if (e.some((x) => x.isIntersecting)) { eye.disconnect(); start(); } }, { rootMargin: '900px' }).observe(box);
small.onchange = () => { size(); if (app) { rows(); send({ do: 'size', w: cols, h: high }); } fit(); }; addEventListener('resize', fit);
const key = (name, more = {}) => send({ do: 'key', key: { name, sequence: name, ...more } });
const type = (t, fast) => { for (const c of t) c === '\n' ? key('return') : send({ do: 'key', char: c, fast, key: { name: c === ' ' ? 'space' : /[a-z0-9]/i.test(c) ? c.toLowerCase() : undefined, sequence: c, shift: c !== c.toLowerCase() } }); };
const cell = (e) => { const r = pre.getBoundingClientRect(), s = r.height / pre.offsetHeight; return { y: Math.floor((e.clientY - r.top) / tall / s), x: Math.floor((e.clientX - r.left) / one / s) }; };
const inside = (c) => c.y >= 0 && c.x >= 0 && c.y < high && c.x < cols;
let last = '', soon;
glass.onpointermove = (e) => { if (e.pointerType === 'touch') return; const c = cell(e), now = c.y + ' ' + c.x; if (now === last || !inside(c)) return; last = now; clearTimeout(soon); soon = setTimeout(() => send({ do: 'over', ...c }), 60); };
glass.onclick = (e) => { const c = cell(e); if (e.target === words) return; glass.focus({ preventScroll: true }); if (inside(c)) send({ do: 'click', ...c }); };
for (const s of spots) s.onclick = (e) => { start(); send({ do: 'spot', name: s.dataset.spot }); if (e.detail) glass.focus({ preventScroll: true }); };
for (const b of document.querySelectorAll('[data-key]')) b.onclick = () => key(b.dataset.key);
glass.onkeydown = (e) => {
  if (e.metaKey || e.isComposing || e.target === words && e.key.length === 1) return; const k = NAMES[e.key];
  if (e.key === 'Tab' && e.shiftKey && !types) return; // the way out of the window
  if (k === 'space') { e.preventDefault(); type(' '); } else if (k) { e.preventDefault(); key(k, { shift: e.shiftKey, ctrl: e.ctrlKey, meta: e.altKey }); } else if (e.ctrlKey && e.key.length === 1) { e.preventDefault(); key(e.key.toLowerCase(), { ctrl: true }); } else if (e.key.length === 1) { e.preventDefault(); type(e.key); }
};
glass.addEventListener('paste', (e) => { e.preventDefault(); type(e.clipboardData.getData('text').slice(0, 2000).replace(/\s+/g, ' '), true); });
// On a phone the keyboard opens for a real field, so there is one behind the button.
const board = document.querySelector('[data-type]'); board.onclick = () => words.focus({ preventScroll: true });
words.oninput = () => { type(words.value.replace(/\n/g, '')); words.value = ''; };
window.terminal = { send, text: () => lines.map((l) => l.textContent), cell: () => ({ one, tall }) };
