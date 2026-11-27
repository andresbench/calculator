/**
 * Golden test: Crush on a target with no Vulnerability.
 *
 * Source — `docs/measurements.md`, #81 (2026-11-27, two videos on a fresh
 * Rhodagn). The Endministrator's battle skill on a clean target lays one
 * Vulnerability stack instead of a Crush, and the next battle skill crushes
 * that stack, as Lift does (#47, #60). Argent Flow's ultimate, whose last hit
 * is a Crush, on a bare target lays 1 Vulnerability and its 1 Electric
 * Infliction; on stacks it eats them all and leaves the Electric.
 *
 * Counters, read off the screen: no tolerance.
 *
 * Breach follows the same rule of the wiki's `Physical Status`, unmeasured:
 * the engine applies the rule, and the tests below pin that — not a
 * measurement. A Crush or Breach that lays a stack instead of itself is not
 * an applied Crush or Breach: it opens no trigger that waits for one
 * (Lifeng's Final Strike combo, Pogranichnik's combo), and the step does not
 * list it as applied.
 */

import { expect, it } from 'vitest';

import { buildAliases, FALLBACK_SP, FALLBACK_TIMINGS, parseRot, simulate, statusHits, type Bundle, type Frame } from '../../src/index.js';
import { describeWithBundle, teamOf } from '../support/bundle.js';

