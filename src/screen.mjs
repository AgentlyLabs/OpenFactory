// The screens of `openfactory open`: the opening, the welcome, every factory at once, and the pages of one. Each is a plain function of the
// state, so a test reads the same screen a person does.
import { belt, beside, bold, chart, cut, dim, ends, gauge, ground, ink, left, middle, mix, name, on, pad, panel, pill, size, spinner } from './draw.mjs';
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
const people = (list, mark, now, width) => list.map((x) => {
  const end = since(x.since, now);
  const who = x.who ? `${cut(x.who, Math.floor(width / 2) - 2)}  ` : '';
  return ends(`${mark} ${bold(who)}${cut(x.what, Math.max(4, width - 3 - size(who) - size(end)))}`, dim(end), width);
});
// Less time is better, more shipped is better.
const change = (m, better) => (m.startsWith('↑') || m.startsWith('↓') ? ink(m, m.startsWith(better) ? 'good' : 'warn') : dim(m === '=' ? 'as before' : m));

function tiles(s, width) {
  const p = s.pace;
  const rows = p ? table(p) : null;
  const tile = (title, big, small, tone) => ({ title, tone, lines: () => [bold(big), small] });
  const all = [
    tile('Shipped', p ? String(p.now.shipped) : '–', p ? `${change(rows[0][3], '↑')} ${dim(width >= 88 ? 'in 7 days' : '7 days')}` : dim('no history')),
    tile(width >= 80 ? 'Time to land' : 'To land', typical(p), p ? `${change(rows[1][3], '↓')} ${dim('typical')}` : ''),
    tile('At work now', String(s.working.length), dim(s.working.length === 1 ? 'agent' : 'agents')),
    tile('For you', String(s.needs.length), s.needs.length ? ink('waiting', 'warn') : dim('nothing waits'), s.needs.length ? 'warn' : 'line'),
  ];
  return width >= 72 ? beside(width, ...all) : [...beside(width, ...all.slice(0, 2)), ...beside(width, ...all.slice(2))];
}

const daily = (p, width, high) => {
  const wide = Math.min(width, Math.max(1, Math.min(8, Math.floor(width / DAYS))) * DAYS);
  return [...chart(p.days, width, high), dim(ends(`${DAYS} days ago`, 'today', wide)), ...(p.partial ? [ink('Only a part of the history is here, so this is too low.', 'warn')] : [])];
};
const numbersOf = (s) => [...s.numbers].sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state));
const valueOf = (n) => (n.state === 'none' ? 'not measured' : `${withUnit(n.value, n.unit)}${n.state === 'old' ? ', old' : n.state === 'few' ? ', too few' : ''}`);
const limitOf = (n) => `${n.max === undefined ? 'at least' : 'at most'} ${withUnit(n.max ?? n.min, n.unit)}`;
function numberLines(n, width) {
  const [sign, colour] = MARK[n.state];
  const part = n.value === undefined ? 0 : n.max === undefined ? n.value / (n.min || 1) : n.value / (n.max || 1);
  return [entry(ink(sign, colour), n.title, `${valueOf(n)}  (${limitOf(n)})`, width), `  ${gauge(part, Math.max(4, width - 2), colour)}`, ...(n.state !== 'ok' ? [dim(cut(`  Why it matters: ${n.why}`, width))] : [])];
}
const isQuiet = (s) => s?.live === false;
const isOpen = (r) => r.state !== 'pass' && r.state !== 'skip';
const held = (s) => `${s.rows.filter((r) => !isOpen(r)).length} of ${s.rows.length} rows hold${s.without?.length ? `, ${s.without.length} left out` : ''}`;
const setupLine = (s, width) => { const n = s.rows.filter((r) => !isOpen(r)).length; return [held(s), gauge(s.rows.length ? n / s.rows.length : 0, width, n === s.rows.length ? 'good' : 'warn')]; };

