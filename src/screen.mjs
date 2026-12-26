// The screens of `openfactory open`: the opening, the welcome, every factory at once, and the pages of one. Each is a plain function of the
// state, so a test reads the same screen a person does.
import { bars, belt, beside, blocks, bold, card, chart, column, cut, dim, ends, ground, HERE, ink, large, left, middle, mix, name, on, pad, pick, pill, ruler, size, spinner, whole, wrap } from './draw.mjs';
import { faults, isOpen, linesOf } from './lines.mjs';
import { DAYS, table, trendLine, typical, verdict } from './pace.mjs';
import { withUnit } from './watch.mjs';

export const TABS = ['Overview', 'Performance', 'Work', 'Numbers', 'Setup'];
const SIDE = 26;
const FIXED = 7;
const sideOf = (width) => (width >= 90 ? SIDE : 0);
const roomOf = (width) => width - sideOf(width) - 4;
/** How many lines of a page show at once. */
export const inside = (height) => height - FIXED;

export function since(from, now) {
  const m = from === null ? NaN : Math.max(0, Math.round((now - Date.parse(from)) / 60_000));
  return Number.isNaN(m) ? '' : m < 60 ? `${m} min` : m < 48 * 60 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} days`;
}
const LOOK = { good: ['✓', 'good', 'Runs well'], look: ['!', 'warn', 'Needs a look'], unknown: ['?', 'dim', "Can't tell"] };
const MARK = { over: ['✗', 'bad'], old: ['?', 'warn'], few: ['?', 'warn'], none: ['?', 'warn'], ok: ['✓', 'good'] };
const ORDER = Object.keys(MARK);
const entry = (mark, words, end, width) => ends(`${mark} ${cut(words, width - 3 - size(end))}`, dim(end), width);
const more = (list, most, page) => (list.length > most ? [...list.slice(0, most), dim(`  ${list.length - most} more on ${page}`)] : list);
const people = (list, mark, now, width, sel) => {
  const names = Math.min(Math.floor(width * 0.35), Math.max(0, ...list.map((x) => size(x.who ?? '')))); // one column, so the work lines up
  return list.map((x) => {
    const end = since(x.since, now);
    return pick(sel === x, ends(`${mark} ${names ? `${bold(pad(cut(x.who ?? '', names), names))}  ` : ''}${cut(x.what, Math.max(4, width - (names ? names + 5 : 3) - size(end)))}`, dim(end), width));
  });
};
// Less time is better, more shipped is better.
const change = (m, better) => (m.startsWith('↑') || m.startsWith('↓') ? ink(m, m.startsWith(better) ? 'good' : 'warn') : dim(m === '=' ? 'as before' : m));
/** Cards with one large number each. A low window gets the number in small. */
function tiles(width, low, ...all) {
  const made = all.map(([title, value, under, tone, colour]) => ({ title, tone, lines: (w) => [...(low ? [bold(ink(value, colour ?? 'text'))] : large(value, w, colour)), size(under) > w ? under.replace('in 7 days', '7 days') : under] }));
  return width >= 72 ? beside(width, ...made) : [...beside(width, ...made.slice(0, 2)), ...beside(width, ...made.slice(2))];
}
const flow = (p) => { const rows = p ? table(p) : []; return [
  ['Shipped', p ? String(p.now.shipped) : '–', p ? `${change(rows[0][3], '↑')} ${dim('in 7 days')}` : dim('no history')],
  ['Time to land', typical(p), p ? `${change(rows[1][3], '↓')} ${dim('typical')}` : ''],
]; };

/** The two weeks: this one bright, the one before quiet. */
const weeks = (p, width, high, grow, values) => {
  const each = column(DAYS, width);
  const half = each * (DAYS / 2);
  return [...chart(p.days, width, high, { now: DAYS / 2, grow }), ...(values && each >= 5 ? [p.days.map((v, i) => { const t = middle(String(v), each - 1); return `${i < DAYS / 2 ? dim(t) : t} `; }).join('')] : []),
    `${dim(pad(cut(half > 16 ? 'the week before' : 'week before', half - 1), half))}${ink(cut('last 7 days', half), 'pink')}`, ...(p.partial ? [ink('Only a part of the history is here, so this is too low.', 'warn')] : [])];
};
const numbersOf = (s) => [...s.numbers].sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state));
const valueOf = (n) => (n.state === 'none' ? 'not measured' : `${withUnit(n.value, n.unit)}${n.state === 'old' ? ', old' : n.state === 'few' ? ', too few' : ''}`);
const limitOf = (n) => `${n.max === undefined ? 'at least' : 'at most'} ${withUnit(n.max ?? n.min, n.unit)}`;
const numberCard = (n, grow, sel) => { const [sign, colour] = MARK[n.state]; return { title: '', lines: (w) => [
  ...wrap(n.title, w - 2).map((l, i) => pick(!i && sel === n, `${i ? ' ' : ink(sign, colour)} ${bold(l)}`)),
  ends(`  ${ink(valueOf(n), colour)}`, dim(limitOf(n)), w), `  ${ruler(n.value, n.max ?? n.min, n.max !== undefined, w - 2, colour, grow)}`,
  ...(n.state !== 'ok' ? wrap(`Why it matters: ${n.why}`, w - 2).map((l) => dim(`  ${l}`)) : [])] }; };
/** Cards in two columns where there is room, and one below the other where not. */
const grid = (list, width) => (width < 84 ? list.flatMap((c) => beside(width, c)) : Array.from({ length: Math.ceil(list.length / 2) }, (_, i) => list.slice(i * 2, i * 2 + 2)).flatMap((two) => beside(two.length < 2 && list.length > 1 ? (width - 2) >> 1 : width, ...two)));
const isQuiet = (s) => s?.live === false;
const held = (s) => `${s.rows.filter((r) => !isOpen(r)).length} of ${s.rows.length} rows hold${s.without?.length ? `, ${s.without.length} left out` : ''}`;
const found = (s, r, width) => faults(s, r).flatMap(({ message, files }) => [...wrap(message, width - 4).map((l) => dim(`    ${l}`)), ...(files.length ? [`    ${ink(cut(`${files[0]}${files.length > 1 ? ` and ${files.length - 1} more` : ''}`, width - 4), 'pink')}`] : [])]);

const PAGES = {
  Overview(s, { width, now, tick, low, grow, sel }) {
    const { state, why } = verdict(s);
    const [sign, colour, words] = LOOK[state];
    const dark = numbersOf(s).filter((n) => !['ok', 'over'].includes(n.state)); // what is over its limit stands under "Needs a look"
    const reasons = { title: words, tone: colour, lines: (w) => (why.length ? more(why.map((x) => pick(sel === x, `${ink(sign, colour)} ${cut(x, w - 2)}`)), 6, 'the other pages') : [`${ink('✓', 'good')} Nothing needs a look`]) };
    const shipped = { title: 'Shipped each day', lines: (w) => (s.pace ? weeks(s.pace, w, 4, grow) : [dim('Git has no history to read here')]) };
    const needs = { title: 'Needs you', tone: s.needs.length ? 'warn' : 'dim', lines: (w) => (s.needs.length ? more(people(s.needs, ink('!', 'warn'), now, w, sel), 5, 'Work') : [dim('Nothing waits for you')]) };
    const work = { title: 'At work', lines: (w) => (s.working.length ? more(people(s.working, spinner(tick), now, w, sel), 5, 'Work') : [dim('Nobody works right now')]) };
    const own = { title: 'Numbers', lines: (w) => (s.numbers.length ? [blocks(numbersOf(s).reverse().map((n) => MARK[n.state][1]), w), `${s.numbers.filter((n) => n.state === 'ok').length} of ${s.numbers.length} within their limits`, ...more(dark.map((n) => entry(ink(...MARK[n.state]), n.title, valueOf(n), w)), 3, 'Numbers')] : [dim('No limits yet')]) };
    const setup = { title: 'Setup', lines: (w) => [...(s.rows.length ? [blocks([...s.rows.filter((r) => !isOpen(r)).map(() => 'good'), ...s.rows.filter(isOpen).map(() => 'bad')], w)] : []), held(s)] };
    return [...tiles(width, low, ...flow(s.pace), ['At work now', String(s.working.length), dim(s.working.length === 1 ? 'agent' : 'agents')], ['For you', String(s.needs.length), s.needs.length ? ink('waiting', 'warn') : dim('nothing waits'), s.needs.length ? 'warn' : 'dim', s.needs.length ? 'warn' : 'text']),
      ...grid([reasons, shipped, needs, work, own, setup], width)];
  },
  Performance(s, { width, low, grow }) {
    if (!s.pace) return card('', [dim('Git has no history to read here')], width);
    const p = s.pace;
    const [, , fixes, back] = table(p);
    const trends = numbersOf(s).filter((n) => n.trend);
    const teams = (s.departments ?? []).filter((d) => d.pace);
    return [...tiles(width, low, ...flow(p), ['Were repairs', fixes[1], dim(`${fixes[2]} before`)], ['Taken back', back[1], dim(`${back[2]} before`)]),
      ...beside(width, { title: `Shipped each day, on ${p.branch}`, lines: (w) => weeks(p, w, low ? 5 : 8, grow, true) }),
      ...(teams.length ? beside(width, { title: 'Departments, finished in 7 days', lines: (w) => teams.map((d) => ends(cut(d.title, w - 34), `${d.pace.now.shipped}, ${d.pace.before.shipped} the week before`, w)) }) : []),
      ...grid(trends.map((n) => ({ lines: (w) => [...wrap(n.title, w - 2).map((l, i) => `${i ? ' ' : ink(...MARK[n.state])} ${bold(l)}`), ends(`  ${ink(bars(n.trend), 'pink')}`, dim(cut(trendLine(n).slice(bars(n.trend).length + 2), w - n.trend.length - 4)), w)] })), width)];
  },
  Work: (s, { width, now, tick, sel }) => [...(s.goals?.some((g) => !g.done) ? beside(width, { title: 'Big pieces of work', lines: (w) => s.goals.flatMap((g) => (g.done ? [] : [
    pick(sel === g, ends(`${g.look.length || g.ask.length ? ink('✗', 'warn') : ink('✓', 'good')} ${bold(cut(g.title, w - 16))}`, dim(g.owner ? `tried ${g.tries}×` : ''), w)),
    ...[...g.ask.map((x) => `for you: ${x}`), ...g.look, ...g.alone].map((x) => dim(cut(`    ${x}`, w)))])) }) : []), ...beside(width, { title: `Needs you, ${s.needs.length}`, tone: s.needs.length ? 'warn' : 'dim', lines: (w) => (s.needs.length ? people(s.needs, ink('!', 'warn'), now, w, sel) : [dim('Nothing waits for you')]) }),
    ...beside(width, { title: `At work, ${s.working.length}`, lines: (w) => (s.working.length ? people(s.working, spinner(tick), now, w, sel) : [dim('Nobody works right now')]) })],
  Numbers: (s, { width, grow, sel }) => (s.numbers.length ? grid(numbersOf(s).map((n) => numberCard(n, grow, sel)), width) : card('', [dim('No limits yet. They go under "watch" in .openfactory.json')], width)),
  Setup(s, { width, sel }) {
    const open = s.rows.filter(isOpen);
    const places = [...new Set(s.rows.map((r) => r.station))];
    const holds = places.map((p) => [p, s.rows.filter((r) => r.station === p && !isOpen(r)), s.rows.filter((r) => r.station === p)]).filter(([, a]) => a.length);
    return [...beside(width, { title: 'Setup', lines: (w) => [...(s.rows.length ? [blocks([...s.rows.filter((r) => !isOpen(r)).map(() => 'good'), ...open.map(() => 'bad')], w)] : []), held(s)] }),
      ...(s.departments?.length ? grid(s.departments.map((d) => ({ title: d.title, tone: d.meets ? 'good' : 'warn', lines: (w) => [blocks(Array.from({ length: d.of }, (_, i) => (i < d.met ? 'good' : 'bad')), w), `${d.met} of ${d.of} rows`] })), width) : []),
      ...(open.length ? beside(width, { title: `Still open, ${open.length}`, tone: 'bad', lines: (w) => open.flatMap((r) => [pick(sel === r, `${ink('✗', 'bad')} ${bold(cut(r.title, w - 2))}`), ...found(s, r, w)]) }) : []),
      ...grid(holds.map(([p, good, all]) => ({ title: `${p ? p[0].toUpperCase() + p.slice(1) : 'Holds'}, ${good.length} of ${all.length}`, tone: good.length === all.length ? 'good' : 'dim', lines: (w) => good.flatMap((r) => wrap(r.title, w - 2).map((l, i) => pick(!i && sel === r, `${i ? ' ' : ink('✓', 'good')} ${l}`))) })), width)];
  },
};

// What a page rests on. When that could not be read, the page says so first, so nobody takes it for good news.
const RESTS_ON = { Performance: ['history'], Work: ['status', 'tasks'], Numbers: ['limits', 'status'], Setup: ['setup'] };
const unread = (s, tab, width) => (RESTS_ON[tab] ?? []).map((part) => s.unread?.[part]).filter(Boolean).flatMap((x) => [ink(cut(`! ${x}`, width), 'warn'), '']);

/** The lines of the page a person is on that open. */
export function choices({ factories, at, tab = 0, status }) {
  const s = status[factories[at - 1]?.folder];
  return !s || s.error ? [] : linesOf(s, TABS[tab], { why: verdict(s).why, numbers: numbersOf(s) });
}
/** The chosen line keeps its name while others come and go. When it is gone, the one in its place is chosen. Until a person has `chosen`, it is the first. */
export function settle(state, chosen = false) {
  const names = state.at ? choices(state).map((x) => x.id) : state.factories.map((f) => f.folder);
  // Nothing could be read this time: the choice waits.
  if (!names.length) return { ...state, open: state.at ? state.open ?? null : null };
  const at = names.indexOf(state.on);
  const line = at >= 0 ? at : Math.max(0, Math.min(state.line ?? 0, names.length - 1));
  return { ...state, line, on: chosen || state.on !== undefined ? names[line] : undefined, open: state.at ? state.open ?? null : null };
}
/** One line, opened: all of it, why it matters, and what a person can do. `helpers` are the agents here that can take it on. */
function opened(x, { width, now, helpers = [], note }) {
  const said = note ? beside(width, { title: 'It did not work', tone: 'warn', lines: (w) => whole(note, w) }) : [];
  const title = { title: '', lines: (w) => [...whole(x.title, w).map((l) => bold(l)), ...(x.since ? [dim(`${since(x.since, now)} ago`)] : []),
    ...x.parts.flatMap(([head, lines]) => ['', bold(ink(head, 'dim')), ...lines.flatMap((l) => whole(l, w))])] };
  if (x.to) return [...beside(width, title), ...beside(width, { title: 'What you can do', tone: 'pink', lines: () => [`${pill('Enter', 'pink')}  see it on ${bold(x.to.tab)}`] })];
  if (!x.task) return beside(width, title);
  const start = helpers.map((h, i) => `${pill(String(i + 1), 'pink')}  ${bold(x.verb)} with ${h.name}`);
  return [...said, ...beside(width, title), ...(start.length ? beside(width, { title: 'What your agent is told', lines: (w) => whole(x.task, w) }) : []),
    ...beside(width, { title: 'What you can do', tone: 'pink', lines: (w) => (start.length ? [...start, '', ...whole('It opens right here with those words, and works by your usual rules. When you leave it, you are back on this page.', w).map(dim)]
      : [...whole('Give these words to your agent:', w).map(dim), '', ...whole(x.task, w)]) })];
}
const roomy = ({ width, height }) => width >= 60 && height >= 14;
/** Where a page starts on the screen: where the person paged to, or so that the chosen line is in sight. */
export function topOf(state, all, high) {
  const chosen = state.paged || state.open ? -1 : all.findIndex((l) => l.includes(HERE));
  return Math.min(Math.max(state.from ?? 0, chosen >= high - 2 ? chosen - high + 6 : 0), Math.max(0, all.length - high));
}
/** Whether the open line has been read to its end, the words for the agent included. Only then can an agent get them. */
export function readToEnd(state, all, dims) {
  const s = state.status[state.factories[state.at - 1]?.folder];
  const high = inside(dims.height);
  return !!state.open && roomy(dims) && !!s && !s.error && topOf(state, all, high) + high >= all.length;
}

/** The lines of a page, before any are scrolled away. */
export function page({ factories, at, tab = 0, status, now, tick = 0, turned, line = 0, open = null, helpers, note }, width, height = 50) {
  const grow = turned === undefined ? 1 : 1 - (1 - Math.min(1, (tick - turned + 1) / 7)) ** 3; // what is measured rises when a page opens
  const room = roomOf(width);
  const f = factories[at - 1];
  const shown = (s) => {
    const here = choices({ factories, at, tab, status })[line];
    return open ? opened(open, { width: room, now, helpers, note }) : [...unread(s, TABS[tab], room), ...PAGES[TABS[tab]](s, { width: room, now, tick, low: height < 34, grow, sel: here?.of })];
  };
  if (f) {
    const s = status[f.folder];
    return !s ? ['', `${spinner(tick)} Reading ${cut(f.name, room - 12)} …`] : s.error ? card('', [ink(cut(s.error, room - 4), 'bad')], room) : shown(s);
  }
  const quiet = factories.filter((x) => isQuiet(status[x.folder]));
  const rest = quiet.map((x) => {
    const s = status[x.folder];
    const [sign, colour, words] = LOOK[verdict(s).state];
    return pick(factories[line] === x, entry(ink(sign, colour), x.name, s.error ? 'not readable' : `${words} · ${s.pace?.now.shipped ?? '–'} shipped in 7 days`, room - 4));
  });
  return [...factories.filter((x) => !quiet.includes(x)).flatMap((x) => {
    const s = status[x.folder];
    if (!s) return card('', [pick(factories[line] === x, bold(cut(x.name, room - 4))), `${spinner(tick)} Reading …`], room);
    const [sign, colour, words] = LOOK[verdict(s).state];
    const why = verdict(s).why;
    const inner = room - 4;
    const fact = (n, w) => `${bold(String(n))} ${dim(w)}`;
    const digits = large(String(s.pace?.now.shipped ?? '–'), 20);
    const wide = Math.max(...digits.map(size)) + 3;
    const graph = s.pace && inner >= 76 ? chart(s.pace.days, 28, 3, { now: DAYS / 2, grow }) : [];
    const says = [dim('shipped in 7 days'), fact(typical(s.pace), 'to land'), `${fact(s.working.length, 'at work')}   ${fact(s.needs.length, 'for you')}`];
    return card('', [pick(factories[line] === x, ends(bold(cut(x.name, inner - 20)), pill(`${sign} ${words}`, colour), inner)), '', ...says.map((l, k) => ends(`${pad(digits[k] ?? '', wide)}${l}`, graph[k] ?? '', inner)), '', dim(cut(why.length ? why.join(' · ') : 'Nothing needs a look', inner))], room);
  }), ...(quiet.length ? card('Not running now', rest, room) : [])];
}

/** Factories where someone works come first. The chosen one stays chosen. */
export function arrange(state) {
  const here = state.factories[state.at - 1]?.folder;
  const off = (f) => isQuiet(state.status[f.folder]);
  const factories = [...state.factories.filter((f) => !off(f)), ...state.factories.filter(off)];
  const at = here === undefined ? 0 : factories.findIndex((f) => f.folder === here) + 1;
  return { ...state, factories, at };
}

/** The whole screen, one string for each line, never wider or higher than the terminal. */
export function frame(state, { width, height }) {
  const { factories, at = 0, tab = 0, from = 0, status = {}, now = Date.now(), tick = 0, line = 0, open = null } = state;
  if (!roomy({ width, height })) return [ground('Make this window larger: 60 by 14 at least.', width)];
  const side = sideOf(width);
  const room = roomOf(width);
  const f = factories[at - 1];
  const s = status[f?.folder];
  const all = page({ ...state, factories, at, tab, status, now, tick }, width, height);
  const high = inside(height);
  const top = topOf({ ...state, from }, all, high);
  const ready = readToEnd({ ...state, factories, at, status }, all, { width, height });
  const read = factories.map((x) => status[x.folder]).filter(Boolean);
  const sum = (k) => read.reduce((n, x) => n + x[k].length, 0);
  const age = s?.at ?? Math.min(...read.map((x) => x.at));
  const entries = [{ name: 'All factories' }, ...factories];
  const each = Math.max(2, Math.min(4, Math.floor((height - 4) / entries.length)));
  const fits = Math.max(1, Math.floor((height - 4) / each));
  const first = Math.max(0, at - fits + 1);
  const off = factories.filter((x) => isQuiet(status[x.folder])).length;
  const list = !side ? [] : entries.slice(first, first + fits).flatMap((x, i) => {
    const mine = status[x.folder];
    const [sign, colour] = mine ? LOOK[verdict(mine).state] : [' ', 'dim'];
    const here = first + i === at;
    const row = (l) => (here ? `${ink('▌', 'pink')}${on(pad(l, SIDE - 3), 'raised')}` : ` ${pad(l, SIDE - 3)}`);
    const under = !x.folder ? (off ? `${factories.length - off} running, ${off} not` : `${factories.length} in all`) : !mine ? 'reading …' : mine.error ? 'not readable' : isQuiet(mine) ? 'not running now' : `${mine.pace?.now.shipped ?? '–'} shipped · ${mine.working.length} busy`;
    return [row(` ${ends(here ? bold(cut(x.name, SIDE - 8)) : cut(x.name, SIDE - 8), ink(sign, colour), SIDE - 5)}`), row(` ${dim(cut(under, SIDE - 5))}`), ...(each === 4 && mine?.pace ? [row(` ${ink(bars(mine.pace.days), here ? 'pink' : 'block')}`)] : []), ...(each > 2 ? [''] : [])];
  });
  const [sign, colour, words] = s ? LOOK[verdict(s).state] : [];
  const title = ends(bold(cut(f?.name ?? 'All factories', room - 20)), s ? pill(`${sign} ${words}`, colour) : '', room);
  const count = !s || s.error ? {} : { Work: [s.needs.length, 'warn'], Numbers: [s.numbers.filter((n) => n.state === 'over').length, 'bad'], Setup: [s.rows.filter(isOpen).length, 'bad'] };
  const tabs = f ? TABS.map((t, i) => { const [n, tone] = count[t] ?? [0]; const label = room >= 70 && n ? ` ${n}` : ''; return i === tab ? pill(`${t}${label}`, 'pink') : ` ${dim(t)}${label ? ink(label, tone) : ''} `; }).join(room >= 70 ? '  ' : '') : dim('How every factory is doing');
  const main = [title, '', tabs, ...all.slice(top, top + high).map((l) => l.replaceAll(HERE, ''))];
  const some = f ? choices({ factories, at, tab, status }) : factories;
  const here = f ? open : null;
  const more = all.length > high ? [['space', side ? `more, ${top + 1}-${Math.min(all.length, top + high)} of ${all.length}` : 'more']] : [];
  const keys = (here ? [['esc', 'back'], ...(here.to ? [['enter', 'go there']] : here.task && state.helpers?.length ? [ready ? ['1', here.verb.toLowerCase()] : ['space', 'read on, then 1 starts it']] : []), ...(here.task && !ready && state.helpers?.length ? [] : more), ['q', 'quit']]
    : [...(some.length ? [['↑↓', 'choose'], ['enter', 'open']] : []), ...(f ? [['←→', 'page'], ['esc', 'all factories']] : []), ...more, ...(width >= 100 || state.sure ? [['r', 'refresh'], ...(f ? [['x', state.sure ? 'again hides it' : 'hide']] : [])] : []), ['q', 'quit']]).map(([k, w]) => `${ink(k, 'pink')} ${dim(w)}`).join('   ');
  return [
    ends(`  ${ink('■', 'pink')} ${bold('OpenFactory')}`, `${dim(`${sum('working')} at work   ${sum('needs')} for you`)}  `, width),
    '',
    ...Array.from({ length: height - 4 }, (_, i) => `  ${side ? pad(list[i] ?? '', side) : ''}${main[i] ?? ''}`),
    '',
    ends(`  ${keys}`, `${dim(!read.length ? '' : now - age < 60_000 ? 'just now' : `${since(new Date(age).toISOString(), now)} ago`)}  `, width),
  ].map((l) => ground(l, width));
}

const centred = (lines, { width, height }) => {
  const above = Math.max(0, (height - lines.length) >> 1);
  return [...Array(above).fill(''), ...lines.slice(0, height), ...Array(Math.max(0, height - above - lines.length)).fill('')].map((l) => ground(middle(l, width), width));
};
const small = ({ width, height }) => width < 60 || height < 18;
// The picture stays only where every line has room under it, the keys included.
const fitting = (make, dims) => { const lines = make(small(dims)); return centred(lines.length > dims.height ? make(true) : lines, dims); };
// The maker's name comes out of the ground colour once the large name is lit.
const maker = (t) => `${ink('Made by', mix('base', 'dim', t))} ${bold(ink('Agently', mix('base', 'pink', t)))}`;
/** The first seconds: the name lights up while the factories are read. */
export function opening({ factories, status = {}, tick = 0 }, t, dims) {
  const rows = factories.slice(0, 4).map((f) => { const s = status[f.folder]; return pad(`${s ? ink('✓', 'good') : spinner(tick)} ${s ? cut(f.name, 28) : dim(cut(f.name, 28))}`, 30); });
  return fitting((low) => [...(low ? [bold('OpenFactory')] : [...belt(tick, dims.width - 4), '', ...name(Math.min(1, t / 0.55))]), '', dim('The open standard for AI factories'), maker((t - 0.55) / 0.2), '', ...rows], dims);
}
/** No factory yet: what this is, and one key to begin. */
export function welcome({ folder, tick = 0, wide = false }, dims) {
  return fitting((low) => [...(low ? [bold('OpenFactory')] : [...belt(tick, dims.width - 4), '', ...name(1)]), '', bold('See how well your factory runs'), dim('What ships, how fast, who works on it, and what waits for you'), maker(1), '',
    ...(wide ? [cut('Go to the folder of a project, and start openfactory there', dims.width - 2)] : [`${pill('Enter', 'pink')}  add ${bold(cut(folder, 40))}`, '', dim('It only reads your project')]), '', `${ink('q', 'pink')} ${dim('quit')}`], dims);
}
