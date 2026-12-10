/**
 * Combo priority: two combos opened by the same event are cast in priority
 * order, and written the other way round they are a problem. A combo opened
 * by what the combo before it did is a chain, not simultaneity (issue #7).
 *
 * The event is matched by its moment in world time and by the cast that
 * brought it, not by step numbers: a hit in flight lands inside the next
 * press and shares its number. «Opened by» names the step that cast it.
 *
 * Teams play explicit starter builds: tests do not read the roster.
 */

import { expect, it } from 'vitest';

import { formatMessage, playRotation, starterBuild, type Build, type Bundle, type Message, type PlayedVariant } from '../src/index.js';
import { describeWithBundle } from './support/bundle.js';

function play(bundle: Bundle, team: string[], lines: string[]): PlayedVariant {
  const builds: Record<string, Build> = Object.fromEntries(team.map((key) => [key, starterBuild(key, bundle)]));
  return playRotation(bundle, [`team: ${team.join(', ')}`, ...lines].join('\n'), { builds }).variants[0]!;
}

const verdict = (part: PlayedVariant, key: string): Message | undefined =>
  part.run.result.frames.find((frame) => frame.verdicts.has(key))?.verdicts.get(key);

describeWithBundle('combo priority', (bundle) => {
  const EM = 'Endministrator (female)';

  it("a combo opened by the previous combo's hit is a chain: no priority problem, and the swap advice never comes", () => {
    // Endministrator's combo opens when another operator's combo deals damage; Chen's
    // combo opens on Vulnerable from Lifeng's Knock Down, still in flight at her press.
    const part = play(bundle, [EM, 'Lifeng', 'Chen Qianyu', 'Pogranichnik'], ['Lifeng: BS', 'Chen Qianyu: CS', 'Endministrator: CS']);
    expect(part.timeline.flatMap((row) => row.problems.map((problem) => problem.code))).toEqual([]);
    expect(verdict(part, '3:priority')).toBeUndefined();
    expect(formatMessage(verdict(part, '2:trigger')!)).toBe('Vulnerable (step 1)');
    expect(formatMessage(verdict(part, '3:trigger')!)).toBe('Combo Skill (step 2)');
  });

  // One absorption opens Camille's and Si's combos at once (Laevatain's talent): a real simultaneity.
  const team = ['Laevatain', 'Wulfgard', 'Camille', 'Si'];
  const head = ['Wulfgard: BS', 'Wulfgard: FS'];

  it('two combos opened by one event: in priority order they pass', () => {
    const part = play(bundle, team, [...head, 'Camille: CS', 'Si: CS']);
    expect(part.timeline.flatMap((row) => row.problems)).toEqual([]);
    expect(verdict(part, '4:priority')).toEqual({ code: 'priorityInOrder', after: 3 });
  });

  it('two combos opened by one event: the other way round they are a problem', () => {
    const part = play(bundle, team, [...head, 'Si: CS', 'Camille: CS']);
    const problems = part.timeline.find((row) => row.step.index === 4)!.problems;
    expect(problems).toEqual([{ code: 'comboOutOfOrder', operator: 'Camille', other: 'Si', otherStep: 3 }]);
  });
});
