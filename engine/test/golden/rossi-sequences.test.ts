/**
 * Golden test: Rossi's combo lays its stacks by sequence.
 *
 * Source — `docs/measurements.md`, #85 (2026-11-27, video): after the first
 * sequence the Vulnerability count is unchanged; after the second it is +1,
 * or +2 when the second is pressed with perfect timing. And #83 (the
 * player's report, several runs): when Bolt Rush has already eaten the
 * Electric Infliction, Rossi's combo lays no Vulnerability at all. The
 * client agrees: the second sequence lifts only a target carrying
 * `buff_chr_0028_wulfa_combo_hasinflict`, while its damage is outside that
 * check (`frames.py`, `combo_sequences`). Whether the combo is cast at all
 * then is not measured; the engine casts it, without the Lift.
 *
 * The rotation marks a perfectly timed press with `!` (`CS2!`); unmarked,
 * it is not perfect. Counters off the screen: no tolerance.
 */

import { expect, it } from 'vitest';

import { buildAliases, FALLBACK_SP, FALLBACK_TIMINGS, parseRot, perfectEntryFor, simulate, type Bundle, type Frame } from '../../src/index.js';
import { describeWithBundle, teamOf } from '../support/bundle.js';

describeWithBundle("Rossi's combo: Vulnerability by sequence (measurements, #85, #83)", (bundle: Bundle) => {
  function play(script: string): Frame[] {
    const rotation = parseRot(script, buildAliases(bundle));
    const team = teamOf(bundle, rotation.team, rotation.steps);
    return simulate(rotation.steps, team, bundle.timings ?? FALLBACK_TIMINGS, {
      sp: bundle.sp ?? FALLBACK_SP,
      synergy: bundle.synergy,
      unlimitedSp: true,
    }).frames;
  }

  // Chen's Lift: one stack; Argent Flow's combo: Electric. Rossi's trigger is open.
  const SETUP = 'team: Chen Qianyu, Argent Flow, Rossi\nChen Qianyu: BS\nArgent Flow: CS';
  const rossi = (frames: Frame[], sequence: number): Frame =>
    frames.find((frame) => frame.step.actor === 'Rossi' && frame.step.sequence === sequence)!;

  it('the first sequence only hits: +0', () => {
    const frames = play(`${SETUP}\nRossi: CS1 > CS2`);
    const first = rossi(frames, 1);
    expect(first.problems).toEqual([]);
    const before = frames[frames.indexOf(first) - 1]!;
    expect(before.target.vulnerable).toBe(1);
    expect(first.target.vulnerable).toBe(1);
    expect(first.applied.map((item) => item.term)).not.toContain('Lift');
  });

  it('the second sequence, not perfectly timed: Lift, +1', () => {
    const frames = play(`${SETUP}\nRossi: CS1 > CS2`);
    const second = rossi(frames, 2);
    expect(second.target.vulnerable).toBe(2);
    expect(second.applied.map((item) => item.term)).toContain('Lift');
    expect(second.target.inflictions.Electric).toBe(0);
    expect(second.verdicts.get(`${second.step.index}:perfect`)).toMatchObject({ code: 'notPerfect', count: 1 });
  });

  it('the second sequence pressed with perfect timing (`CS2!`): +2', () => {
    const frames = play(`${SETUP}\nRossi: CS1 > CS2!`);
    const second = rossi(frames, 2);
    expect(second.problems).toEqual([]);
    expect(second.target.vulnerable).toBe(3);
    expect(second.verdicts.get(`${second.step.index}:perfect`)).toMatchObject({ code: 'perfectTiming', count: 1, stacks: 3 });
  });

  it('after Bolt Rush ate the Electric: no Arts Infliction to consume, +0 even when perfect', () => {
    // Bolt Rush eats the Electric and adds its own stack: 2 on the target.
    const frames = play(`${SETUP}\nArgent Flow: BS\nRossi: CS1 > CS2!`);
    const bolt = frames.find((frame) => frame.transformed?.into === 'Bolt Rush')!;
    expect(bolt.target.vulnerable).toBe(2);
    expect(bolt.target.inflictions.Electric).toBe(0);
    const second = rossi(frames, 2);
    expect(second.target.vulnerable).toBe(2);
    expect(second.applied.map((item) => item.term)).not.toContain('Lift');
    expect(second.verdicts.get(`${second.step.index}:nothingInflicted`)).toMatchObject({ code: 'nothingInflicted' });
  });

  it('`!` on a press with nothing timed is a problem', () => {
    const frames = play(`${SETUP}\nRossi: CS1! > CS2`);
    expect(rossi(frames, 1).problems).toEqual([{ code: 'perfectUnused' }]);
  });

  it("the `!` box of the track (perfectEntryFor): Rossi's second sequence and the whole cast, no other press", () => {
    const synergy = bundle.synergy!;
    const comboOf = (key: string): string => bundle.operators[key]!.skills.find((skill) => skill.type === 'Combo Skill')!.name;
    expect(perfectEntryFor(synergy, 'Rossi', comboOf('Rossi'), 2)).toMatchObject({ count: 1, sequence: 2 });
    expect(perfectEntryFor(synergy, 'Rossi', comboOf('Rossi'), null)).toMatchObject({ count: 1, sequence: 2 });
    expect(perfectEntryFor(synergy, 'Rossi', comboOf('Rossi'), 1)).toBeNull();
    expect(perfectEntryFor(synergy, 'Chen Qianyu', comboOf('Chen Qianyu'), null)).toBeNull();
    // What the box offers is exactly what the engine does not call unused: the same rule.
    const frames = play(`${SETUP}\nRossi: CS1 > CS2!`);
    expect(rossi(frames, 2).problems).toEqual([]);
  });

  it("the client's second sequence: the Lift under the infliction check, later when the press is perfect", () => {
    const timing = bundle.sp?.basicAttack?.Rossi?.comboSequences;
    expect(timing).toHaveLength(2);
    expect(timing![0]!.hits.some((hit) => hit.status)).toBe(false);
    const missed = timing![1]!.hits.find((hit) => hit.status)!;
    const perfect = timing![1]!.perfect!.find((hit) => hit.status)!;
    expect(missed.ifInflicted).toBe(true);
    expect(perfect.ifInflicted).toBe(true);
    expect(perfect.at).toBeGreaterThan(missed.at);
  });
});