const PAGES = {
  Overview(s, width, now, tick) {
    const { state, why } = verdict(s);
    const [sign, colour, words] = LOOK[state];
    const reasons = { title: words, tone: colour === 'dim' ? 'line' : colour, lines: (w) => (why.length ? more(why.map((x) => `${ink(sign, colour)} ${cut(x, w - 2)}`), 6, 'the other pages') : [`${ink('✓', 'good')} Nothing needs a look`]) };
    const shipped = { title: 'Shipped each day', lines: (w) => (s.pace ? daily(s.pace, w, 4) : [dim('Git has no history to read here')]) };
    const needs = { title: 'Needs you', lines: (w) => (s.needs.length ? more(people(s.needs, ink('!', 'warn'), now, w), 5, 'Work') : [dim('Nothing waits for you')]) };
    const work = { title: 'At work', lines: (w) => (s.working.length ? more(people(s.working, spinner(tick), now, w), 5, 'Work') : [dim('Nobody works right now')]) };
    const dark = numbersOf(s).filter((n) => !['ok', 'over'].includes(n.state)); // what is over its limit stands under "Needs a look"
    const own = { title: 'Numbers', lines: (w) => [s.numbers.length ? `${s.numbers.filter((n) => n.state === 'ok').length} of ${s.numbers.length} within their limits` : dim('No limits yet'), ...more(dark.map((n) => entry(ink(...MARK[n.state]), n.title, valueOf(n), w)), 3, 'Numbers')] };
    const setup = { title: 'Setup', lines: () => [held(s)] };
    const pairs = [[reasons, shipped], [needs, work], [own, setup]];
    return [...tiles(s, width), ...(width >= 84 ? pairs.flatMap((p) => beside(width, ...p)) : pairs.flat().flatMap((p) => beside(width, p)))];
  },
  Performance(s, width) {
    if (!s.pace) return panel('', [dim('Git has no history to read here')], width);
    const p = s.pace;
    const pairs = [[p.now.shipped, p.before.shipped], [p.now.hours, p.before.hours], [p.now.shipped ? p.now.repairs / p.now.shipped : 0, p.before.shipped ? p.before.repairs / p.before.shipped : 0], [p.now.undone, p.before.undone]];
    const against = beside(width, { title: 'These 7 days against the 7 before', lines: (w) => table(p).flatMap(([title, a, b, m], i) => {
      const most = Math.max(...pairs[i].map((v) => v ?? 0));
      const long = Math.max(4, w - 20);
      const bar = (v, c) => gauge(most ? (v ?? 0) / most : 0, long, c);
      return [ends(bold(cut(title, w - 10)), change(m, i ? '↓' : '↑'), w), `${pad(dim('now'), 8)}${bar(pairs[i][0], 'pink')} ${left(a, 10)}`, `${pad(dim('before'), 8)}${bar(pairs[i][1], 'dim')} ${left(dim(b), 10)}`, ''];
    }).slice(0, -1) });
    const trends = numbersOf(s).filter((n) => n.trend);
    const teams = (s.departments ?? []).filter((d) => d.pace);
    return [...beside(width, { title: `Shipped each day, on ${p.branch}`, lines: (w) => [...daily(p, w, 7), dim(`${Math.min(...p.days)} to ${Math.max(...p.days)} a day`)] }), ...against,
      ...(teams.length ? beside(width, { title: 'Departments, finished in 7 days', lines: (w) => teams.map((d) => ends(cut(d.title, w - 34), `${d.pace.now.shipped}, ${d.pace.before.shipped} the week before`, w)) }) : []),
      ...(trends.length ? beside(width, { title: 'Your own numbers over time', lines: (w) => trends.flatMap((n) => [entry(ink(...MARK[n.state]), n.title, valueOf(n), w), `  ${ink(cut(trendLine(n), w - 2), 'pink')}`]) }) : [])];
  },
  Work: (s, width, now, tick) => [...(s.goals?.some((g) => !g.done) ? beside(width, { title: 'Big pieces of work', lines: (w) => s.goals.filter((g) => !g.done).flatMap((g) => [
    ends(`${g.look.length || g.ask.length ? ink('✗', 'warn') : ink('✓', 'good')} ${bold(cut(g.title, w - 16))}`, dim(g.owner ? `tried ${g.tries}×` : ''), w),
    ...[...g.ask.map((x) => `for you: ${x}`), ...g.look, ...g.alone].map((x) => dim(cut(`    ${x}`, w)))]) }) : []), ...beside(width, { title: `Needs you, ${s.needs.length}`, tone: s.needs.length ? 'warn' : 'line', lines: (w) => (s.needs.length ? people(s.needs, ink('!', 'warn'), now, w) : [dim('Nothing waits for you')]) }),
    ...beside(width, { title: `At work, ${s.working.length}`, lines: (w) => (s.working.length ? people(s.working, spinner(tick), now, w) : [dim('Nobody works right now')]) })],
  Numbers: (s, width) => beside(width, { title: 'Your numbers against your limits', lines: (w) => (s.numbers.length ? numbersOf(s).flatMap((n) => [...numberLines(n, w), '']).slice(0, -1) : [dim('No limits yet. They go under "watch" in .openfactory.json')]) }),
  Setup: (s, width) => [...beside(width, { title: 'Setup', lines: (w) => setupLine(s, w) }),
    ...(s.departments?.length ? beside(width, { title: 'Departments', lines: (w) => s.departments.flatMap((d) => [ends(`${d.meets ? ink('✓', 'good') : ink('✗', 'bad')} ${cut(d.title, w - 20)}`, `${d.met} of ${d.of} rows`, w), gauge(d.of ? d.met / d.of : 0, w, d.meets ? 'good' : 'warn')]) }) : []),
    ...beside(width, { title: 'Rows', lines: (w) => [...s.rows.filter(isOpen), ...s.rows.filter((r) => !isOpen(r))].flatMap((r) => [`${isOpen(r) ? ink('✗', 'bad') : ink('✓', 'good')} ${cut(r.title, w - 2)}`,
      ...(isOpen(r) ? s.findings.filter((f) => f.row === r.id && ['problem', 'missing', 'ask'].includes(f.level)).map((f) => dim(cut(`    ${f.file ? `${f.file}: ` : ''}${f.message}`, w))) : [])]) })],
};

