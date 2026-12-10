/**
 * A combo whose old trigger is spent waits for the new one in flight.
 *
 * `checkTrigger` keeps a term open once it «was ever provided», so a combo
 * pressed again finds its previous trigger — the one its previous cast used.
 * The combo waits for a battle skill's hit still in flight only while the
 * trigger is NOT open (#63), so it did not wait: Lifeng's battle skill pressed
 * right before Chen Qianyu's combo, its Knock Down 2 s away, and the combo was
 * refused (`comboNoNewTrigger`) although its cooldown was over and the new
 * Vulnerable landed a moment later. With a pause between, the hit landed first
 * and all was fine.
 *
 * Now a trigger open only through what the previous cast used waits for the
 * hit in flight, as a closed one does, and is judged on the new application.
 * A trigger that is open by something new does not wait.
 *
 * Teams play explicit starter builds: tests do not read the roster.
 */

import { expect, it } from 'vitest';

import { playRotation, starterBuild, type Build, type Bundle, type PlayedVariant } from '../src/index.js';
import { describeWithBundle } from './support/bundle.js';

const TEAM = ['Chen Qianyu', 'Lifeng', 'Akekuri', 'Argent Flow'];

function play(bundle: Bundle, lines: string[], head: string[] = []): PlayedVariant {
  const builds: Record<string, Build> = Object.fromEntries(TEAM.map((key) => [key, starterBuild(key, bundle)]));
  return playRotation(bundle, [`team: ${TEAM.join(', ')}`, ...head, ...lines].join('\n'), { builds }).variants[0]!;
}

const row = (part: PlayedVariant, step: number) => part.timeline.find((item) => item.step.index === step)!;

/** Seconds from a press of Lifeng's battle skill to its Knock Down, as the step says. */
const landsLater = (part: PlayedVariant, step: number): number => {
  const verdict = row(part, step).frame!.verdicts.get(`${step}:landsLater`);
  expect(verdict?.code).toBe('landsLater');
  return (verdict as { seconds: number }).seconds;
};

describeWithBundle('a combo whose used trigger is applied again in flight', (bundle) => {
  // Lifeng's battle skill knocks the target down (Vulnerable), Chen's combo is cast on it at
  // step 3. 40 s later the cooldown is long over; Lifeng's battle skill again, and the combo
  // pressed right after it, before the Knock Down lands.
  const lines = [
    'Lifeng: BS', 'Lifeng: WAIT 2s', 'Chen Qianyu: CS', 'Lifeng: WAIT 40s',
    'Lifeng: BS', 'Chen Qianyu: CS',
  ];

  it('waits for the new application and is opened by it', () => {
    const part = play(bundle, lines);
    const combo = row(part, 6);
    expect(combo.problems).toEqual([]);
    expect(combo.frame!.verdicts.get('6:waitsForHit:Lifeng')?.code).toBe('waitsForHit');
    const opened = combo.frame!.verdicts.get('6:trigger');
    expect(opened?.code).toBe('triggerOpenedBy');
    // The battle skill of step 5, not the combo's own previous Lift of step 3.
    expect((opened as { by: Array<{ term: string; step: number }> }).by).toEqual([
      expect.objectContaining({ term: 'Vulnerable', step: 5 }),
    ]);
    // Pressed when the Knock Down lands: nothing slows the world in between.
    expect(combo.at - row(part, 5).at).toBeCloseTo(landsLater(part, 5), 6);
  });

  it('is played when optional, and in strict mode', () => {
    const optional = play(bundle, lines.map((line) => (line === 'Chen Qianyu: CS' ? 'Chen Qianyu: CS~' : line)));
    expect(optional.run.result.skipped).toEqual([]);
    expect(optional.timeline.flatMap((item) => item.problems)).toEqual([]);
    const strict = play(bundle, lines, ['refused: skip']);
    expect(strict.run.result.notPlayed).toEqual([]);
    expect(row(strict, 6).problems).toEqual([]);
  });

  it('does not wait when the trigger is open by something new', () => {
    // The first cast of the fight: the Vulnerable of step 1 is new to it, and the second
    // battle skill's hit, still in flight, is not waited for.
    const first = play(bundle, ['Lifeng: BS', 'Lifeng: WAIT 3s', 'Lifeng: BS', 'Chen Qianyu: CS']);
    expect(first.timeline.flatMap((item) => item.problems)).toEqual([]);
    expect(row(first, 4).frame!.verdicts.has('4:waitsForHit:Lifeng')).toBe(false);
    expect(row(first, 4).at - row(first, 3).at).toBeLessThan(landsLater(first, 3) - 1);
    // A later cast whose new trigger has already landed (step 5): the hit of step 7 in
    // flight is not waited for either.
    const later = play(bundle, [
      'Lifeng: BS', 'Lifeng: WAIT 2s', 'Chen Qianyu: CS', 'Lifeng: WAIT 40s',
      'Lifeng: BS', 'Lifeng: WAIT 3s', 'Lifeng: BS', 'Chen Qianyu: CS',
    ]);
    expect(row(later, 8).problems).toEqual([]);
    expect(row(later, 8).frame!.verdicts.has('8:waitsForHit:Lifeng')).toBe(false);
    expect((row(later, 8).frame!.verdicts.get('8:trigger') as { by: Array<{ step: number }> }).by[0]!.step).toBe(5);
  });
});
