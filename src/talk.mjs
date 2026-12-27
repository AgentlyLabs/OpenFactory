// How a chat looks: what the person said, what the agent did and answered, and the field to say more in.
import { beside, bold, cut, dim, ends, ink, on, once, pick, run, pad, size, spinner, whole } from './draw.mjs';
import { around } from './edit.mjs';
import { quietWords } from './pulse.mjs';
import { mayWords } from './who.mjs';

const [ORANGE, GREEN, BLUE, GREY] = [[226, 132, 98], [120, 214, 178], [92, 150, 255], [200, 200, 212]];
const BRAND = { 'claude-code': ['Claude', '✻', ORANGE, [ORANGE, [255, 184, 140]]], codex: ['ChatGPT', '⬡', GREEN, [[70, 170, 136], GREEN]], antigravity: ['Antigravity', '✦', BLUE, [BLUE, [160, 196, 255]]], 'gemini-cli': ['Gemini', '✦', BLUE, [BLUE, [176, 130, 255]]], 'grok-build': ['Grok', '◆', GREY, [[146, 146, 160], GREY]], opencode: ['OpenCode', '◇', GREY, [[146, 146, 160], GREY]] };
const brand = (agent) => BRAND[agent] ?? [null, '•', 'dim', [GREY, GREY]];
/** The sign of an agent, always the same one in the same colour. */
export const mark = (agent) => ink(brand(agent)[1], brand(agent)[2]);
/** What an account is called: whose AI it is, and the name the person gave it. The first one of an agent has none. */
export const called = (a) => { const [b] = brand(a?.agent); const own = b && a.name !== a.agent ? a.name.replace(new RegExp(`^${b}(-|$)`, 'i'), '') : ''; return [b ?? a?.name ?? '', own]; };
export const named = (a, strong) => { const [b, own] = called(a); return `${mark(a?.agent)} ${strong ? bold(b) : b}${own ? ` ${dim(own)}` : ''}`; };
const cutName = (a) => (size(named(a)) > 20 ? `${mark(a.agent)} ${cut(called(a).filter(Boolean).join(' '), 18)}` : named(a));
export const brandOf = (agent) => brand(agent)[3];
/** The colours of a bar: those of the AI, and warm ones when little is left. */
export const heat = (used, agent) => (used >= 90 ? [[246, 190, 92], [244, 98, 88]] : used >= 75 ? [[246, 190, 92], [246, 190, 92]] : brand(agent)[3]);
export const percent = (used) => (used >= 90 ? ink(`${Math.round(used)}%`, 'bad') : `${Math.round(used)}%`);
const DIFF = 6; // lines of a change that show
const change = (i, w) => { const all = [...i.minus.map((l) => ['-', l, [255, 150, 140], [47, 29, 33]]), ...i.plus.map((l) => ['+', l, [140, 230, 170], [24, 42, 35]])]; return [`  ${ink(i.state === 'failed' ? '✗' : '✓', i.state === 'failed' ? 'bad' : 'good')} ${ends(bold(cut(i.file, w - 18)), `${ink(`+${i.plus.length}`, 'good')} ${ink(`-${i.minus.length}`, 'bad')}`, w - 4)}`,
  ...all.slice(0, DIFF).map(([k, l, c, g]) => `    ${on(ink(pad(cut(`${k} ${l}`, w - 6), w - 6), c), g)}`), ...(all.length > DIFF ? [dim(`    ${all.length - DIFF} more lines`)] : [])]; };
/** One thing an agent said, did or changed. */
export const item = (i, w, tick) => (i.kind === 'text' ? ['', ...once('answer', i.text, w, () => whole(i.text, w - 4).map((l) => `  ${l}`))] : i.kind === 'diff' ? change(i, w) : [`  ${i.state === 'running' ? spinner(tick) : i.state === 'failed' ? ink('✗', 'warn') : ink('✓', 'good')} ${dim(cut(i.what, w - 6))}`]);

