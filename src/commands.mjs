// What a person can type after a slash, on the first page and in a chat. Anything that is not exactly one of these goes to the agent as it stands,
// for the agents have commands of their own.
import { canChat } from './chats.mjs';

const ALL = [
  { name: 'model', arg: 'maybe', say: 'choose the model, or name it' }, { name: 'account', arg: 'maybe', say: 'another account answers' }, { name: 'use', arg: 'yes', say: 'a preset: account and model by one name' },
  { name: 'folder', arg: 'yes', say: 'where it works', only: 'box' }, { name: 'new', arg: 'no', say: 'a new chat', only: 'chat' }, { name: 'help', arg: 'no', say: 'the keys' },
];
const here = (place) => ALL.filter((c) => !c.only || c.only === place);
/** The command in a text, or null when it is no command of ours. One that needs a name and has none says so with `lacks`. */
export function commandIn(text, place) {
  const [, name, arg = ''] = /^\/([a-z]+)(?:[ \t]+([^\n]*?))?\s*$/.exec(text) ?? [];
  const c = here(place).find((x) => x.name === name);
  if (!c || (arg && c.arg === 'no') || (name !== 'folder' && /\s/.test(arg))) return null;
  return { name, arg, ...(!arg && c.arg === 'yes' ? { lacks: true } : {}) };
}
/** The accounts that can answer there. What the list shows and what the command takes are these. */
export const answering = (accounts, place) => (accounts ?? []).filter((a) => !['out', 'gone'].includes(a.state) && (place !== 'chat' || canChat(a.agent)));
/** What fits the beginning of a command: the commands, then the names they take. Null when nothing does. */
export function suggest(text, place, { accounts = [], presets = [] } = {}) {
  const [, head] = /^\/([a-z]*)$/.exec(text) ?? [];
  const [, name, part] = /^\/(use|account) +(\S*)$/.exec(text) ?? [];
  const list = head !== undefined ? here(place).filter((c) => c.name.startsWith(head)).map((c) => ({ text: `/${c.name}${c.arg === 'no' ? '' : ' '}`, label: `/${c.name}`, say: c.say, whole: c.arg !== 'yes' }))
    : name === 'use' ? presets.filter((p) => p.name.startsWith(part)).map((p) => ({ text: `/use ${p.name}`, label: p.name, say: [p.account, p.model].filter(Boolean).join(' · '), whole: true }))
      : name ? answering(accounts, place).filter((a) => a.name.startsWith(part)).map((a) => ({ text: `/account ${a.name}`, label: a.name, say: a.title ?? '', whole: true })) : [];
  return list.length ? list : null;
}