// What a page rests on. When that could not be read, the page says so first, so nobody takes it for good news.
const RESTS_ON = { Performance: ['history'], Work: ['status', 'tasks'], Numbers: ['limits', 'status'], Setup: ['setup'] };
const unread = (s, tab, width) => (RESTS_ON[tab] ?? []).map((part) => s.unread?.[part]).filter(Boolean).flatMap((x) => [ink(cut(`! ${x}`, width), 'warn'), '']);

/** The lines of a page, before any are scrolled away. */
export function page({ factories, at, tab = 0, status, now, tick = 0 }, width) {
  const room = roomOf(width);
  const f = factories[at - 1];
  if (f) {
    const s = status[f.folder];
    return !s ? ['', `${spinner(tick)} Reading ${cut(f.name, room - 12)} …`] : s.error ? panel('', [ink(cut(s.error, room), 'bad')], room, 'bad') : [...unread(s, TABS[tab], room), ...PAGES[TABS[tab]](s, room, now, tick)];
  }
  const quiet = factories.filter((x) => isQuiet(status[x.folder]));
  const rest = quiet.map((x) => {
    const s = status[x.folder];
    const [sign, colour, words] = LOOK[verdict(s).state];
    return entry(ink(sign, colour), x.name, s.error ? 'not readable' : `${words} · ${s.pace?.now.shipped ?? '–'} shipped in 7 days`, room);
  });
  return [...factories.filter((x) => !quiet.includes(x)).flatMap((x) => {
    const s = status[x.folder];
    if (!s) return panel(x.name, [`${spinner(tick)} Reading …`], room);
    const [sign, colour, words] = LOOK[verdict(s).state];
    const why = verdict(s).why;
    const fact = (n, w) => `${bold(String(n))} ${dim(w)}`;
    const graph = s.pace && room >= 76 ? chart(s.pace.days, 28, 3) : [];
    const says = [ink(`${sign} ${words}`, colour), `${fact(s.pace?.now.shipped ?? '–', 'shipped in 7 days')}   ${fact(typical(s.pace), 'to land')}`, `${fact(s.working.length, 'at work')}   ${fact(s.needs.length, 'for you')}`];
    return [...panel(x.name, [...says.map((l, k) => ends(l, graph[k] ?? '', room)), dim(cut(why.length ? why.join(' · ') : 'Nothing needs a look', room))], room)];
  }), ...(quiet.length ? panel('Not running now', rest, room) : [])];
}

