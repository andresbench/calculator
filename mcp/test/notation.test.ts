/** The reference must promise exactly what the parser accepts. */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { parseRot } from '../../engine/src/index.js';
import { ACTIONS, HEADERS, MODIFIERS, NOTATION } from '../src/notation.js';

const ROT_SOURCE = readFileSync(fileURLToPath(new URL('../../engine/src/rot.ts', import.meta.url)), 'utf8');

/** The alternation inside a regex literal assigned to `name` in rot.ts. */
function alternation(pattern: RegExp): string[] {
  const match = pattern.exec(ROT_SOURCE);
  if (!match) throw new Error(`pattern not found in rot.ts: ${pattern}`);
  return match[1]!.split('|');
}

/** Parsed without aliases, so no name resolves: that is not what these tests are about. */
const NAME_WARNINGS: ReadonlySet<string> = new Set(['rotUnknownOperator', 'rotUnknownTeamMember']);

describe('notation reference', () => {
  it('lists the action keywords ACTION_RE and WAIT_RE accept, no more, no fewer', () => {
    const accepted = [...alternation(/const ACTION_RE = \/\^\(([A-Z|]+)\)/), ...alternation(/const WAIT_RE = \/\^([A-Z]+)\\s/)];
    expect([...ACTIONS].sort()).toEqual([...accepted].sort());
  });

  it('lists the header lines parseRot accepts', () => {
    const accepted = alternation(/\^\(((?:[a-z]+\|)+[a-z]+)\)\\s\*:/);
    expect([...HEADERS].sort()).toEqual([...accepted].sort());
  });

  it('documents every keyword, header and modifier in the text', () => {
    for (const action of ACTIONS) expect(NOTATION).toContain(`\`${action === 'WAIT' ? 'WAIT 2.5s' : action}\``);
    for (const header of HEADERS) expect(NOTATION).toContain(`${header}:`);
    for (const modifier of MODIFIERS) expect(NOTATION).toContain(`\`${modifier}\``);
  });

  it('every documented action parses as a step', () => {
    for (const action of ACTIONS) {
      const token = action === 'WAIT' ? 'WAIT 2.5s' : action;
      const rotation = parseRot(`Chen Qianyu: ${token}`);
      expect(rotation.warnings.filter((warning) => !NAME_WARNINGS.has(warning.code))).toEqual([]);
      expect(rotation.steps[0]?.kind).toBe(action);
    }
  });

  it('the example in the reference parses without warnings about the notation', () => {
    const example = /```\n([\s\S]*?)```/.exec(NOTATION)![1]!;
    const rotation = parseRot(example);
    expect(rotation.warnings.filter((warning) => !NAME_WARNINGS.has(warning.code))).toEqual([]);
    expect(rotation.steps.length).toBeGreaterThan(5);
  });
});
