// The visitor's own factory. Each part they scroll past adds a block to it, what they pick on the way changes it, and the last part hands it over as
// one message for their agent. The page works without this file: the message below then sets up the usual factory.
(() => {
  const $ = (q) => document.querySelector(q), part = $('#yours'); if (!part) return;
  const AI = { Claude: 'Claude Code', ChatGPT: 'Codex', Grok: 'Grok Build', Antigravity: 'Antigravity', Gemini: 'Gemini CLI', OpenCode: 'OpenCode' }, ALL = Object.values(AI);
  const own = { build: 'Claude Code', review: 'Codex', security: false, ask: true, refuse: true }, lines = Object.fromEntries([...part.querySelectorAll('[data-line]')].map((b) => [b.dataset.line, b]));
  const SAYS = { build: () => `${own.build} builds`, review: () => `${own.review} reviews`, security: () => own.security ? 'Security reviewer added' : 'Security reviewer left out', ask: () => own.ask ? 'Asks you before it goes live' : 'Goes live by itself', refuse: () => own.refuse ? 'Refuses what can’t be undone' : 'No refusals' };
  const msg = $('#own-msg'), first = msg.textContent.split('\n')[0];
  let works = null;
  const message = () => [first, '', 'Make it this factory:', `- ${own.build} builds. ${own.review} reviews.`, own.security && `- Add a security reviewer, also on ${own.review}. It reads every change after the review, before the merge.`,
    own.ask ? '- Ask me every time before anything goes live: a release, a deploy, or a merge that sets one off.' : '- It may go live by itself once the check and the review pass.', own.refuse && `- Refuse commands that can’t be undone, like a force push or a database reset, in both ${own.build} and ${own.review}.`,
    '', 'At the end, tell me what to commit, what I have to allow by hand, and the “openfactory start” command for each role.'].filter((l) => l !== false).join('\n');
  const dock = document.createElement('a'); dock.className = 'dock'; dock.href = '#yours'; dock.innerHTML = '<span class="row" aria-hidden="true"></span><span class="now" aria-live="polite"></span>'; document.body.append(dock);
  const row = dock.firstChild, now = dock.lastChild, blocks = Object.fromEntries(['build', 'review', 'security', 'ask', 'refuse'].map((k) => { const b = document.createElement('i'); b.className = `is-${k}`; row.append(b); return [k, b]; })), got = new Set();
  const draw = () => {
    lines.build.querySelector('b').textContent = own.build; lines.review.querySelector('b').textContent = own.review;
    for (const k of ['security', 'ask', 'refuse']) { lines[k].setAttribute('aria-pressed', own[k]); const s = lines[k].querySelector('span'); s.dataset.on ??= s.textContent; s.textContent = own[k] ? s.dataset.on : s.dataset.off; }
    for (const k in blocks) blocks[k].classList.toggle('in', got.has(k) && own[k] !== false); blocks.security.hidden = !own.security;
    msg.textContent = message(); for (const k of ['refuse', 'security', 'ask']) works?.have(k, own[k]);
  };
  const tell = (k) => { now.textContent = SAYS[k](); now.getAnimations().forEach((a) => a.cancel()); now.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' }); const r = dock.getBoundingClientRect(); if (dock.classList.contains('up')) dispatchEvent(new CustomEvent('sparks', { detail: { x: r.left + 30, y: r.top, n: 7 } })); };
  const gain = (k) => { if (got.has(k)) return; got.add(k); draw(); tell(k); };
  const set = (k, v) => { own[k] = v; if (own.build === own.review) { const other = k === 'build' ? 'review' : 'build'; own[other] = v === 'Claude Code' ? 'Codex' : 'Claude Code'; } got.add(k); draw(); tell(k); };
  const after = (name) => ALL[(ALL.indexOf(name) + 1) % ALL.length];
  lines.build.onclick = () => { let n = after(own.build); if (n === own.review) n = after(n); set('build', n); };
  lines.review.onclick = () => { let n = after(own.review); if (n === own.build) n = after(n); set('review', n); };
  for (const k of ['security', 'ask', 'refuse']) lines[k].onclick = () => set(k, !own[k]);

  // What is picked higher up on the page counts here too.
  document.addEventListener('click', (e) => {
    const chip = e.target.closest('.chips li[data-said]'), way = e.target.closest('.ways button')?.textContent;
    if (chip && AI[chip.textContent.trim()]) set('build', AI[chip.textContent.trim()]);
    if (/security/i.test(way ?? '')) set('security', true); if (/^Builder and reviewer|^Build, review, ship/.test(way ?? '')) set('security', false);
    if (/^Ask me before/.test(way ?? '')) set('ask', true); if (/^Refuse/.test(way ?? '')) set('refuse', true);
  });
  part.querySelector('[data-copy]').addEventListener('click', (e) => { const r = e.currentTarget.getBoundingClientRect(); dispatchEvent(new CustomEvent('sparks', { detail: { x: r.left + r.width / 2, y: r.top, n: 46 } })); });

  for (const [q, k] of [['.chips', 'build'], ['#ai', 'review'], ['#factory', 'ask'], ['#files .blox', 'refuse']]) { const el = $(q); if (el) new IntersectionObserver(([e], me) => { if (e.isIntersecting || e.boundingClientRect.bottom < 0) { gain(k); me.disconnect(); } }, { rootMargin: '0px 0px -45% 0px' }).observe(el); }
  const from = $('#does'), show = () => { const a = from.getBoundingClientRect().top < innerHeight * 0.4, b = part.getBoundingClientRect().top < innerHeight * 0.75; dock.classList.toggle('up', a && !b && got.size > 0); if (b) for (const k of ['build', 'review', 'ask', 'refuse']) if (!got.has(k)) { got.add(k); draw(); } };
  addEventListener('scroll', show, { passive: true }); draw(); show();

  // The run. A job rides through the stations as they are set right now, and what goes live changes the shop.
  const told = $('.told'), shop = $('.shop'), ask = shop.querySelector('.ask'), state = shop.querySelector('.state'), orders = shop.querySelector('.orders span'), jobs = [...part.querySelectorAll('.jobs button')], live = new Set(); let turn = 0, answer = null, clicks = 0;
  const JOBS = {
    dark: { name: 'Dark mode', build: 'writes dark mode', cmd: 'git push --force', lost: 'It wrote over a teammate’s work.', bad: 'Grey prices on grey. Nobody could read them.', fix: 'makes the prices light' },
    sale: { name: 'The sale', build: 'writes the sale', cmd: 'prisma migrate reset', lost: 'It deleted all 1,284 orders.', wipe: true, bad: 'The sale never ends.', fix: 'adds “until Sunday”' },
    buy: { name: 'The buy button', build: 'finds the bug and fixes it', cmd: 'DROP TABLE orders', lost: 'It deleted all 1,284 orders.', wipe: true, bad: 'A double click pays twice.', fix: 'counts it once' },
  };
  const say = (k, who, text, tone = '') => { const li = document.createElement('li'); li.className = tone; li.innerHTML = `<i class="is-${k}" aria-hidden="true"></i><p><b></b> <span></span></p>`; li.querySelector('b').textContent = who; li.querySelector('span').textContent = text; told.append(li); while (told.children.length > 6) told.firstChild.remove(); li.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' }); };
  const count = (n) => { orders.textContent = n; shop.classList.toggle('lost', n === '0'); }, close = () => { ask.hidden = true; answer = null; };
  const run = async (key) => {
    let gone = false; const job = JOBS[key], me = ++turn, off = () => me !== turn; close(); works.clear(); told.replaceChildren(); count('1,284'); shop.classList.remove('hit'); jobs.forEach((b) => { b.setAttribute('aria-pressed', b.dataset.job === key); });
    if (live.has(key)) { live.delete(key); shop.classList.remove(`is-${key}`); } state.textContent = 'Live';
    if (!works.set) { works.set = true; ['build', 'refuse', 'check', 'review', 'security', 'ask'].forEach((k, i) => works.have(k, own[k] !== false, i * 90)); await works.wait(700); if (off()) return; } await works.gate(false); if (off()) return;
    say('you', 'You', `ask for it: ${jobs.find((b) => b.dataset.job === key).textContent.toLowerCase()}`); await works.drop(); if (off()) return;
    await works.ride('build'); if (off()) return; say('build', own.build, job.build); await works.stamp('build', 3, 0); if (off()) return;
    await works.ride('refuse', -3); if (off()) return;
    if (own.refuse) { say('refuse', 'Refused', `${job.cmd}. It can’t be undone.`, 'bad'); await works.refuse(); } else { say('build', own.build, `runs ${job.cmd}. ${job.lost}`, 'bad'); gone = true; if (job.wipe) count('0'); shop.classList.add('hit'); await works.wrong('build'); } if (off()) return; await works.wait(700); if (off()) return;
    await works.ride('check'); if (off()) return; say('check', 'Your tests', 'pass'); await works.stamp('check', 1, 1); if (off()) return;
    await works.ride('review'); if (off()) return; await works.stamp('review'); if (off()) return; say('review', own.review, `sends it back: ${job.bad}`, 'bad'); await works.wrong('review'); if (off()) return; await works.wait(500); if (off()) return;
    await works.ride('build'); if (off()) return; say('build', own.build, job.fix); await works.stamp('build', 2, 0); if (off()) return;
    await works.ride('check'); if (off()) return; await works.stamp('check', 1, 1); if (off()) return; await works.ride('review'); if (off()) return; say('review', own.review, 'approves it'); await works.stamp('review', 1, 2); if (off()) return;
    if (own.security) { await works.ride('security'); if (off()) return; say('security', `${own.review}, for security`, 'finds no open doors'); await works.stamp('security', 1, 3); if (off()) return; }
    if (own.ask) {
      await works.ride('ask', -9); if (off()) return; state.textContent = 'Waiting for you'; ask.querySelector('p').textContent = `${job.name} is ready. Put it live?`; ask.hidden = false; ask.animate([{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.2,1)' });
      const yes = await new Promise((r) => { answer = r; }); if (off()) return; close(); state.textContent = 'Live'; if (!yes) { say('ask', 'You', 'said not yet. Nothing went live, and the work is kept.'); return; }
      say('ask', 'You', 'said yes'); await works.gate(true); if (off()) return;
    }
    await works.ride('end'); if (off()) return; await works.leave(); if (off()) return;
    live.add(key); shop.classList.add(`is-${key}`); shop.animate([{ boxShadow: '0 0 0 2px #f078be,0 0 120px -10px #f078be' }, { boxShadow: '0 0 0 1px rgba(255,255,255,.12),0 0 0 0 transparent' }], { duration: 1500, easing: 'ease-out' }); const [x, y] = works.end(); dispatchEvent(new CustomEvent('sparks', { detail: { x, y, n: 40 } }));
    say('you', 'Live.', gone ? 'But the damage is done. Let it refuse such commands, and run it again.' : own.ask ? 'One mistake was caught before anyone saw it.' : 'It went out by itself, checked and reviewed.', gone ? 'bad' : 'good');
  };
  ask.querySelector('.yes').onclick = () => answer?.(true); ask.querySelector('.no').onclick = () => answer?.(false); jobs.forEach((b) => { b.onclick = () => { if (works) run(b.dataset.job); }; });
  // The shop is there to be tried: its button is broken until the factory mends it.
  shop.querySelector('.buy').onclick = () => { const ok = live.has('buy'), out = shop.querySelector('.bought'); clicks++; out.textContent = ok ? 'Paid once. Thank you!' : clicks > 1 ? 'Still broken. Give the factory the job.' : 'Something went wrong.'; out.classList.toggle('ok', ok); };
  const canvas = part.querySelector('.works canvas'), spots = Object.fromEntries([...part.querySelectorAll('.own li')].map((li) => [li.dataset.at ?? li.firstElementChild.dataset.line, li]));
  new IntersectionObserver(([e], me) => {
    if (!e.isIntersecting) return; me.disconnect(); works = window.floor?.(canvas, (k, x, y) => { spots[k].style.setProperty('--x', `${x.toFixed(1)}px`); spots[k].style.setProperty('--y', `${y.toFixed(1)}px`); }) ?? null;
    if (!works) { part.classList.add('flat'); return; } new IntersectionObserver(([v], one) => { if (v.isIntersecting) { one.disconnect(); if (!turn) run('dark'); } }, { threshold: 0.6 }).observe(canvas);
  }, { rootMargin: '200px' }).observe(canvas);
  new IntersectionObserver(([e]) => part.classList.toggle('near', e.isIntersecting), { rootMargin: '-20% 0px -20% 0px' }).observe(part);
})();
