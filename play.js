// What a click does. Every part answers one: the sculpture and the AI marks, the rings, the lists in the terminal pictures,
// the steps, the four workers, the six blocks and the handovers. Without this file the page still says everything.
(() => {
  const $ = (q, el = document) => el.querySelector(q), all = (q, el = document) => [...el.querySelectorAll(q)], calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const move = (el, frames, ms, more) => { if (!calm) el.animate(frames, { duration: ms, easing: 'cubic-bezier(.2,.8,.2,1)', ...more }); };
  const tap = (el, name, act) => {
    el.classList.add('tap'); if (el.tagName !== 'BUTTON') { el.tabIndex = 0; el.setAttribute('role', 'button'); el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(e); } }); }
    if (name) el.setAttribute('aria-label', name); el.addEventListener('click', act);
  };
  const pressed = (list, one) => list.forEach((el) => el.setAttribute('aria-pressed', el === one));

  // The hero: a mark in the box builds that mark, the sculpture itself goes on to the next one.
  const seat = $('.sculpt'); if (seat && window.sculpt) { seat.addEventListener('click', () => window.sculpt()); seat.classList.add('tap'); all('.with [title]').forEach((el) => tap(el, `Show ${el.title}`, () => window.sculpt(el.title))); }

  // The dots below it say which mark this is; copying the message moves the three steps on by one.
  if (seat && window.sculpt) {
    const dots = document.createElement('span'), TURN = ['OpenFactory', 'Claude', 'ChatGPT', 'Grok', 'Antigravity', 'OpenCode']; dots.className = 'dots-of';
    const each = TURN.map((name, i) => { const d = document.createElement('button'); d.type = 'button'; d.tabIndex = -1; d.title = name; d.classList.toggle('on', !i); d.addEventListener('click', (e) => { e.stopPropagation(); window.sculpt(name); }); dots.append(d); return d; }); seat.append(dots);
    addEventListener('sculpt', (e) => each.forEach((d) => d.classList.toggle('on', d.title === e.detail)));
  }
  $('[data-copy="#msg"]')?.addEventListener('click', () => { const [one, two] = all('.begin li'); one.classList.add('did'); two.classList.add('next'); });
  const places = all('header nav a').map((a) => [a, $(a.getAttribute('href'))]).filter((x) => x[1]), near = new IntersectionObserver((seen) => { for (const e of seen) places.find((x) => x[1] === e.target)[0].classList.toggle('here', e.isIntersecting); }, { rootMargin: '-35% 0px -60%' }); places.forEach((x) => near.observe(x[1]));
  if (matchMedia('(pointer: coarse)').matches) { const u = $('.live .under p'); if (u) u.textContent = 'The real app with sample data. Tap a page, or use the keys.'; }

  // The rings fill when they come into view, and again on a click, which says what they show.
  const chips = all('.chips li[data-said]'), said = $('.chips .said'), fill = (li) => all('.arc', li).forEach((a, i) => move(a, [{ strokeDasharray: '0 100' }, { strokeDasharray: getComputedStyle(a).strokeDasharray }], 1100 + i * 250));
  chips.forEach((li) => tap(li, '', () => { pressed(chips, li); fill(li); said.textContent = li.dataset.said; const row = takes.filter((r) => r.getAttribute('aria-label').startsWith(`${li.textContent},`)).at(-1); if (row) row.click(); else pressed(takes, null); move(said, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], 350); }));
  if (chips.length) new IntersectionObserver(([e], me) => { if (e.isIntersecting) { chips.forEach(fill); me.disconnect(); } }, { threshold: 0.6 }).observe(chips[2]);

  // The terminal pictures: each line becomes a row of its own that can be taken, and is drawn again in place.
  const rows = (pre) => { if (!pre) return []; pre.setAttribute('role', 'group'); pre.innerHTML = pre.innerHTML.split('\n').map((l) => `<span class="row">${l}</span>`).join('\n'); 
    // A finger rarely hits one line of a small picture: the nearest line that can be taken answers.
    pre.addEventListener('click', (e) => { if (e.target.closest('.tap')) return; let best = null, far = 26; for (const r of all('.row.tap[tabindex]', pre)) { const q = r.getBoundingClientRect(), d = Math.abs(q.top + q.height / 2 - e.clientY); if (d < far) { far = d; best = r; } } best?.click(); });
    return all('.row', pre); };
  const safe = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'), b = (c, s) => `<b class=z-${c}>${safe(s)}</b>`;
  const chat = rows($('#chat pre')), top = chat.findIndex((r) => / Model /.test(r.textContent)), models = top < 0 ? [] : chat.slice(top + 2, top + 10), was = models.map((r) => r.textContent), ask = chat.find((r) => /Say something/.test(r.textContent));
  models.forEach((r, i) => tap(r, `Use ${was[i].replace(/[│▎]/g, '').trim().split(/\s{2,}/)[0]}`, () => {
    models.forEach((m, k) => { const inner = was[k].slice(4, 71); m.innerHTML = b(0, '  ') + b('a', '│') + (k === i ? `<b class=z-b><i>▎</i></b>${b('c', inner)}` : b(0, ` ${inner}`)) + b('a', '│') + b(0, '  '); }); pressed(models, r);
    const count = chat[top + 10]; count.innerHTML = count.innerHTML.replace(/\d+ of/, `${i + 1} of`); if (ask) ask.innerHTML = b(0, '   ') + '<b class=z-1><i>❯</i></b>' + b(0, ' ') + b(3, (i ? `The next message goes to ${was[i].slice(4, 71).trim().split(/\s{2,}/)[0]}` : 'Say something, or / for commands').padEnd(69));
  }));

  const ai = rows($('#ai pre')), foot = ai.at(-1); let firm = '';
  const tell = (s) => { foot.innerHTML = b(0, '   ') + '<b class=z-5><i>●</i></b>' + b(0, ' ') + b(3, s.padEnd(69)); };
  const takes = []; for (const r of ai) {
    const t = r.textContent, head = t.match(/│ \S+ (Claude|ChatGPT|Grok|Antigravity) /); if (head) firm = head[1]; const who = t.match(/│   (main|work) /), of = firm;
    if (who) { const [five, week] = t.match(/\d+%/g).map((x) => 100 - parseInt(x, 10)); takes.push(r); tap(r, `${of}, ${who[1]}`, () => { pressed(takes, r); tell(`${of} ${who[1]}: ${five}% of the five hours left, ${week}% of the week`); }); }
    else if (/Add an account/.test(t)) { takes.push(r); tap(r, 'Add an account', () => { pressed(takes, r); tell('It opens the company’s own sign-in. After that, the account stays.'); }); }
  }

  const spin = all('#ai pre i').find((i) => i.textContent === '⠸'); if (spin && !calm) { let on = false, n = 0; new IntersectionObserver(([e]) => { on = e.isIntersecting; }).observe(spin); setInterval(() => { if (on && !document.hidden) spin.textContent = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏'[n++ % 10]; }, 90); }

  const form = rows($('#factory pre')), HOW = [['Build a feature', 'from a wish to a feature people use'], ['Fix a bug', 'from a report to a fix that holds'], ['Stop harm now', 'gets people working again with the smallest change']];
  const WHO = [['claude', 'Claude Code · Max 20x · 58% used'], ['claude-work', 'Claude Code · Max 5x · 22% used'], ['codex', 'Codex · Plus · 81% used'], ['grok', 'Grok Build · 41% used']], WISH = ['Let people export their notes as CSV', 'The CSV export breaks on a comma', 'Nobody can sign in since this morning'];
  const pick = { how: 0, builds: 0, reviews: 1 }, box = (word) => { const i = form.findIndex((r) => r.textContent.includes(` ${word} `)); return i < 0 ? [] : form.slice(i, i + 4); };
  const parts = { how: [box('How'), HOW], builds: [box('Who builds'), WHO], reviews: [box('Who reviews'), WHO] };
  const write = (key) => { const [r, of] = parts[key]; [[2, 1], [3, 2]].forEach(([c, n]) => { const text = of[pick[key]][n - 1]; r[n].innerHTML = b(0, '  ') + b('q', '│') + b(0, ' ') + b(c, text) + b(0, ' '.repeat(67 - text.length)) + b('q', '│') + b(0, '  '); move(r[n], [{ opacity: 0 }, { opacity: 1 }], 400); }); };
  const wish = form.find((r) => r.textContent.includes(WISH[0]));
  const caret = all('#factory pre i').find((i) => i.textContent === '▏'); if (caret) caret.className = 'caret';
  for (const [key, [r, of]] of Object.entries(parts)) r.forEach((el, i) => { const go = () => {
    pick[key] = (pick[key] + 1) % of.length; if (key !== 'how' && pick.builds === pick.reviews) { if (key === 'builds') { pick.reviews = (pick.reviews + 1) % of.length; write('reviews'); } else pick[key] = (pick[key] + 1) % of.length; }
    write(key); if (key === 'how' && wish) wish.innerHTML = b(0, '  ') + b('a', '│') + '<b class=z-b><i>▎</i></b>' + `<b class=z-c>${WISH[pick.how]}<i class="caret">▏</i>${' '.repeat(66 - WISH[pick.how].length)}</b>` + b('a', '│') + b(0, '  ');
  }; if (i === 1) tap(el, { how: 'Another kind of work', builds: 'Another builder', reviews: 'Another reviewer' }[key], go); else { el.classList.add('tap'); el.addEventListener('click', go); } });

  // The steps: each says what happens there, and the last one is yours to give.
  const steps = all('.flow li'), line = $('.flow')?.parentNode.querySelector('.say p'), last = steps.at(-1), waits = last?.innerHTML;
  const SAYS = ['One AI does the task on its own branch, with a test for it.', 'Your own tests run. Red means it goes back, whoever asks.', 'A second AI, that didn’t write it, looks for what breaks.'];
  const say = (s) => { line.textContent = s; move(line, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], 350); };
  steps.forEach((li, i) => tap(li, '', () => {
    move($('i', li), [{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], 450); if (li !== last) { pressed(steps, li); say(SAYS[i]); return; }
    const yes = li.classList.contains('now'); li.className = `${yes ? 'done' : 'now'} tap`; li.innerHTML = yes ? `${$('i', steps[0]).outerHTML}<b>Your decision</b><span>You said yes</span>` : waits; pressed(steps, li); say(yes ? 'Now it can go live. Click again to take it back.' : 'It waits here until you say yes. Click to say it.');
  }));

  // The four workers on the belt.
  const belt = $('.belt'); if (belt) {
    const note = document.createElement('p'), WORK = [['Find', 'Find brings in the work: your wishes, bug reports and what the checks turn up.', 22], ['Build', 'Build takes one task at a time, on its own branch, with its test.', 40.5], ['Check', 'Check runs the tests and has a second agent look for what breaks.', 59.5], ['Ship', 'Ship brings it to people, and asks you first when it can’t be undone.', 79]]; note.className = 'note'; note.setAttribute('aria-live', 'polite'); note.textContent = `${matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click'} a worker to see what it does.`; const lane = document.createElement('div'); lane.className = 'lane'; belt.prepend(lane); lane.append($('picture', belt));
    const spots = WORK.map(([name, text, x]) => { const s = document.createElement('button'); s.type = 'button'; s.className = 'spot'; s.style.left = `${x}%`; s.textContent = name; lane.append(s); return [s, name, text]; }); spots.forEach(([s, name, text]) => tap(s, name, () => { pressed(spots.map((x) => x[0]), s); note.textContent = text; move(note, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], 350); })); belt.append(note);
  }

  // The six blocks open the page they stand for, as it is in the software factory.
  const FILES = {
    Roles: ['factory/roles/reviewer.md', 'name: Reviewer\ndoes: reads one change it didn’t write, and reports what breaks,\n      with the line and a failing case\nnever: edits, commits or merges\nuse: Use before every merge'],
    Workflows: ['factory/workflows/feature.md', '## 4. Review\n- By: reviewer\n- Next: build, when a finding breaks something\n- Next: merge, when nothing is open\n\n## 5. Merge\n- By: lead\n- Uses: check\n- Next: go live'],
    Checks: ['factory/extensions/check.md', 'name: The check\ndoes: says whether the project works, and is the only way\n      into the main branch\nkind: check\n\nRed means no merge, whoever asks.'],
    Limits: ['AGENTS.md', '## Ask first\nReading, tests, builds, edits in this project and branches\ngo without asking. Ask before you delete data, send a message,\nspend money, change who has access, or do something in\nproduction that can’t be undone.'],
    Standard: ['factory/factory.json', '"standard":\n- The instructions are true, and give goals\n- Safe actions run without a click, risky ones stop\n- A fresh copy installs and passes\n- The agent can test its own work from end to end\n- A second agent reviews every change'],
    Numbers: ['factory/limits.json', '"title": "Share of changes that were repairs"\n"max": 50, "unit": "%"\n"why": "More repairing than building: the check or the review\n        lets too much through."\n\n"title": "Changes taken back in 7 days"\n"max": 2'],
  };
  const tiles = all('.grid > li'), sheet = document.createElement('dialog'); if (tiles.length && sheet.showModal) {
    sheet.className = 'sheet'; sheet.innerHTML = '<div><header><img alt=""><div><h3></h3><p></p></div></header><p class="path"></p><pre></pre><footer><button type="button" class="pill dark" data-go="-1">Back</button><button type="button" class="pill dark" data-go="1">Next</button><button type="button" class="pill" data-go="0">Close</button></footer></div>'; document.body.append(sheet); let at = 0;
    const open = (i) => { at = (i + tiles.length) % tiles.length; const li = tiles[at], name = $('h3', li).textContent, [path, text] = FILES[name]; $('img', sheet).src = $('img', li).src; $('h3', sheet).textContent = name; $('header p', sheet).textContent = $('p', li).textContent; $('.path', sheet).textContent = path; $('pre', sheet).innerHTML = safe(text).replace(/^(##.*|"?[a-z]+"?:)/gm, '<i>$1</i>'); sheet.setAttribute('aria-label', name); if (!sheet.open) { sheet.showModal(); move(sheet, [{ opacity: 0, transform: 'translateY(24px) scale(.96)' }, { opacity: 1, transform: 'none' }], 380); } else move($('div', sheet), [{ opacity: 0.2 }, { opacity: 1 }], 300); };
    tiles.forEach((li, i) => tap(li, `Open ${$('h3', li).textContent}`, () => open(i))); sheet.addEventListener('click', (e) => { const go = e.target.closest('[data-go]')?.dataset.go; if (e.target === sheet || go === '0') sheet.close(); else if (go) open(at + Number(go)); }); sheet.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') open(at + 1); if (e.key === 'ArrowLeft') open(at - 1); });
  }

  // A handover opens what the next agent reads.
  const LEFT = ['Done: export button and file.\nChecked: 212 tests.\nOpen: nothing.', 'Found: commas split a row.\nTry: a note called “Milk, eggs”.\nBack to: builder.', 'Done: commas are quoted.\nChecked: 213 tests, one new.\nOpen: nothing.', 'Read: the whole change.\nFound: nothing.\nNext: test it for real.', 'Did: exported 200 notes.\nSaw: every row and comma.\nNext: your decision.'], hands = all('.relay ol > li');
  hands.forEach((li, i) => { if (li.classList.contains('you')) { const p = $('p', li), q = p.textContent; tap(li, '', () => { const yes = p.textContent === q; p.textContent = yes ? 'Yes. Every agent after this one sees your answer.' : q; li.classList.toggle('yes', yes); }); return; }
    const more = document.createElement('div'), t = document.createElement('pre'); more.className = 'more-of'; t.textContent = LEFT[i]; more.append(t); li.append(more); li.setAttribute('aria-expanded', 'false'); tap(li, '', () => li.setAttribute('aria-expanded', li.classList.toggle('open'))); });

  // Agently Rooms: the app itself, loaded when it comes near and playing one room once it is in view.
  const app = $('.app'), fr = app && $('iframe', app); if (fr) {
    const wide = matchMedia('(min-width: 761px)'), tell = (m) => fr.contentWindow?.postMessage(m, '*'); let ready = false, seen = false, played = false;
    const fit = () => { const k = app.clientWidth / 1360; fr.style.transform = wide.matches ? `scale(${k})` : ''; app.style.height = wide.matches ? `${850 * k}px` : ''; }; fit(); new ResizeObserver(fit).observe(app);
    const start = () => { if (ready && seen && !played) { played = true; tell({ agently: 'play' }); } };
    addEventListener('message', (e) => { if (e.source !== fr.contentWindow) return; if (e.data?.agently === 'ready') { ready = true; fr.classList.add('in'); start(); } if (e.data?.agently === 'wheel') scrollBy({ top: e.data.by, behavior: 'instant' }); });
    new IntersectionObserver(([e], me) => { if (e.isIntersecting) { fr.src = fr.dataset.src; me.disconnect(); } }, { rootMargin: '1200px' }).observe(app);
    new IntersectionObserver(([e]) => { seen = e.intersectionRatio > 0.4; tell({ agently: 'still', on: !e.isIntersecting }); start(); }, { threshold: [0, 0.41] }).observe(app);
    $('.hint-of .again').addEventListener('click', () => tell({ agently: 'play' })); addEventListener('pointerdown', (e) => { if (!app.contains(e.target)) tell({ agently: 'rest' }); });
  }

  // Download: the line is copied at once, and the window says where it goes on this computer.
  const get = $('dialog.get'); if (get?.showModal) {
    const HOW = { mac: 'Open Terminal.', win: 'Open PowerShell.', linux: 'Open your terminal.' }, tabs = all('[data-os]', get), pick = (b) => { pressed(tabs, b); $('[data-open]', get).textContent = HOW[b.dataset.os]; };
    pick(tabs.find((b) => b.dataset.os === (/Win/.test(navigator.platform) ? 'win' : /Linux/.test(navigator.platform) ? 'linux' : 'mac'))); tabs.forEach((b) => b.addEventListener('click', () => pick(b)));
    $('#get').addEventListener('click', () => { get.showModal(); move(get, [{ opacity: 0, transform: 'translateY(24px) scale(.96)' }, { opacity: 1, transform: 'none' }], 380); $('[data-copy]', get).click(); }); get.addEventListener('click', (e) => { if (e.target === get || e.target.closest('.shut')) get.close(); });
  }

  // The name at the end: a wave runs through its blocks from where it was touched.
  const word = $('footer .word'); if (word) { word.classList.add('tap'); word.addEventListener('click', (e) => { const r = word.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 52; all('path', word).forEach((p) => { const box = p.getBBox(); move(p, [{ transform: 'none' }, { transform: 'translateY(-1.1px)' }, { transform: 'none' }], 520, { delay: Math.abs(box.x - x) * 22 }); }); }); }

  // Arrow keys walk through a list once one of its parts is chosen.
  for (const list of [chips, models, takes, steps, hands, tiles, all('.spot')]) list.forEach((el, i) => el.addEventListener('keydown', (e) => { const to = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (to && e.target === el) { e.preventDefault(); list[(i + to + list.length) % list.length].focus(); } }));
})();
