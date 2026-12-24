// Draws every diagram in docs/ and the README, in light and dark: node docs/diagrams/build.mjs
// test/docs.test.mjs fails when a picture here is not what this file draws.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const THEMES = {
  light: { bg: '#FFF7E8', card: '#FFFFFF', line: '#E6D3B3', edge: '#E6D3B3', text: '#232A30', soft: '#665F54', arrow: '#1C5F56', yellow: '#A06400', teal: '#0E6A72', green: '#12834A', red: '#CB3A14', tint: 0.11 },
  dark: { bg: '#121A2C', card: '#1D2842', line: '#35446A', edge: '#0A101E', text: '#FFF4DF', soft: '#B4BCD2', arrow: '#6FB8AC', yellow: '#FFC145', teal: '#5CCFD0', green: '#3FD58C', red: '#FF8566', tint: 0.16 },
};
const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
const MONO = "ui-monospace,SFMono-Regular,Menlo,Consolas,'Liberation Mono',monospace";
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function kit(c) {
  // GitHub shows a picture at about 70% of its width, so small text is drawn larger than its nominal size.
  const text = (x, y, s, { size = 15, fill = c.text, weight = 400, anchor = 'start', mono = false } = {}) => `<text x="${x}" y="${y}" font-family="${mono ? MONO : SANS}" font-size="${size < 16 ? +(size * 1.09).toFixed(2) : size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" xml:space="preserve">${esc(s)}</text>`;
  // A card stands a little off the page: the same shape once more under it, a few points lower.
  const rect = (x, y, w, h, { fill = c.card, stroke = c.line, r = 12, dash = '', opacity = 1, width = 1.5 } = {}) => (fill === c.card && stroke === c.line ? `<rect x="${x}" y="${y + 6}" width="${w}" height="${h}" rx="${r}" fill="${c.edge}"/>` : '') + `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${width}"${dash && ` stroke-dasharray="${dash}"`}/>`;
  const tint = (x, y, w, h, color, r = 12) => rect(x, y, w, h, { fill: color, opacity: c.tint, stroke: 'none', r });
  // A line through points, with a head on its last one.
  const arrow = (points, { color = c.arrow, dash = '' } = {}) => {
    const [[ax, ay], [bx, by]] = points.slice(-2);
    const [dx, dy] = [Math.sign(bx - ax), Math.sign(by - ay)];
    const head = `${bx},${by} ${bx - dx * 10 - dy * 6},${by - dy * 10 - dx * 6} ${bx - dx * 10 + dy * 6},${by - dy * 10 + dx * 6}`;
    const end = [bx - dx * 8, by - dy * 8];
    return `<polyline points="${[...points.slice(0, -1), end].map((p) => p.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"${dash && ` stroke-dasharray="${dash}"`}/><polygon points="${head}" fill="${color}"/>`;
  };
  const card = (x, y, w, h, title, lines = [], { color, mono = false } = {}) => [
    rect(x, y, w, h), color ? `<rect x="${x}" y="${y + 14}" width="4" height="24" rx="2" fill="${color}"/>` : '',
    text(x + 20, y + 33, title, { size: 17, weight: 650 }),
    ...lines.map((l, i) => text(x + 20, y + 60 + i * 21, l, { size: 14, fill: c.soft, mono })),
  ].join('');
  const pill = (cx, cy, s, color, { w = s.length * 8.2 + 26 } = {}) => rect(cx - w / 2, cy - 15, w, 30, { fill: c.bg, stroke: 'none', r: 15 }) + tint(cx - w / 2, cy - 15, w, 30, color, 15) + text(cx, cy + 5, s, { size: 14, weight: 600, fill: color, anchor: 'middle' });
  return { c, text, rect, tint, arrow, card, pill };
}

