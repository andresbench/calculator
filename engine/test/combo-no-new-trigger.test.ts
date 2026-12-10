/**
 * A combo refused because its trigger was not new (issue #6).
 *
 * `checkTrigger` keeps a trigger open as long as its term «was ever
 * provided», so a combo pressed again with nothing applied since its previous
 * cast still finds its trigger — the fight's first one. The press is refused
 * (`comboTriggerOnCooldown`: that trigger came before the cooldown ended), and
 * the number said how long before the cooldown ended the FIRST trigger came,
 * growing with the rotation.
 *
 * Now a trigger the previous cast has already used is its own reason,
 * `comboNoNewTrigger`, and names the LAST application and the cast that used
 * it. `comboTriggerOnCooldown` stays for a trigger that came after the
 * previous cast but before the cooldown ended, measured from that trigger.
 *
 * Teams play explicit starter builds: tests do not read the roster.
 */

import { expect, it } from 'vitest';

import {
  formatMessage,
  playRotation,
  starterBuild,
  UNPRESSABLE,
  type Build,
  type Bundle,
  type Message,
  type PlayedVariant,
} from '../src/index.js';
import { describeWithBundle } from './support/bundle.js';

function play(bundle: Bundle, team: string[], lines: string[], head: string[] = []): PlayedVariant {
  const builds: Record<string, Build> = Object.fromEntries(team.map((key) => [key, starterBuild(key, bundle)]));
  return playRotation(bundle, [`team: ${team.join(', ')}`, ...head, ...lines].join('\n'), { builds }).variants[0]!;
}

const at = (part: PlayedVariant, step: number): number => part.timeline.find((row) => row.step.index === step)!.at;

/** When the combo's cooldown ends after the cast at `step`. */
const readyAfter = (part: PlayedVariant, step: number, key: string): number =>
  part.timeline.find((row) => row.step.index === step)!.frame!.cooldowns[`${key}:Combo Skill`]!;

const skipReason = (part: PlayedVariant, step: number): Message | undefined =>
  part.run.result.skipped.find((item) => item.step.index === step)?.reason;

