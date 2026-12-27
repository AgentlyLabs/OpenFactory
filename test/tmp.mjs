// Every folder a test file makes stands in one of its own, which goes when the file ends or is stopped. What a killed run
// left behind goes at the next start.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const NAME = 'of-tests-';
const OURS = '.of-tests'; // stands in each of them, so nothing else ever goes
const OLD_MS = 6 * 3600_000;
const real = os.tmpdir();
const remove = (dir) => { try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); } catch { /* A program a test started may still hold it: the next start removes it. */ } };

for (const name of fs.readdirSync(real).filter((n) => /^of-tests-[A-Za-z0-9]{6}$/.test(n))) {
  const dir = path.join(real, name);
  try { const at = fs.lstatSync(dir); if (at.isDirectory() && fs.existsSync(path.join(dir, OURS)) && Date.now() - at.mtimeMs > OLD_MS) remove(dir); } catch { /* Another test file was faster. */ }
}

const own = fs.mkdtempSync(path.join(real, NAME));
fs.writeFileSync(path.join(own, OURS), '');
for (const key of ['TMPDIR', 'TMP', 'TEMP']) process.env[key] = own;
process.on('exit', () => remove(own));
for (const [signal, code] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) process.on(signal, () => process.exit(code));