/** What the last answer was not allowed to do, all of it. */
export const wantsOf = (chat) => { const t = chat?.turns.at(-1); const seen = new Set(); return !t || t.running || t.alone ? [] : (t.wants ?? []).filter((x) => x.what && !seen.has(x.what) && seen.add(x.what)); };
export const asksFirst = (chat, w) => { const all = wantsOf(chat); return all.length ? ['', ...beside(w, { title: 'It asks you first', tone: 'warn', lines: (i) => [...all.filter((x) => x.rule), ...all.filter((x) => !x.rule)].flatMap((x) => [...whole(x.what, i - 2).map((l, k) => `${k ? ' ' : ink('›', x.rule ? 'warn' : 'dim')} ${x.rule ? l : dim(l)}`), ...(x.rule ? [] : [dim(cut('  this one can only be allowed in its own app', i))])]) })] : []; };
/** Everything said in a chat. */
export function talk(chat, w, tick) {
  return [...chat.turns.flatMap((t, n) => {
    const before = chat.turns[n - 1];
    const moved = before && before.account !== t.account ? [dim(`  ${mark(t.agent)} from here on with ${t.account}. It was told what was said, not more.`), ''] : [];
    return [...(n ? [''] : []), ...moved, ...once('said', t.text, w, () => whole(t.text, w - 4).map((l) => `${ink('▎', 'pink')}${on(pad(` ${l}`, w - 1), 'raised')}`)), '', ...t.items.flatMap((i) => item({ ...i, state: i.state === 'running' && !t.running ? 'failed' : i.state }, w, tick)),
      ...(t.live ? ['', ...whole(t.live, w - 4).map((l) => `  ${l}`)] : t.running && !t.items.some((i) => i.state === 'running') ? [`  ${spinner(tick)} ${dim('at work')}`] : []), ...(t.error ? ['', ...whole(t.error, w - 6).map((l, i) => `  ${i ? ' ' : ink('!', 'warn')} ${l}`)] : [])];
  }), ...asksFirst(chat, w)];
}
const LIST = 8;
/** The models that fit what was typed. The first one is the account's own choice, and a name that is not listed can be used as it stands. */
export const found = ({ all, words }) => { const w = words.trim().toLowerCase(); const hit = (all ?? []).filter((m) => m.toLowerCase().includes(w)); return [...(w ? [] : ['']), ...hit, ...(w && !hit.some((m) => m.toLowerCase() === w) ? [words.trim()] : [])]; };
/** The list to choose a model from. */
export const picker = (p, w, high = LIST) => { const most = Math.max(1, Math.min(LIST, high)); const list = found(p); const from = Math.max(0, Math.min(list.length - most, p.at - most + (most > 2 ? 2 : 1))); return beside(w, { title: 'Model', tone: 'pink', lines: (i) => [`${ink('❯', 'pink')} ${p.words ? `${cut(p.words, i - 6)}▏` : dim('Type to search, or its exact name')}`,
  ...list.slice(from, from + most).map((m, n) => { const known = !m || p.all?.includes(m); return pick(from + n === p.at, ends(cut(m || 'As this account is set', i - 14), !known ? dim('as typed') : m === p.now ? ink('now', 'good') : '', i)); }),
  ...(p.all ? list.length > most ? [dim(`${p.at + 1} of ${list.length}`)] : [] : [`${spinner(p.tick ?? 0)} ${dim('asking for its models')}`])] }); };
const HANDS = 5; // accounts that show at once
/** Who goes on with a chat: each account with exactly what its message would go with, and the words it gets. */
export const handing = ({ list, at, text, sure, waits = 0, running }, accounts, w, high = 20) => { const most = Math.max(1, Math.min(HANDS, high - 6 - !!waits)); const from = Math.max(0, Math.min(list.length - most, at - most + 1)); return beside(w, { title: 'Who goes on with this?', tone: sure ? 'warn' : 'pink', lines: (i) => [
  ...list.slice(from, from + most).map((x, n) => { const a = accounts.find((y) => y.name === x.account); const end = a && x.used >= 0 ? `${from + n === 0 && list.length > 1 && x.used < 95 ? `${ink('most room', 'good')}   ` : ''}${bold(percent(x.used))} ${dim('used')}` : dim(a ? 'does not say what is used' : 'is not here any more');
    return pick(from + n === at, ends(`${a ? cutName(a) : cut(x.account, 20)}${dim([x.model || 'its usual model', mayWords(a?.agent, x.alone)].filter(Boolean).map((l) => ` · ${l}`).join(''))}`, end, i)); }), '',
  dim(cut('It is told what was said and done so far, and then:', i)), ...((l) => [...l.slice(0, 2), ...(l.length > 2 ? [dim(`and ${l.length - 2} more lines`)] : [])])(whole(text, i - 2)).map((l) => `${ink('▎', 'pink')} ${l}`),
  ...(waits ? [dim(cut(waits === 1 ? '1 message waits here. It stays until you send it' : `${waits} messages wait here. They stay until you send them`, i))] : []),
  ...(!running ? [] : [ink(cut(sure ? '! Enter again stops the answer that still runs, and hands it over' : '! It still runs. Handing it over stops it first', i), 'warn')])] }); };