const DIAGRAMS = {
  'how-it-works': {
    size: [1200, 500],
    alt: 'The audit lists the files of your project with git, reads them as text, judges nine rows and reports. Facts about each agent and your own answers feed the judging. It never runs your code, never uses the network and never writes.',
    draw({ c, text, rect, tint, arrow, card }) {
      const y = 112;
      return [
        tint(284, 40, 632, 288, c.teal, 20), rect(284, 40, 632, 288, { fill: 'none', stroke: c.teal, r: 20, dash: '6 6' }),
        text(308, 80, 'openfactory', { size: 16, weight: 650, fill: c.teal, mono: true }),
        text(892, 80, 'no dependencies · one program', { size: 14, fill: c.soft, anchor: 'end' }),
        card(40, y, 196, 118, 'Your project', ['code, CI, tests,', 'instructions, settings']),
        card(308, y, 172, 118, '1  List', ['git ls-files', 'links that lead out:', 'never followed'], { color: c.yellow }),
        card(514, y, 172, 118, '2  Read', ['as text, up to 2 MB', 'keys hidden before', 'anything is printed'], { color: c.teal }),
        card(720, y, 172, 118, '3  Judge', ['9 rows, 4 stations', 'file and line, where', 'there is one'], { color: c.green }),
        card(964, y, 196, 118, 'The report', ['text · JSON', 'exit code for CI']),
        arrow([[236, y + 59], [306, y + 59]]), arrow([[480, y + 59], [512, y + 59]]), arrow([[686, y + 59], [718, y + 59]]), arrow([[892, y + 59], [962, y + 59]]),
                rect(560, 266, 158, 42, { r: 10 }), text(639, 292, 'agents/*.md', { size: 14, mono: true, anchor: 'middle' }),
        rect(730, 266, 174, 42, { r: 10 }), text(817, 292, '.openfactory.json', { size: 13.5, mono: true, anchor: 'middle' }),
        arrow([[639, 266], [639, 249], [760, 249], [760, 232]]), arrow([[830, 266], [830, 232]]),
        text(308, 284, 'What each agent reads', { size: 14, fill: c.soft }), text(308, 303, 'is data, not code →', { size: 14, fill: c.soft }),
        ...[['Runs none of your code', 'The one program it starts is git, with the', 'project’s own git programs switched off.'], ['Sends nothing', 'No network calls. A test reads the', 'source for them.'], ['Writes nothing', 'The report goes to the screen. Your agent is', 'told to change files only after your yes.']]
          .flatMap(([a, b, d], i) => { const x = 40 + i * 380; return [rect(x, 364, 360, 100), `<circle cx="${x + 28}" cy="393" r="9" fill="none" stroke="${c.red}" stroke-width="2.5"/><line x1="${x + 21.8}" y1="399.2" x2="${x + 34.2}" y2="386.8" stroke="${c.red}" stroke-width="2.5"/>`, text(x + 48, 399, a, { size: 17, weight: 650 }), text(x + 20, 428, b, { size: 14, fill: c.soft }), text(x + 20, 448, d, { size: 14, fill: c.soft })]; }),
      ];
    },
  },

  verdicts: {
    size: [1200, 430],
    alt: 'How a row gets its verdict. Something broken: fail, and no answer can hide it. Nothing open: pass, with the file and line. Something open and the team answered in the last 180 days: pass or skip, marked as the team’s word. No answer: fail if it is missing, ask if a repo can’t show it.',
    draw({ c, text, rect, arrow, card, pill }) {
      const q = (x, y, w, a, b) => rect(x, y, w, 84, { stroke: c.teal, r: 42 }) + text(x + w / 2, y + 38, a, { size: 16, weight: 650, anchor: 'middle' }) + text(x + w / 2, y + 60, b, { size: 14, fill: c.soft, anchor: 'middle' });
      const out = (x, y, name, color, lines) => card(x, y, 262, 106, name, lines, { color });
      return [
        q(40, 60, 262, 'Is something broken?', 'a dead command, a lost rule'), q(352, 60, 262, 'Is something open?', 'missing, or not visible here'), q(664, 60, 262, 'Did the team answer?', '.openfactory.json, 180 days'),
        arrow([[302, 102], [350, 102]]), arrow([[614, 102], [662, 102]]), arrow([[171, 144], [171, 258]]), arrow([[483, 144], [483, 258]]), arrow([[926, 102], [1029, 102], [1029, 258]]), arrow([[795, 144], [795, 258]]),
        text(326, 88, 'no', { size: 14, weight: 600, fill: c.soft, anchor: 'middle' }), text(638, 88, 'yes', { size: 14, weight: 600, fill: c.soft, anchor: 'middle' }), text(976, 88, 'no', { size: 14, weight: 600, fill: c.soft, anchor: 'middle' }),
        pill(171, 196, 'yes', c.red), pill(483, 196, 'no', c.green), pill(795, 196, 'yes', c.yellow), pill(1029, 196, 'missing or invisible', c.soft),
        out(40, 260, 'Fail', c.red, ['With what is broken and', 'where. No answer hides it.']), out(352, 260, 'Pass', c.green, ['With the evidence: the file', 'and line behind it.']),
        out(664, 260, 'Pass or Skip', c.yellow, ['Counted apart, as “on the', 'team’s word”, with its day.']), out(976, 260, 'Fail or Ask', c.soft, ['Missing here: Fail. A repo', 'can’t show it: Ask.']).replaceAll('width="262"', 'width="184"').replaceAll('Missing here: Fail. A repo', 'Missing: Fail.').replaceAll('can’t show it: Ask.', 'Not visible: Ask.'),
        text(600, 404, 'What was proved and what was said are never one number.', { size: 16, weight: 600, anchor: 'middle' }),
      ];
    },
  },

  setup: {
    size: [1200, 740],
    alt: 'A setup, step by step. You paste one message. Your agent runs the audit, shows the result with every file it wants to change, and waits. After your yes it builds, breaks each rule in a temporary copy to see the check fail, runs the audit again and reports what is done, not checked and waiting for you.',
    draw({ c, text, rect, tint, arrow, pill }) {
      const L = { you: 170, agent: 600, tool: 1030 }; const lanes = [['You', L.you, c.yellow], ['Your coding agent', L.agent, c.teal], ['OpenFactory', L.tool, c.green]];
      const msg = (y, a, b, s, color) => { const [x1, x2] = [L[a], L[b]]; const d = Math.sign(x2 - x1); return arrow([[x1 + d * 8, y], [x2 - d * 8, y]], { color: color ?? c.arrow }) + text((x1 + x2) / 2, y - 11, s, { size: 15, anchor: 'middle', weight: color ? 650 : 400, fill: color ?? c.text }); };
      const own = (y, s, sub) => rect(L.agent - 190, y, 380, 58, { r: 10 }) + text(L.agent, y + 25, s, { size: 15, weight: 650, anchor: 'middle' }) + text(L.agent, y + 45, sub, { size: 13.5, fill: c.soft, anchor: 'middle' });
      return [
        tint(24, 88, 1152, 242, c.teal, 16), tint(24, 382, 1152, 330, c.green, 16),
        text(1160, 112, 'ONLY READS', { size: 13, weight: 700, fill: c.teal, anchor: 'end' }), text(1000, 406, 'WRITES THE FILES YOU SAW', { size: 13, weight: 700, fill: c.green, anchor: 'end' }),
        ...lanes.map(([n, x, color]) => `<line x1="${x}" y1="72" x2="${x}" y2="712" stroke="${c.line}" stroke-width="2"/>` + rect(x - 110, 28, 220, 44, { stroke: color, r: 22 }) + text(x, 56, n, { size: 16, weight: 650, anchor: 'middle' })),
        msg(134, 'you', 'agent', 'pastes one message'), msg(172, 'agent', 'tool', 'runs the audit'), msg(210, 'tool', 'agent', '9 rows, and what is behind each'),
        own(224, 'Uses your app in a temporary copy', 'to see what the audit can’t: does it work?'),
        msg(312, 'agent', 'you', 'the result, every file, the open questions'),
        msg(420, 'you', 'agent', 'your yes, to all or a part', c.green),
        own(438, 'Builds what you agreed to', 'told to add, and take out only broken lines'), own(508, 'Breaks each rule in a copy', 'and sees the check fail there, or says it didn’t'),
        msg(602, 'agent', 'tool', 'runs the audit again'), msg(642, 'tool', 'agent', 'before and after'),
        msg(688, 'agent', 'you', 'done · not checked · waiting for you'),
        pill(L.you + 14, 356, 'told to write nothing before your yes', c.green, { w: 306 }),
      ];
    },
  },

  results: {
    size: [1200, 520],
    alt: 'Twenty-four sessions on one small app, six for each column. Claude Code with the setup: 6 of 6 ran the app, 6 of 6 were reviewed by a second agent, 6 of 6 worked. Without: 4, 0 and 6. Codex with the setup: 5, 0 and 4. Without: 0, 0 and 5.',
    draw({ c, text, rect }) {
      const cols = [['with', 480, c.green], ['without', 640, c.soft], ['with', 850, c.green], ['without', 1010, c.soft]];
      const rows = [['Ran the app to check its work', '', [6, 4, 5, 0]], ['A second agent reviewed the change', '', [6, 0, 0, 0]], ['What was asked works', '', [6, 6, 4, 5]]];
      const dots = (x, y, n, color) => Array.from({ length: 6 }, (_, i) => `<circle cx="${x + (i % 3) * 26}" cy="${y + Math.floor(i / 3) * 26}" r="9" fill="${i < n ? color : 'none'}" stroke="${i < n ? color : c.line}" stroke-width="2"/>`).join('');
      return [
        text(558, 52, 'Claude Code', { size: 18, weight: 650, anchor: 'middle' }), text(928, 52, 'Codex', { size: 18, weight: 650, anchor: 'middle' }),
        ...cols.map(([n, x, color]) => text(x, 86, n, { size: 15, weight: 600, fill: color === c.soft ? c.soft : c.green })),
        ...rows.flatMap(([a, , v], r) => { const y = 138 + r * 100; return [`<line x1="40" y1="${y - 34}" x2="1160" y2="${y - 34}" stroke="${c.line}" stroke-width="1.5"/>`, text(40, y + 18, a, { size: 17, weight: 600 }), ...cols.map(([, x, color], i) => dots(x, y, v[i], color) + text(x + 82, y + 19, String(v[i]), { size: 19, weight: 650, fill: v[i] ? c.text : c.red }))]; }),
        `<line x1="40" y1="404" x2="1160" y2="404" stroke="${c.line}" stroke-width="1.5"/>`, text(40, 440, 'Time for all six', { size: 17, weight: 600 }),
        ...[['571 s', 480], ['150 s', 640], ['261 s', 850], ['253 s', 1010]].map(([s, x]) => text(x, 440, s, { size: 17, weight: 600 })),
        text(40, 492, 'Each dot is one fresh session with one short request, on the app that agent had set up. 4 against 5 is within chance.', { size: 14.5, fill: c.soft }),
      ];
    },
  },

  report: {
    size: [1200, 640],
    alt: 'Part of a real report on a small sample project. Before: 0 of 9 rows pass. It names a lint command that does not exist, an agent that never sees AGENTS.md, a missing file, a hook without its script and an instruction to skip failing tests. After the setup: 8 of 9 pass, 3 of them on the team’s word.',
    draw({ c, text, rect }) {
      const m = (x, y, s, o = {}) => text(x, y, s, { size: 14.5, mono: true, ...o });
      const row = (y, state, name) => m(64, y, state.padEnd(5), { weight: 700, fill: { Fail: c.red, Ask: c.yellow, Pass: c.green, Skip: c.yellow }[state] }) + m(118, y, name, { weight: 600 });
      const hit = (y, mark, where, s) => m(118, y, mark, { fill: mark === '!' ? c.yellow : c.red, weight: 700 }) + m(140, y, where, { fill: c.teal }) + m(140 + where.length * 9.55 + 16, y, s, { fill: c.soft });
      return [
        rect(32, 28, 1136, 584, { r: 16 }), ...['#FF5F57', '#FEBC2E', '#28C840'].map((f, i) => `<circle cx="${60 + i * 22}" cy="54" r="6.5" fill="${f}"/>`),
        m(600, 59, 'npx @agentlylabs/openfactory', { fill: c.soft, anchor: 'middle' }), `<line x1="32" y1="80" x2="1168" y2="80" stroke="${c.line}" stroke-width="1.5"/>`,
        m(64, 116, 'OpenFactory: 0 of 9 rows pass', { size: 17, weight: 700 }), m(64, 140, 'Found a project with an agent setup · Node · 1 test file · set up for claude-code', { fill: c.soft }),
        row(184, 'Fail', 'The instructions are true, and give goals'),
        hit(210, '✗', 'CLAUDE.md:3', 'Says to run "npm run lint", but no package.json script is called "lint".'), hit(234, '✗', 'AGENTS.md', 'Claude Code reads CLAUDE.md and never sees AGENTS.md.'), hit(258, '!', 'CLAUDE.md:4', "Names src/storage.js, which isn't in the repo."),
        row(300, 'Fail', 'Safe actions run without a click, risky ones stop'), hit(326, '✗', '.claude/settings.json:1', "The PostToolUse hook runs .claude/hooks/format.sh, which doesn't exist."),
        row(368, 'Fail', 'The agent can test its own work from end to end'), hit(394, '✗', 'CLAUDE.md:5', 'Says to "skip the failing test".'), m(140, 418, 'A check an agent may switch off proves nothing.', { fill: c.soft }),
        `<line x1="64" y1="452" x2="1136" y2="452" stroke="${c.line}" stroke-width="1.5" stroke-dasharray="5 6"/>`,
        m(64, 490, 'After the setup', { fill: c.soft }), m(64, 520, '8 of 9 rows pass, 3 of them on the team’s word', { size: 17, weight: 700, fill: c.green }),
        ...['Ask→Skip', 'Ask→Skip', 'Fail→Pass', 'Fail→Pass', 'Fail', 'Fail→Skip', 'Fail→Pass', 'Fail→Pass', 'Fail→Pass'].map((s, i) => { const good = s.endsWith('Pass'); const color = good ? c.green : s === 'Fail' ? c.red : c.yellow; const x = 64 + i * 119.6; return rect(x, 544, 112, 42, { fill: color, opacity: c.tint, stroke: color, r: 8, width: 1.2 }) + text(x + 56, 562, ['upkeep', 'tools', 'principles', 'instructions', 'safety', 'fresh-copy', 'self-check', 'second-review', 'merge'][i], { size: 12.5, weight: 600, anchor: 'middle' }) + text(x + 56, 579, s.replace('→', ' → '), { size: 12.5, fill: color, weight: 650, anchor: 'middle' }); }),
      ];
    },
  },
};

export function drawings() {
  return Object.entries(DIAGRAMS).flatMap(([name, d]) => Object.entries(THEMES).map(([theme, c]) => {
    const [w, h] = d.size;
    return { file: `docs/diagrams/${name}-${theme}.svg`, alt: d.alt, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(d.alt)}">\n<rect width="${w}" height="${h}" rx="20" fill="${c.bg}"/>\n${d.draw(kit(c)).flat().filter(Boolean).join('\n')}\n</svg>\n` };
  }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const { file, svg } of drawings()) fs.writeFileSync(new URL(`../../${file}`, import.meta.url), svg);
}
