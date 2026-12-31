// Copying, the live terminal, and the stars of the repository.
for (const b of document.querySelectorAll('[data-copy]')) {
  const words = b.querySelector('span'), was = words.textContent, art = b.querySelector('svg'), icon = art.innerHTML;
  b.onclick = async () => {
    try { await navigator.clipboard.writeText(document.querySelector(b.dataset.copy).textContent); words.textContent = 'Copied'; art.innerHTML = '<path d="m5 12.5 4.5 4.5L19 7.5"/>'; b.classList.add('did'); } catch { words.textContent = 'Select and copy it'; }
    setTimeout(() => { words.textContent = was; art.innerHTML = icon; b.classList.remove('did'); }, 1800);
  };
}

// The terminal: every screen in demo.js was drawn by the program itself. It opens on the app, and answers clicks and keys.
const box = document.querySelector('[data-live]');
const glass = box?.querySelector('.glass'), pre = glass?.querySelector('pre'), spots = [...(box?.querySelectorAll('[data-spot]') ?? [])];
const NAMES = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'return', Escape: 'escape', c: 'c', a: 'a', f: 'f', t: 't', o: 'o', '/': '/', s: 's', d: 'd' };
if (!box) ; // the page of the spec has no terminal
else if (!window.DEMO) box.hidden = true;
else {
  const all = window.DEMO, small = matchMedia('(max-width: 760px)');
  let d, state, one = 1, tall = 1, timer;
  // Whole pixels, so no line shows between two rows of a drawing.
  const fit = () => { pre.style.fontSize = '10px'; const probe = document.createElement('span'); probe.textContent = '0'.repeat(50); pre.append(probe); const w = probe.getBoundingClientRect().width / 500; probe.remove(); const pad = parseFloat(getComputedStyle(glass).paddingLeft) * 2, px = Math.floor((glass.clientWidth - pad) / d.cols / w * 100) / 100; pre.style.fontSize = px + 'px'; one = w * px; tall = Math.round(px * 1.2); pre.style.setProperty('--h', tall + 'px'); };
  const rest = () => { pre.innerHTML = d.frames[d.states[state].f].map((i) => d.lines[i]).join('\n'); for (const s of spots) s.setAttribute('aria-pressed', d.spots[s.dataset.spot] === state); };
  const go = (to) => { clearTimeout(timer); if (to !== undefined) { state = to; rest(); } };
  const size = () => { d = small.matches ? all.small : all.big; go(d.spots.accounts); fit(); };
  const key = (k) => go(d.states[state].k[k]);

  // What a screen says in each cell, and the row or the card that is chosen on it.
  const seen = new Map();
  const read = (n) => {
    const f = d.states[n].f; if (seen.has(d.frames[f])) return seen.get(d.frames[f]);
    const rows = d.frames[f].map((i) => { const t = document.createElement('template'); t.innerHTML = d.lines[i]; const cells = []; for (const b of t.content.childNodes) for (const c of b.textContent) cells.push([c, b.className === 'y-a']); return cells; });
    const text = rows.map((r) => r.map((c) => c[0]).join('')), chosen = [];
    rows.forEach((r, y) => r.forEach(([c, on], x) => {
      if (c === '▎') { let to = x + 1; while (to < r.length && r[to][0] !== '│') to++; chosen.push([y, y, x, x < 34 && !small.matches ? 33 : to]); }
      if (c === '╭' && on) { const to = r.findIndex((e, k) => k > x && e[0] === '╮'); let low = y; while (low < rows.length && rows[low][x]?.[0] !== '╰') low++; if (to > 0 && low < rows.length) chosen.push([y, low, x, to]); }
    }));
    const page = { text, chosen }; seen.set(d.frames[f], page); return page;
  };
  const holds = (n, y, x) => read(n).chosen.some(([a, b, l, r]) => y >= a && y <= b && x >= l && x <= r);
  // Where a click leads: to a place by its name, else to the row or card under it, found the way the arrow keys would.
  const HEADS = { CHATS: 'chat', USAGE: 'usage', ACCOUNTS: 'accounts', FACTORIES: 'factory' };
  const TABS = { Overview: 'factory', Performance: 'numbers', Numbers: 'numbers', Work: 'work', Setup: 'setup' };
  const KEYS = [['enter', 'return'], ['esc', 'escape'], ['s usage', 's'], ['t new', 't'], ['c ', 'c'], ['a ', 'a'], ['f ', 'f']];
  const lead = (y, x) => {
    const { text } = read(state), row = text[y] ?? '';
    if (/\w/.test(row) && /↑↓|esc /.test(row)) { let at = 0; for (const part of row.split(/ {3,}/)) { const from = row.indexOf(part, at); at = from + part.length; if (x >= from && x <= at) { const k = KEYS.find(([w]) => part.trimStart().startsWith(w))?.[1]; const to = d.states[state].k[k]; return to === undefined ? null : [to]; } } return null; }
    if (y === 0) { const m = /● \d+ for you/.exec(row); return m && x >= m.index && x < m.index + m[0].length ? [d.spots.work] : null; }
    for (const m of row.matchAll(/(?<= {2})(Overview|Performance|Work|Numbers|Setup)( \d+)?(?= {2})/g)) if (/Overview.*Performance.*Setup/.test(row) && x >= m.index - 1 && x <= m.index + m[0].length) return [d.spots[TABS[m[1]]]];
    if (!small.matches && x < 33) { if (/New chat/.test(row.slice(0, 33))) return [d.spots.home]; if (!row.slice(0, 33).trim()) return null; for (let r = y; r > 0; r--) { const h = /^ +([A-Z]{5,})\b/.exec(text[r])?.[1]; if (HEADS[h]) return [d.spots[HEADS[h]]]; } return null; }
    if (holds(state, y, x)) { const to = d.states[state].k.return; return to === undefined ? null : [to]; }
    const title = (n) => read(n).text[2].slice(small.matches ? 0 : 34), was = new Map([[state, 0]]), line = [state];
    for (const n of line) { if (was.get(n) > 7) break; for (const k of ['down', 'up', 'left', 'right']) { const to = d.states[n].k[k]; if (to === undefined || was.has(to) || title(to) !== title(state)) continue; if (holds(to, y, x)) return [to, d.states[to].k.return]; was.set(to, was.get(n) + 1); line.push(to); } }
    return null;
  };
  const cell = (e) => { const r = pre.getBoundingClientRect(); return [Math.floor((e.clientY - r.top) / tall), Math.floor((e.clientX - r.left) / one)]; };
  let last = '';
  glass.onpointermove = (e) => { if (e.pointerType === 'touch') return; const [y, x] = cell(e), now = state + ' ' + y + ' ' + x; if (now !== last) { last = now; glass.style.cursor = lead(y, x) ? 'pointer' : ''; } };
  glass.onclick = (e) => { const to = lead(...cell(e)); if (!to) return; last = ''; go(to[0]); if (to[1] !== undefined) timer = setTimeout(() => go(to[1]), 170); };
  for (const s of spots) s.onclick = (e) => { go(d.spots[s.dataset.spot]); if (e.detail) glass.focus({ preventScroll: true }); };
  for (const b of box.querySelectorAll('[data-key]')) b.onclick = () => key(b.dataset.key);
  glass.onkeydown = (e) => { const k = NAMES[e.key]; if (k && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); key(k); } };
  size(); small.onchange = size; addEventListener('resize', fit); document.fonts?.ready.then(fit);
  window.terminal = { lead, read, get state() { return state; }, get d() { return d; } };
}

fetch('https://api.github.com/repos/AgentlyLabs/OpenFactory').then((r) => (r.ok ? r.json() : null)).then((d) => {
  if (!Number.isFinite(d?.stargazers_count)) return;
  for (const b of document.querySelectorAll('[data-stars]')) { b.textContent = d.stargazers_count.toLocaleString('en'); b.closest('.stars').hidden = false; }
}).catch(() => {});

// The film opens over the page, and stops when it is closed.
{ const film = document.querySelector('dialog.film'), open = document.querySelector('[data-film]'), v = film?.querySelector('video');
  if (film && open) { open.onclick = () => { film.showModal(); v.play().catch(() => {}); }; film.onclick = (e) => { if (e.target === film || e.target.closest('.shut')) film.close(); }; film.onclose = () => v.pause(); } }