const ROWS = 4;
/** The rows of the field, with the one the cursor is in always among them. */
export const rowsAround = (text, w, rows = ROWS) => { const all = whole(around(text, Math.max(0, text.indexOf('▏'))).text, w); const at = Math.max(0, all.findIndex((l) => l.includes('▏'))); const from = Math.max(0, Math.min(all.length - rows, at - rows + 2)); return all.slice(from, from + rows); };
/** What was written ahead, above the field: each message with the account, the model and the permission it goes with. One that is held back says why. */
export const waiting = ({ waits = [], held, stay, draft }, w) => (!waits.length ? [] : beside(w, { title: !held && stay ? 'Not sent by itself. It waited before you handed this over' : !held ? waits[0].why ? 'Not sent by itself. The first one did not work' : 'Waiting, sent when it is done' : waits[0].why ? 'Not sent, because it did not work' : `Not sent, because ${held}`, tone: held || stay || waits[0].why ? 'warn' : 'dim', lines: (i) => {
  const row = (x, n) => { const who = `${x.of ? cutName(x.of) : cut(x.account ?? '', 18)}${x.model ? ` ${dim(`· ${cut(x.model, 18)}`)}` : ''}${((may) => (may ? ` ${dim('·')} ${(x.alone ? (l) => ink(l, 'pink') : dim)(may)}` : ''))(mayWords(x.of?.agent, x.alone))}`; const text = cut(x.text, Math.max(8, i - size(who) - 3)); return ends(held && !n && !draft ? bold(text) : text, who, i); };
  const several = waits.length > 1;
  return [...waits.slice(0, 2).map(row), ...(waits.length > 3 ? [dim(`and ${waits.length - 3} more`)] : []), ...(waits.length > 2 ? [row(waits.at(-1), 1)] : []), ...(waits[0].why ? [ink(cut(waits[0].why, i), 'warn')] : []),
    dim(draft ? 'It stays here while you write' : cut(`${held ? `enter sends ${several ? 'the first' : 'it'}   ` : ''}${several ? '↑ takes back the last' : '↑ takes it back'}`, i))];
} }));
/** The field at the bottom, with who answers next. */
export const field = ({ draft = '', caret = draft.length, running, account, used, full, model, move = [], moved, resets, may = [], canAlone, alone, quiet, handing }, w) => beside(w, { title: '', tone: move.length || may.length || quiet || handing ? 'warn' : running ? 'dim' : 'pink', lines: (i) => [
  ...(move.length ? [cut(`${ink('!', 'warn')} ${bold(`${called(full.account).filter(Boolean).join(' ')} is ${full.used >= 100 ? 'used up' : 'almost used up'}`)}${resets ? dim(`, starts again ${resets}`) : ''}`, i), cut(`${move.map((a, n) => `${ink(String(n + 1), 'warn')} go on with ${named(a)} ${dim(`${Math.round(a.used)}% used`)}`).join('   ')}`, i)] : moved ? [dim(cut('Your next message goes there, with everything said so far', i))] : []),
  ...(may.length ? [cut(`${ink('y', 'warn')} allow ${may.length > 1 ? 'these' : 'this'} and go on   ${canAlone ? `${ink('ctrl b', 'warn')} let it work by itself` : ''}`, i)] : []),
  ...(handing ? [cut(`${ink('!', 'warn')} It is being stopped. Then ${named(handing)} goes on`, i)] : quiet ? [ink(cut(`! ${quietWords(quiet.min, quiet.last)}`, i), 'warn'), cut(`${ink('ctrl x', 'warn')} stop it   ${ink('ctrl g', 'warn')} hand it over ${dim('  Or wait: a long run is quiet too')}`, i)] : []),
  ...(draft ? rowsAround(`${draft.slice(0, caret)}▏${draft.slice(caret)}`, i - 2).map((l, n) => `${n ? ' ' : ink('❯', 'pink')} ${l}`) : [`${ink('❯', 'pink')} ${dim(running ? 'It answers. What you write now waits its turn' : 'Say something')}`]),
  ends(account ? `${named(account)}${alone ? ` ${dim('·')} ${ink(mayWords(account.agent, true), 'pink')}` : ''}${model ? ` ${dim('·')} ${cut(model, Math.max(8, i - 60))}` : ''}` : dim('This account is gone. Ctrl s picks another'), used === null || used === undefined ? '' : `${i < 64 ? '' : `${run(used, 14, heat(used, account.agent))} `}${bold(percent(used))} ${dim('used')}`, i)] });