describeWithBundle('Crush on a clean target: one Vulnerability stack (measurements, #81)', (bundle: Bundle) => {
  function play(script: string): Frame[] {
    const rotation = parseRot(script, buildAliases(bundle));
    const team = teamOf(bundle, rotation.team, rotation.steps);
    return simulate(rotation.steps, team, bundle.timings ?? FALLBACK_TIMINGS, {
      sp: bundle.sp ?? FALLBACK_SP,
      synergy: bundle.synergy,
      unlimitedSp: true,
      ultimatesCharged: true,
    }).frames;
  }

  it("the Endministrator's battle skill on a fresh target lays one stack; the next one crushes it", () => {
    const frames = play('team: Endministrator\nEndministrator: BS\nEndministrator: BS');
    const [first, second] = frames.filter((frame) => frame.step.kind === 'BS');
    const firstCrush = first!.status.find((event) => event.term === 'Crush');
    expect(firstCrush).toMatchObject({ consumed: 0, appliedVulnerableInstead: true });
    expect(first!.target.vulnerable).toBe(1);
    // No Crush damage instance on the clean target: the stack is all it does.
    const hits = statusHits(frames, Infinity);
    expect(hits[frames.indexOf(first!)]!.filter((hit) => hit.name === 'Crush')).toEqual([]);
    // The second is a Crush: SL 1, the stack eaten.
    const secondCrush = second!.status.find((event) => event.term === 'Crush');
    expect(secondCrush).toMatchObject({ consumed: 1 });
    expect(secondCrush!.appliedVulnerableInstead).toBeUndefined();
    expect(second!.target.vulnerable).toBe(0);
    expect(hits[frames.indexOf(second!)]!.filter((hit) => hit.name === 'Crush')).toHaveLength(1);
  });

  // By the stack rule of #81, NOT observed: no video shows Argent Flow's combo
  // after a clean-target Crush. «When an enemy becomes Vulnerable» follows
  // from the Crush laying a Vulnerable stack, and that is all this pins.
  it("by the rule of #81 (not measured): Argent Flow's combo lights on a clean-target Crush, as the enemy became Vulnerable", () => {
    const frames = play('team: Endministrator, Argent Flow\nEndministrator: BS\nArgent Flow: CS');
    const combo = frames.find((frame) => frame.step.actor === 'Argent Flow' && frame.step.kind === 'CS')!;
    expect(combo.problems).toEqual([]);
    expect(combo.verdicts.get(`${combo.step.index}:trigger`)).toMatchObject({ code: 'triggerOpenedBy' });
  });

  it("Argent Flow's ultimate on a bare target: 1 Vulnerability and 1 Electric Infliction", () => {
    const frames = play('team: Argent Flow\nArgent Flow: ULT\nArgent Flow: WAIT 6s');
    const last = frames.at(-1)!;
    expect(last.target.vulnerable).toBe(1);
    expect(last.target.inflictions.Electric).toBe(1);
    const crush = frames.flatMap((frame) => frame.status).find((event) => event.term === 'Crush');
    expect(crush).toMatchObject({ consumed: 0, appliedVulnerableInstead: true, by: 'Argent Flow' });
  });

  it('on stacks it eats them all and leaves its Electric', () => {
    // Chen's battle skill and combo: two stacks before the ultimate's Crush.
    const frames = play('team: Argent Flow, Chen Qianyu\nChen Qianyu: BS > CS\nArgent Flow: ULT\nArgent Flow: WAIT 6s');
    const crush = frames.flatMap((frame) => frame.status).find((event) => event.term === 'Crush' && event.by === 'Argent Flow');
    expect(crush).toMatchObject({ consumed: 2 });
    const last = frames.at(-1)!;
    expect(last.target.vulnerable).toBe(0);
    expect(last.target.inflictions.Electric).toBe(1);
  });

  it("Crush on a clean target is not applied: the step does not claim it, and Pogranichnik's combo finds no Crush to react to", () => {
    const frames = play('team: Endministrator, Pogranichnik\nEndministrator: BS\nPogranichnik: CS');
    // The Crush lands on the next step, after the press: wherever it lands, nothing lists it as applied.
    expect(frames.flatMap((frame) => frame.applied).filter((item) => item.term === 'Crush')).toEqual([]);
    const labels = frames.flatMap((frame) => [...frame.verdicts.values()]).filter((verdict) => verdict.code === 'applies');
    expect(labels.filter((verdict) => verdict.terms.includes('Crush'))).toEqual([]);
    // «When Crush or Breach consumes the stacks»: nothing was consumed.
    const combo = frames.find((frame) => frame.step.actor === 'Pogranichnik' && frame.step.kind === 'CS')!;
    expect(combo.problems).toContainEqual({ code: 'triggerMissing', terms: [{ term: 'Crush' }, { term: 'Breach' }], consumed: true });
    expect(combo.verdicts.get(`${combo.step.index}:trigger`)).toMatchObject({ code: 'triggerNotOpen' });
  });

  it("Breach on a clean target does not open Lifeng's combo (rule of #81, not measured)", () => {
    const frames = play(
      'team: Pogranichnik, Lifeng, Chen Qianyu\nPogranichnik: BS\nChen Qianyu: BA > BA > BA > BA > FS\nLifeng: CS',
    );
    const breach = frames.flatMap((frame) => frame.status).find((event) => event.term === 'Breach');
    expect(breach).toMatchObject({ consumed: 0, appliedVulnerableInstead: true });
    // Neither the step's label nor the frame's applications claim a Breach.
    expect(frames.flatMap((frame) => frame.applied).filter((item) => item.term === 'Breach')).toEqual([]);
    const combo = frames.find((frame) => frame.step.actor === 'Lifeng' && frame.step.kind === 'CS')!;
    expect(combo.problems).toEqual([
      { code: 'triggerMissing', terms: [{ term: 'Physical Susceptibility' }, { term: 'Breach' }], consumed: false },
    ]);
    expect(combo.verdicts.get(`${combo.step.index}:trigger`)).toMatchObject({ code: 'triggerNotOpen' });
  });

  it("Breach that ate a stack does open Lifeng's combo (the control of the test above)", () => {
    // Chen's battle skill lays the stack (a Lift on a clean target), Pogranichnik's Breach eats it.
    const frames = play(
      'team: Pogranichnik, Lifeng, Chen Qianyu\nChen Qianyu: BS\nPogranichnik: BS\nChen Qianyu: BA > BA > BA > BA > FS\nLifeng: CS',
    );
    const breach = frames.flatMap((frame) => frame.status).find((event) => event.term === 'Breach');
    expect(breach).toMatchObject({ consumed: 1 });
    expect(breach!.appliedVulnerableInstead).toBeUndefined();
    const combo = frames.find((frame) => frame.step.actor === 'Lifeng' && frame.step.kind === 'CS')!;
    expect(combo.problems).toEqual([]);
    expect(combo.verdicts.get(`${combo.step.index}:trigger`)).toMatchObject({ code: 'triggerOpenedBy' });
  });
});
