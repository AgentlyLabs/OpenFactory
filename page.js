// Copying, the live terminal, and the stars of the repository.
for (const b of document.querySelectorAll('[data-copy]')) {
  const words = b.querySelector('span'), was = words.textContent, art = b.querySelector('svg'), icon = art.innerHTML;
  b.onclick = async () => {
    try { await navigator.clipboard.writeText(document.querySelector(b.dataset.copy).textContent); words.textContent = 'Copied'; art.innerHTML = '<path d="m5 12.5 4.5 4.5L19 7.5"/>'; b.classList.add('did'); } catch { words.textContent = 'Select and copy it'; }
    setTimeout(() => { words.textContent = was; art.innerHTML = icon; b.classList.remove('did'); }, 1800);
  };
}

// The terminal: every screen in demo.js was drawn by the program itself. It plays until somebody takes the keys.
const box = document.querySelector('[data-live]');
const glass = box?.querySelector('.glass'), pre = glass?.querySelector('pre'), who = box?.querySelector('.who'), spots = [...(box?.querySelectorAll('[data-spot]') ?? [])];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const NAMES = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'return', Escape: 'escape', c: 'c', a: 'a', f: 'f', t: 't', o: 'o', '/': '/', s: 's', d: 'd' };
if (!box) ; // the page of the spec has no terminal
else if (!window.DEMO) box.hidden = true;
else {
  const all = window.DEMO;
  const small = matchMedia('(max-width: 760px)');
  let d, state, playing = !calm, at = 0, seen = false, timer;
  // Whole pixels, so no line shows between two rows of a drawing.
  const fit = () => { pre.style.fontSize = '10px'; const probe = document.createElement('span'); probe.textContent = '0'.repeat(50); pre.append(probe); const one = probe.getBoundingClientRect().width / 500; probe.remove(); const pad = parseFloat(getComputedStyle(glass).paddingLeft) * 2; pre.style.fontSize = Math.floor((glass.clientWidth - pad) / d.cols / one * 100) / 100 + 'px'; pre.style.setProperty('--h', Math.round(parseFloat(pre.style.fontSize) * 1.2) + 'px'); };
  const draw = (f) => { pre.innerHTML = d.frames[f].map((i) => d.lines[i]).join('\n'); };
  const light = (k) => { for (const s of spots) s.setAttribute('aria-pressed', s.dataset.spot === k); };
  const rest = () => { draw(d.states[state].f); light(Object.keys(d.spots).find((k) => d.spots[k] === state)); };
  const size = () => { d = small.matches ? all.small : all.big; state = d.spots.accounts; at = 0; draw(d.states[state].f); fit(); if (!playing) rest(); };
  const play = () => { clearTimeout(timer); if (!playing || !seen) return; const [f, ms, k] = d.demo[at]; draw(f); light(k); at = (at + 1) % d.demo.length; timer = setTimeout(play, ms); };
  const take = () => { if (playing) { playing = false; clearTimeout(timer); } who.textContent = 'You have the keys'; box.classList.add('taken'); };
  const key = (k) => { take(); const to = d.states[state].k[k]; if (to !== undefined) state = to; rest(); };
  for (const s of spots) s.onclick = (e) => { take(); state = d.spots[s.dataset.spot]; rest(); if (e.detail) glass.focus({ preventScroll: true }); };
  for (const b of box.querySelectorAll('[data-key]')) b.onclick = () => key(b.dataset.key);
  glass.onpointerdown = () => { if (playing) { state = d.spots[spots.find((s) => s.getAttribute('aria-pressed') === 'true')?.dataset.spot ?? 'accounts']; key(''); } };
  glass.onkeydown = (e) => { const k = NAMES[e.key]; if (k && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); key(k); } };
  size(); small.onchange = size; addEventListener('resize', fit); document.fonts?.ready.then(fit);
  if (calm) who.textContent = 'Click it and use your arrow keys';
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; play(); }, { threshold: 0.25 }).observe(glass);
}

fetch('https://api.github.com/repos/AgentlyLabs/OpenFactory').then((r) => (r.ok ? r.json() : null)).then((d) => {
  if (!Number.isFinite(d?.stargazers_count)) return;
  for (const b of document.querySelectorAll('[data-stars]')) { b.textContent = d.stargazers_count.toLocaleString('en'); b.closest('.stars').hidden = false; }
}).catch(() => {});

// The film opens over the page, and stops when it is closed.
{ const film = document.querySelector('dialog.film'), open = document.querySelector('[data-film]'), v = film?.querySelector('video');
  if (film && open) { open.onclick = () => { film.showModal(); v.play().catch(() => {}); }; film.onclick = (e) => { if (e.target === film || e.target.closest('.shut')) film.close(); }; film.onclose = () => v.pause(); } }
