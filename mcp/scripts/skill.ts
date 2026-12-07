/**
 * Writes the skill's reference files from the vault's bundle:
 *
 *     npm run skill            # skills/andresbench/reference/*.md
 *     npm run skill -- --check # exit 1 when the committed files differ
 *
 * The bundle is `app/public/data/bundle.json` (`python3 tools/ef/export.py`).
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { dataFrom } from '../src/data.js';
import { referenceFiles } from '../src/skill.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const BUNDLE = join(ROOT, 'app/public/data/bundle.json');
const RU = join(ROOT, 'app/public/data/bundle.ru.json');
export const SKILL_DIR = join(ROOT, 'skills/andresbench');

if (!existsSync(BUNDLE)) {
  console.error(`no ${BUNDLE}: run python3 tools/ef/export.py`);
  process.exit(2);
}
const data = dataFrom({
  bundle: readFileSync(BUNDLE, 'utf8'),
  ru: existsSync(RU) ? readFileSync(RU, 'utf8') : null,
  source: BUNDLE,
});
const check = process.argv.includes('--check');
let drift = 0;
for (const [path, text] of Object.entries(referenceFiles(data))) {
  const target = join(SKILL_DIR, path);
  const current = existsSync(target) ? readFileSync(target, 'utf8') : null;
  if (current === text) continue;
  if (check) {
    console.error(`${path}: differs from the bundle`);
    drift += 1;
    continue;
  }
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, text);
  console.log(`wrote ${path} (${Buffer.byteLength(text)} bytes)`);
}
if (drift > 0) {
  console.error('the skill reference is stale: cd mcp && npm run skill');
  process.exit(1);
}
