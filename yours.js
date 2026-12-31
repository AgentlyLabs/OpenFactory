// The visitor's own factory. Each part they scroll past adds a block to it, what they pick on the way changes it, and the last part hands it over as
// one message for their agent. The page works without this file: the message below then sets up the usual factory.
(() => {
  const $ = (q) => document.querySelector(q), part = $('#yours'); if (!part) return;
  const AI = { Claude: 'Claude Code', ChatGPT: 'Codex', Grok: 'Grok Build', Antigravity: 'Antigravity', Gemini: 'Gemini CLI', OpenCode: 'OpenCode' }, ALL = Object.values(AI);
  const own = { build: 'Claude Code', review: 'Codex', security: false, ask: true, refuse: true }, lines = Object.fromEntries([...part.querySelectorAll('[data-line]')].map((b) => [b.dataset.line, b]));
  const SAYS = { build: () => `${own.build} builds`, review: () => `${own.review} reviews`, security: () => own.security ? 'Security reviewer added' : 'Security reviewer left out', ask: () => own.ask ? 'Asks you before it goes live' : 'Goes live by itself', refuse: () => own.refuse ? 'Refuses what can’t be undone' : 'No refusals' };
  const canvas = part.querySelector('canvas'), msg = $('#own-msg'), first = msg.textContent.split('\n')[0]; let to = null;
  const message = () => [first, '', 'Make it this factory:', `- ${own.build} builds. ${own.review} reviews.`, own.security && `- Add a security reviewer, also on ${own.review}. It reads every change after the review, before the merge.`,
    own.ask ? '- Ask me every time before anything goes live: a release, a deploy, or a merge that sets one off.' : '- It may go live by itself once the check and the review pass.', own.refuse && `- Refuse commands that can’t be undone, like a force push or a database reset, in both ${own.build} and ${own.review}.`,
    '', 'At the end, tell me what to commit, what I have to allow by hand, and the “openfactory start” command for each role.'].filter((l) => l !== false).join('\n');
  const dock = document.createElement('a'); dock.className = 'dock'; dock.href = '#yours'; dock.innerHTML = '<span class="row" aria-hidden="true"></span><span class="now" aria-live="polite"></span>'; document.body.append(dock);
  const row = dock.firstChild, now = dock.lastChild, blocks = Object.fromEntries(['build', 'review', 'security', 'ask', 'refuse'].map((k) => { const b = document.createElement('i'); b.className = `is-${k}`; row.append(b); return [k, b]; })), got = new Set();
  const draw = () => {
    lines.build.querySelector('b').textContent = own.build; lines.review.querySelector('b').textContent = own.review;
    for (const k of ['security', 'ask', 'refuse']) lines[k].setAttribute('aria-pressed', own[k]);
    for (const k in blocks) blocks[k].classList.toggle('in', got.has(k) && own[k] !== false); blocks.security.hidden = !own.security;
    msg.textContent = message(); to?.('workflows', own.security ? 4 : 3, own.ask);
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
  new IntersectionObserver(([e], me) => { if (e.isIntersecting && window.stage) { to = stage(canvas, 'workflows', own.security ? 4 : 3, own.ask); draw(); me.disconnect(); } }, { rootMargin: '100px' }).observe(canvas);
})();
