// ctrl k: everything on the screen by a few letters of its name. A chat, a factory, what waits for the person, who is at work, an account, or a new one.
import { beside, cut, dim, ends, ink, pick } from './draw.mjs';
import { linesOf } from './lines.mjs';
import { mark, named, called } from './talk.mjs';

const chat = (c) => ({ kind: 'chat', sign: mark(c.turns?.at(-1)?.agent), title: c.title, to: { view: 'chat', chat: c.id, at: 0, up: 0, draft: '', caret: 0, next: undefined, model: undefined, models: undefined } });
const NEW = [['New chat', { form: { kind: 'chat' } }], ['New factory', { form: { kind: 'factory' } }], ['New account', { form: { kind: 'account' } }]];
/** All there is to go to, in the order it matters: what waits for the person first. */
export function finds({ chats = [], factories = [], status = {}, accounts = [], find }) {
  const work = factories.flatMap((f, i) => { const s = status[f.folder]; return !s || s.error ? [] : linesOf(s, 'Work').map((x) => ({ x, f, at: i + 1, need: s.needs.some((n) => n === x.of) })); });
  const line = ({ x, f, at, need }) => ({ kind: need ? 'for you' : f.name, tone: need ? 'warn' : undefined, sign: ink(need ? '!' : '·', need ? 'warn' : 'pink'), title: x.title, name: f.name, also: f.folder, to: { view: undefined, at, tab: 'Work', on: x.id } });
  const all = [...work.filter((w) => w.need).map(line), ...factories.map((f, i) => ({ kind: 'factory', folder: f.folder, sign: ink('■', 'pink'), title: f.name, to: { view: undefined, at: i + 1, tab: 'Overview' } })), ...chats.map(chat),
    ...accounts.map((a) => ({ kind: 'account', sign: mark(a.agent), title: called(a).filter(Boolean).join(' ') || named(a), to: { view: 'accounts', at: 0, on: `account:${a.name}` } })), ...work.filter((w) => !w.need).map(line), ...NEW.map(([title, act]) => ({ kind: 'start', sign: ink('+', 'pink'), title, act }))];
  for (const x of all) x.id = `${x.kind} ${x.also ?? ''} ${x.to?.chat ?? x.to?.on ?? x.folder ?? x.title}`;
  const words = (find?.words ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  return all.filter((x) => { const t = `${x.title} ${x.kind} ${x.name ?? ''}`.toLowerCase(); return words.every((w) => t.includes(w)); });
}
/** Where the chosen one stands now, however the list changed. */
export const spot = (find, list) => { const i = list.findIndex((x) => x.id === find.on); return i >= 0 ? i : Math.max(0, Math.min(find.at, list.length - 1)); };
/** The list under the words, as far as it fits. */
export function finder(state, width, high) {
  const list = finds(state);
  const { words } = state.find;
  const at = spot(state.find, list);
  const most = Math.max(1, high - 5);
  const from = Math.max(0, Math.min(list.length - most, at - most + 2));
  return beside(width, { title: 'Go to', tone: 'pink', lines: (w) => [`${ink('❯', 'pink')} ${words ? `${cut(words, w - 4)}▏` : dim('A few letters of any chat, factory, task or account')}`, '',
    ...(list.length ? list.slice(from, from + most).map((x, i) => pick(from + i === at, ends(`${x.sign} ${cut(x.title, w - 24)}`, x.tone ? ink(x.kind, x.tone) : dim(cut(x.kind, 18)), w))) : [dim('Nothing has that name')])] });
}
