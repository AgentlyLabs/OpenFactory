// The visitor's own factory. Each part they scroll past adds a block to it, what they pick on the way changes it, and the last part hands it over as
// one message for their agent. The page works without this file: the message below then sets up the usual factory.
(() => {
  const $ = (q) => document.querySelector(q), part = $('#yours'); if (!part) return;
  const AI = { Claude: 'Claude Code', ChatGPT: 'Codex', Grok: 'Grok Build', Antigravity: 'Antigravity', Gemini: 'Gemini CLI', OpenCode: 'OpenCode' }, ALL = Object.values(AI);
  const own = { build: 'Claude Code', review: 'Codex', security: false, ask: true, refuse: true }, lines = Object.fromEntries([...part.querySelectorAll('[data-line]')].map((b) => [b.dataset.line, b]));
  const at = Object.fromEntries([...part.querySelectorAll('.line li')].map((li) => [li.dataset.at, li])), marks = Object.fromEntries([...document.querySelectorAll('.with [title]')].map((el) => [el.title, el.innerHTML])), mark = (name) => marks[Object.keys(AI).find((k) => AI[k] === name)] ?? `<b>${name[0]}</b>`;
  const msg = $('#own-msg'), first = msg.textContent.split('\n')[0];
  const message = () => [first, '', 'Make it this factory:', `- ${own.build} builds. ${own.review} reviews.`, own.security && `- Add a security reviewer, also on ${own.review}. It reads every change after the review, before the merge.`,
    own.ask ? '- Ask me every time before anything goes live: a release, a deploy, or a merge that sets one off.' : '- It may go live by itself once the check and the review pass.', own.refuse && `- Refuse commands that can’t be undone, like a force push or a database reset, in both ${own.build} and ${own.review}.`,
    '', 'At the end, tell me what to commit, what I have to allow by hand, and the “openfactory start” command for each role.'].filter((l) => l !== false).join('\n');
  const draw = () => {
    for (const k of ['build', 'review']) lines[k].querySelector('b').textContent = own[k]; at.security.querySelector('b').textContent = own.review; at.build.querySelector('.ico').innerHTML = mark(own.build); at.review.querySelector('.ico').innerHTML = mark(own.review);
    for (const k of ['security', 'ask', 'refuse']) lines[k].setAttribute('aria-checked', own[k]); at.security.hidden = !own.security; at.ask.hidden = !own.ask;
    msg.textContent = message();
  };
  const set = (k, v) => { own[k] = v; if (own.build === own.review) { const other = k === 'build' ? 'review' : 'build'; own[other] = v === 'Claude Code' ? 'Codex' : 'Claude Code'; } draw(); };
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

  draw();

  // The run. A job goes through the steps as they are set right now; the desk shows the work itself, and a yes changes the site.
  const desk = part.querySelector('.desk'), who = desk.querySelector('.cap b'), state = desk.querySelector('.st'), work = desk.querySelector('.work'), site = part.querySelector('.site'), orders = site.querySelector('.orders span'), said = $('#run-said'), jobs = [...part.querySelectorAll('.jobs button')], live = new Set(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let turn = 0, answer = null, clicks = 0, kept = {};
  const JOBS = {
    dark: { name: 'Dark mode', file: 'theme.css', code: ['+@media (prefers-color-scheme: dark) {', '+  :root {', '+    --page: #15130f;', '+    --text: #f6f0e6;', '+    --price: #3d3a36;', '+  }', '+}'], cmd: 'git push --force', lost: 'It wrote over a teammate’s work.', tests: ['the page opens', 'the theme follows the system', 'a bag can be bought'], n: 24, line: '--price: #3d3a36;', bad: 'Grey prices on a dark page. Nobody can read them.', fix: ['-    --price: #3d3a36;', '+    --price: #f6f0e6;'] },
    sale: { name: 'The sale', file: 'pricing.ts', code: ['+const SALE = 0.2;', '+', ' export function price(bag: Bag) {', '-  return bag.price;', '+  return bag.price * (1 - SALE);', ' }'], cmd: 'prisma migrate reset', lost: 'It deleted all 1,284 orders.', wipe: true, tests: ['the page opens', 'every price is 20% lower', 'the total adds up'], n: 26, line: 'return bag.price * (1 - SALE);', bad: 'This sale never ends. It needs a last day.', fix: ['+const LAST_DAY = "Sunday";', '+', ' export function price(bag: Bag) {', '-  return bag.price * (1 - SALE);', '+  return onSale(LAST_DAY) ? bag.price * (1 - SALE) : bag.price;', ' }'] },
    buy: { name: 'The buy button', file: 'checkout.ts', code: [' button.onclick = async () => {', '-  await pay(cart.total());', '+  await pay(await cart.total());', '   showThanks();', ' };'], cmd: 'DROP TABLE orders', lost: 'It deleted all 1,284 orders.', wipe: true, tests: ['the page opens', 'the button takes a payment', 'the order is saved'], n: 25, line: 'await pay(await cart.total());', bad: 'A double click pays twice.', fix: [' button.onclick = async () => {', '+  button.disabled = true;', '   await pay(await cart.total());', '   showThanks();', ' };'] },
  };
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;'), STOP = Symbol('stop');
  const code = (list) => `<ol class="code">${list.map((l) => `<li class="${l[0] === '+' ? 'add' : l[0] === '-' ? 'cut-of' : ''}"><code>${esc(l.slice(1)) || ' '}</code></li>`).join('')}</ol>`;
  const show = (k, name, st, html, tone = '') => { who.textContent = name; state.textContent = st; state.className = `st ${tone}`; work.innerHTML = html; kept[k] = [name, st, html, tone]; };
  const mode = (k, s, ms = 0) => { const li = at[k]; li.className = s; li.style.setProperty('--d', `${ms}ms`); li.querySelector('.dot').disabled = !(s === 'done' && kept[k]); };
  const count = (n) => { orders.textContent = n; site.classList.toggle('lost', n === '0'); };
  const run = async (key) => {
    const job = JOBS[key], me = ++turn, slow = calm ? 0.35 : 1; let gone = false; answer = null; kept = {};
    const wait = (ms) => new Promise((ok, no) => setTimeout(() => me === turn ? ok() : no(STOP), ms * slow));
    const rows = async (gap) => { const all = [...work.querySelectorAll('.code li,.tests li')]; if (!calm) all.forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: i * gap, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' })); await wait(all.length * gap); };
    const more = (html) => { work.insertAdjacentHTML('beforeend', html); const el = work.lastElementChild; if (!calm) el.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' }); };
    const keep = (k) => { kept[k] = [who.textContent, state.textContent, work.innerHTML, state.className.slice(3)]; };
    const set = (st, tone = '') => { state.textContent = st; state.className = `st ${tone}`; };
    const tests = () => `<ul class="tests">${job.tests.map((t) => `<li>${t}</li>`).join('')}<li class="sum">${job.n} tests passed</li></ul>`;
    jobs.forEach((b) => b.setAttribute('aria-pressed', b.dataset.job === key)); Object.keys(at).forEach((k) => mode(k, '')); count('1,284'); if (live.delete(key)) site.classList.remove(`is-${key}`); clicks = 0; site.querySelector('.bought').textContent = '';
    try {
      const { build, review } = own;
      mode('build', 'on', 3400); show('build', `${build} · ${job.file}`, 'Writing', code(job.code)); await rows(150); await wait(700);
      more(`<p class="sh"><code>$ ${esc(job.cmd)}</code></p>`); await wait(650);
      if (own.refuse) { work.lastElementChild.insertAdjacentHTML('beforeend', '<span>Blocked before it ran. It can’t be undone.</span>'); work.lastElementChild.classList.add('no'); set('Blocked', 'bad'); } else { gone = true; work.lastElementChild.insertAdjacentHTML('beforeend', `<span>${job.lost}</span>`); work.lastElementChild.classList.add('no'); set('Done', 'bad'); if (job.wipe) count('0'); }
      await wait(1700); keep('build'); mode('build', 'done');
      mode('check', 'on', 1500); show('check', 'Your tests', 'Running', tests()); await rows(300); await wait(300); set('Passed'); keep('check'); mode('check', 'done'); await wait(700);
      mode('review', 'on', 1500); show('review', `${review} · ${job.file}`, 'Reading', code([` ${job.line}`])); await wait(1300); more(`<div class="says"><span class="ico">${mark(review)}</span><p>${job.bad}</p></div>`); set('Sent back', 'bad'); mode('review', 'back'); await wait(2200);
      mode('build', 'on', 1700); show('build', `${build} · ${job.file}`, 'Fixing', code(job.fix)); await rows(170); await wait(900); set('Fixed'); keep('build'); mode('build', 'done');
      mode('check', 'on', 700); show('check', 'Your tests', 'Running', tests()); await rows(90); await wait(350); set('Passed'); keep('check'); mode('check', 'done'); await wait(300);
      mode('review', 'on', 1100); show('review', `${review} · ${job.file}`, 'Reading', code(job.fix)); await wait(1000); more(`<div class="says"><span class="ico">${mark(review)}</span><p>Fixed. Nothing else found.</p></div>`); set('Approved'); keep('review'); mode('review', 'done'); await wait(1100);
      if (own.security) { mode('security', 'on', 1600); show('security', `${review} · security`, 'Reading', '<ul class="tests"><li>no secret in the change</li><li>no new way in</li><li>nobody sees more than before</li></ul>'); await rows(420); await wait(400); set('Approved'); keep('security'); mode('security', 'done'); await wait(700); }
      if (own.ask) {
        mode('ask', 'on', 600); said.textContent = `${job.name} is ready. Put it live?`; show('ask', 'Your decision', 'Waiting for you', `<div class="ask"><h4>${job.name} is ready.</h4><ul class="tests"><li>${job.n} tests passed</li><li>${review} found one mistake, ${build} fixed it</li>${own.security ? '<li>security review found nothing</li>' : ''}${gone ? `<li class="x">${job.lost}</li>` : ''}</ul><p><button type="button" class="yes">Put it live</button><button type="button" class="no">Not yet</button></p></div>`, 'you'); delete kept.ask;
        const yes = await new Promise((ok) => { answer = ok; }); if (me !== turn) return; answer = null;
        if (!yes) { set('Not yet'); work.querySelector('.ask p').outerHTML = '<p class="end">Nothing went live. The work is kept until you want it.</p>'; mode('ask', 'done'); said.textContent = 'Nothing went live.'; return; } mode('ask', 'done');
      }
      mode('live', 'on', 900); live.add(key); site.classList.add(`is-${key}`); await wait(900);
      show('live', job.name, 'Live', `<div class="ask"><h4>${gone ? 'Live, but the damage is done.' : 'It’s live.'}</h4><p class="end">${gone ? `${job.lost} Turn on “Block what can’t be undone” and run it again.` : `One command was ${own.refuse ? 'blocked' : 'let through'} and one mistake was caught on the way. Click a step above to see its work.`}</p></div>`, gone ? 'bad' : 'good'); mode('live', 'done'); said.textContent = `${job.name} is live.`;
    } catch (e) { if (e !== STOP) throw e; }
  };
  work.addEventListener('click', (e) => { const b = e.target.closest('.yes,.no'); if (b?.tagName === 'BUTTON') answer?.(b.classList.contains('yes')); });
  Object.entries(at).forEach(([k, li]) => { li.querySelector('.dot').onclick = () => { if (!kept[k] || answer) return; const [name, st, html, tone] = kept[k]; who.textContent = name; state.textContent = st; state.className = `st ${tone}`; work.innerHTML = html; }; });
  jobs.forEach((b) => { b.onclick = () => run(b.dataset.job); });
  // The shop is there to be tried: its button is broken until the factory mends it.
  site.querySelector('.buy').onclick = () => { const ok = live.has('buy'), out = site.querySelector('.bought'); clicks++; out.textContent = ok ? 'Paid once. Thank you!' : clicks > 1 ? 'Still broken. Give the factory the job.' : 'Something went wrong.'; out.classList.toggle('ok', ok); };
  new IntersectionObserver(([e], me) => { if (e.isIntersecting) { me.disconnect(); if (!turn) run('dark'); } }, { threshold: 0.5 }).observe(part.querySelector('.line'));
})();