describeWithBundle('a combo whose trigger was already used', (bundle) => {
  // Lifeng's battle skill knocks the target down: Vulnerable, the trigger of Argent Flow's
  // combo. Applied at step 1 and step 5; the combo cast on each (3 and 7). Then 40 s of
  // nothing, long enough for the cooldown to end, and the optional press at step 9.
  const VULNERABLE = ['Argent Flow', 'Lifeng', 'Akekuri', 'Chen Qianyu'];
  const vulnerable = [
    'Lifeng: BS', 'Lifeng: WAIT 2s', 'Argent Flow: CS', 'Lifeng: WAIT 40s',
    'Lifeng: BS', 'Lifeng: WAIT 3s', 'Argent Flow: CS', 'Lifeng: WAIT 40s',
    'Argent Flow: CS~',
  ];

  it('is refused for having no new trigger, and names the last one and the cast that used it', () => {
    const part = play(bundle, VULNERABLE, vulnerable);
    const reason = skipReason(part, 9);
    expect(reason).toEqual({
      code: 'comboNoNewTrigger',
      term: 'Vulnerable',
      readyAt: expect.any(Number),
      step: 5,
      at: expect.any(Number),
      usedBy: 7,
    });
    const { readyAt, at: last } = reason as Extract<Message, { code: 'comboNoNewTrigger' }>;
    // The combo is ready again by the time it is pressed: this is not about the cooldown.
    expect(readyAt).toBeCloseTo(readyAfter(part, 7, 'Argent Flow'), 6);
    expect(at(part, 9)).toBeGreaterThan(readyAt);
    // The latest application: Lifeng's second battle skill, not the first of the fight.
    expect(last).toBeGreaterThanOrEqual(at(part, 5));
    expect(last).toBeLessThan(at(part, 7));
    expect(last).toBeGreaterThan(at(part, 3));
    expect(formatMessage(reason!)).toBe(
      `no new Vulnerable since the cooldown ended at ${readyAt.toFixed(1)} s — ` +
        `the last one (step 5, ${last.toFixed(1)} s) was used by the combo at step 7`,
    );
  });

  it('refuses it like any press the game would not allow', () => {
    expect(UNPRESSABLE.has('comboNoNewTrigger')).toBe(true);
    // Skipped when optional: not a problem. Written, it is played with the problem; in strict
    // mode it is not played, and the problem stays.
    const optional = play(bundle, VULNERABLE, vulnerable);
    expect(optional.timeline.flatMap((row) => row.problems)).toEqual([]);
    expect(optional.run.result.skipped.map((item) => item.step.index)).toEqual([9]);
    const plain = play(bundle, VULNERABLE, vulnerable.map((line) => line.replace('~', '')));
    expect(plain.timeline.find((row) => row.step.index === 9)!.problems.map((problem) => problem.code)).toEqual(['comboNoNewTrigger']);
    const strict = play(bundle, VULNERABLE, vulnerable.map((line) => line.replace('~', '')), ['refused: skip']);
    expect(strict.run.result.notPlayed.map((item) => item.reason)).toEqual([
      { code: 'notPlayed', reasons: [expect.objectContaining({ code: 'comboNoNewTrigger', usedBy: 7 })] },
    ]);
  });

  it('names the combo itself when its own cast brought the term (Gilberta\'s reaction)', () => {
    // Gilberta's combo is opened by an Arts Reaction, and its own hit puts one on the target:
    // the last one is hers. Alesh's battle skill (Solidification) opens it at steps 1 and 5.
    const team = ['Gilberta', 'Alesh', 'Akekuri', 'Lifeng'];
    const part = play(bundle, team, [
      'Alesh: BS', 'Alesh: WAIT 2s', 'Gilberta: CS', 'Alesh: WAIT 40s',
      'Alesh: BS', 'Alesh: WAIT 3s', 'Gilberta: CS', 'Alesh: WAIT 40s',
      'Gilberta: CS~',
    ]);
    const reason = skipReason(part, 9);
    expect(reason).toEqual(expect.objectContaining({ code: 'comboNoNewTrigger', term: 'Arts Reaction', usedBy: 7, step: 7 }));
    const { readyAt, at: last } = reason as Extract<Message, { code: 'comboNoNewTrigger' }>;
    expect(readyAt).toBeCloseTo(readyAfter(part, 7, 'Gilberta'), 6);
    // Not the fight's first trigger, long before the second cast.
    expect(last).toBeGreaterThanOrEqual(at(part, 7));
    expect(formatMessage(reason!)).toContain("came with the combo's own previous cast");
  });
});

describeWithBundle('a combo whose trigger came while it was on cooldown', (bundle) => {
  const team = ['Gilberta', 'Alesh', 'Akekuri', 'Lifeng'];

  it('still says so, measured from the latest trigger and not from the first', () => {
    // Alesh's battle skill opens Gilberta's combo at step 1 and again at step 5, 6.6 s after
    // the cast of step 3 and well before its cooldown ends. Nothing new comes after that.
    const part = play(bundle, team, [
      'Alesh: BS', 'Alesh: WAIT 2s', 'Gilberta: CS', 'Alesh: WAIT 6s',
      'Alesh: BS', 'Alesh: WAIT 25s', 'Gilberta: CS~',
    ]);
    const readyAt = readyAfter(part, 3, 'Gilberta');
    // The trigger of step 5 came after the cast and before the cooldown ended; the combo is ready now.
    expect(at(part, 5)).toBeGreaterThan(at(part, 3));
    expect(at(part, 5)).toBeLessThan(readyAt);
    expect(at(part, 7)).toBeGreaterThan(readyAt);
    const reason = skipReason(part, 7);
    expect(reason?.code).toBe('comboTriggerOnCooldown');
    const { seconds } = reason as Extract<Message, { code: 'comboTriggerOnCooldown' }>;
    expect(seconds).toBeCloseTo(readyAt - at(part, 5), 1);
    // The first trigger would have given a longer wait.
    expect(seconds).toBeLessThan(readyAt - at(part, 1) - 1);
  });
});
