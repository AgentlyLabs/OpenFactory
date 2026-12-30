// The six building blocks: a name opens it, a choice changes its file, and the sculpture is rebuilt from what the file says.
(() => {
  const pick = document.querySelector('.pick'); if (!pick) return;
  const REVIEW = `name: Reviewer\ndoes: reads a change it didn’t write\nnever: edits, commits or merges\nedits: no\nreviews: yes`, SECURE = `name: Security reviewer\ndoes: looks for open doors in each change\nnever: edits, commits or merges\nedits: no\nreviews: yes`;
  const flow = (more, ask) => `## Build\n- By: builder\n## Review\n- By: reviewer\n${more ? '## Security\n- By: security-reviewer\n' : ''}## Ship\n- By: lead${ask ? '\n- Asks: the person, before it goes live' : ''}`;
  const FIRST = `Tests, edits and branches\ngo without asking.\nAsk before you delete data, send a message\nor spend money.`;
  const RULES = (own) => `"standard": [\n  "instructions",\n  "second-review",\n  "goals"${own ? ',\n  { "id": "sources",\n    "title": "Every fact has a source" }' : ''}\n]`;
  const LIMIT = (n) => `"check-time": {\n  "title": "The check on a change takes",\n  "max": ${n},\n  "unit": "min"\n}`;
  // For each block and choice: the form, its settings, the file, what it says, and lines to mark when nothing is new
  const SET = {
    Roles: [['roles', [2], 'factory/roles/reviewer.md', REVIEW], ['roles', [3], 'factory/roles/security-reviewer.md', SECURE]],
    Workflows: [['workflows', [3, false], 'factory/workflows/feature.md', flow(0, 0)], ['workflows', [4, false], 'factory/workflows/feature.md', flow(1, 0)], ['workflows', [3, true], 'factory/workflows/feature.md', flow(0, 1)]],
    Checks: [['checks', [false], 'factory/extensions/check.md', 'name: The check\ndoes: says whether the project works\nkind: check\n\nnpm test. Red means no merge, whoever asks.'], ['checks', [true], 'factory/extensions/database.md', 'name: Our database\nkind: rule\n\n## Refuses\n- Command: prisma migrate reset*\n- Edit: migrations/**']],
    Limits: [['limits', [false], 'AGENTS.md', FIRST, /^Ask|^or/], ['limits', [true], 'AGENTS.md', FIRST, /^Tests|^go/]],
    Standard: [['standard', [false], 'factory/factory.json', RULES(false)], ['standard', [true], 'factory/factory.json', RULES(true)]],
    Numbers: [['numbers', [15], '.openfactory.json', LIMIT(15)], ['numbers', [8], '.openfactory.json', LIMIT(8)]],
  };
  const items = [...pick.querySelectorAll('.blox>li')], path = pick.querySelector('figcaption'), pre = pick.querySelector('pre'), canvas = pick.querySelector('canvas'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let at = 0, way = 0, to = null, own = false, timer = 0, near = false;
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'), ink = (l) => esc(l).replace(/^(##.*|(?:- )?[A-Z a-z-]{2,12}:(?= )|\s*(?:\{ )?"[a-z-]+":)/, '<b>$1</b>');
  const show = (i, w) => {
    const same = i === at, name = items[i].dataset.name, [form, args, file, text, mark] = SET[name][w], before = new Set(SET[name][0][3].split('\n')); at = i; way = w;
    items.forEach((li, n) => { li.classList.toggle('on', n === i); li.querySelector('h3 button').setAttribute('aria-expanded', n === i); li.querySelectorAll('.ways button').forEach((b, k) => b.setAttribute('aria-pressed', n === i ? k === w : k === 0)); });
    path.textContent = file; pre.innerHTML = text.split('\n').map((l) => `<span${(mark ? mark.test(l) : (same || w) && w && !before.has(l)) ? ' class="new"' : ''}>${ink(l) || ' '}</span>`).join(''); to?.(form, ...args);
  };
  // It walks through by itself until somebody takes over.
  const next = () => { clearTimeout(timer); if (own || calm || !near) return; timer = setTimeout(() => { const n = SET[items[at].dataset.name].length; if (way + 1 < n) show(at, way + 1); else show((at + 1) % items.length, 0); next(); }, way ? 3400 : 2900); };
  const mine = (i, w) => { own = true; clearTimeout(timer); show(i, w); };
  items.forEach((li, i) => { li.querySelector('h3 button').onclick = () => mine(i, 0); li.querySelectorAll('.ways button').forEach((b, k) => { b.onclick = () => mine(i, k); }); });
  show(0, 0);
  new IntersectionObserver(([e], me) => { if (e.isIntersecting && window.stage) { to = stage(canvas, SET.Roles[0][0], ...SET.Roles[0][1]); show(at, way); me.disconnect(); } }, { rootMargin: '100px' }).observe(canvas);
  new IntersectionObserver(([e]) => { near = e.intersectionRatio > 0.5; next(); }, { threshold: [0, 0.51] }).observe(canvas);
})();