/** Factories where someone works come first. The chosen one stays chosen. */
export function arrange(state) {
  const here = state.factories[state.at - 1]?.folder;
  const off = (f) => isQuiet(state.status[f.folder]);
  const factories = [...state.factories.filter((f) => !off(f)), ...state.factories.filter(off)];
  return { ...state, factories, at: here === undefined ? 0 : factories.findIndex((f) => f.folder === here) + 1 };
}

/** The whole screen, one string for each line, never wider or higher than the terminal. */
export function frame(state, { width, height }) {
  const { factories, at = 0, tab = 0, from = 0, status = {}, now = Date.now(), tick = 0 } = state;
  if (width < 60 || height < 14) return [ground('Make this window larger: 60 by 14 at least.', width)];
  const side = sideOf(width);
  const room = roomOf(width);
  const f = factories[at - 1];
  const s = status[f?.folder];
  const all = page({ factories, at, tab, status, now, tick }, width);
  const high = inside(height);
  const top = Math.min(from, Math.max(0, all.length - high));
  const read = factories.map((x) => status[x.folder]).filter(Boolean);
  const sum = (k) => read.reduce((n, x) => n + x[k].length, 0);
  const age = s?.at ?? Math.min(...read.map((x) => x.at));
  const entries = [{ name: 'All factories' }, ...factories];
  const each = entries.length * 3 <= height - 4 ? 3 : 2;
  const fits = Math.max(1, Math.floor((height - 4) / each));
  const first = Math.max(0, at - fits + 1);
  const off = factories.filter((x) => isQuiet(status[x.folder])).length;
  const list = !side ? [] : entries.slice(first, first + fits).flatMap((x, i) => {
    const mine = status[x.folder];
    const [sign, colour] = mine ? LOOK[verdict(mine).state] : [' ', 'dim'];
    const here = first + i === at;
    const row = (l) => (here ? `${ink('▌', 'pink')}${on(pad(l, SIDE - 3), 'raised')}` : ` ${pad(l, SIDE - 3)}`);
    const under = !x.folder ? (off ? `${factories.length - off} running, ${off} not` : `${factories.length} in all`) : !mine ? 'reading …' : mine.error ? 'not readable' : isQuiet(mine) ? 'not running now' : `${mine.pace?.now.shipped ?? '–'} shipped · ${mine.working.length} busy`;
    return [row(` ${ends(here ? bold(cut(x.name, SIDE - 8)) : cut(x.name, SIDE - 8), ink(sign, colour), SIDE - 5)}`), row(` ${dim(cut(under, SIDE - 5))}`), ...(each === 3 ? [''] : [])];
  });
  const [sign, colour, words] = s ? LOOK[verdict(s).state] : [];
  const title = ends(bold(cut(f?.name ?? 'All factories', room - 20)), s ? pill(`${sign} ${words}`, colour) : '', room);
  const tabs = f ? TABS.map((t, i) => (i === tab ? ink(bold(t), 'pink') : dim(t))).join('   ') : dim('How every factory is doing');
  const before = TABS.slice(0, tab).join('   ').length + (tab ? 3 : 0);
  const rule = f ? `${ink('─'.repeat(before), 'line')}${ink('━'.repeat(TABS[tab].length), 'pink')}${ink('─'.repeat(Math.max(0, room - before - TABS[tab].length)), 'line')}` : ink('─'.repeat(room), 'line');
  const main = [title, tabs, rule, ...all.slice(top, top + high)];
  const keys = [['↑↓', 'factory'], ...(f ? [['←→', 'page']] : [['enter', 'open']]), ...(all.length > high ? [['space', side ? `more, ${top + 1}-${Math.min(all.length, top + high)} of ${all.length}` : 'more']] : []), ['r', 'refresh'], ...(f ? [['x', state.sure ? 'again hides it' : 'hide']] : []), ['q', 'quit']].map(([k, w]) => `${ink(k, 'pink')} ${dim(w)}`).join('   ');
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
