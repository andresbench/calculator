/**
 * The vault's bundle for tests, the way `engine/test/support/bundle.ts` loads
 * it: missing → the suite is skipped, unless `REQUIRE_BUNDLE=1` (CI), where
 * a missing bundle fails. Never a roster: `dataFrom` drops it.
 */

import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, it } from 'vitest';

import type { ShowcaseCharacter, ShowcasePayload } from '../../engine/src/index.js';
import { dataFrom, type Data } from '../src/data.js';
import { contextFor, type Context } from '../src/tools.js';

export const BUNDLE_PATH = fileURLToPath(new URL('../../app/public/data/bundle.json', import.meta.url));
const RU_PATH = fileURLToPath(new URL('../../app/public/data/bundle.ru.json', import.meta.url));

function load(): Data | null {
  if (!existsSync(BUNDLE_PATH)) {
    if (process.env.REQUIRE_BUNDLE === '1') throw new Error(`REQUIRE_BUNDLE=1, but there is no ${BUNDLE_PATH}. Run: python3 tools/ef/export.py`);
    return null;
  }
  return dataFrom({
    bundle: readFileSync(BUNDLE_PATH, 'utf8'),
    ru: existsSync(RU_PATH) ? readFileSync(RU_PATH, 'utf8') : null,
    source: BUNDLE_PATH,
  });
}

export const data: Data | null = load();

export function describeWithData(name: string, body: (context: Context) => void): void {
  if (data) describe(name, () => body(contextFor(data)));
  else describe.skip(name, () => it('needs the bundle: python3 tools/ef/export.py', () => {}));
}

export const ENDMIN_CORE = readFileSync(fileURLToPath(new URL('../../rotations/endmin-core.rot', import.meta.url)), 'utf8');

/** A synthetic Enka payload from the engine's showcase parity cases. */
export function showcasePayload(operators: string[]): ShowcasePayload {
  const fixture = JSON.parse(readFileSync(fileURLToPath(new URL('../../engine/test/fixtures/showcase-parity.json', import.meta.url)), 'utf8')) as {
    cases: Array<{ operator: string | null; char: ShowcaseCharacter }>;
  };
  return {
    uid: '123456789',
    playerInfo: {
      businessCard: { name: 'Tester' },
      charData: fixture.cases.filter((item) => item.operator && operators.includes(item.operator)).map((item) => item.char),
    },
  };
}
