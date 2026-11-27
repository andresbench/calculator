/**
 * Golden test: one Bolt Rush per Argent Flow combo.
 *
 * Source — `docs/measurements.md`, #86 (2026-11-27, video): Argent Flow's
 * combo, then his battle skill — Bolt Rush — then his next battle skill
 * within the 20 s is the plain one, with Lift. The window ends on the first
 * Bolt Rush, as Camille's does on her first Hunter Pursuit (#48).
 */

import { expect, it } from 'vitest';

import { buildAliases, FALLBACK_SP, FALLBACK_TIMINGS, parseRot, simulate, type Bundle } from '../../src/index.js';
import { describeWithBundle, teamOf } from '../support/bundle.js';

describeWithBundle('Bolt Rush: one per Argent Flow combo (measurements, #86)', (bundle: Bundle) => {
  it('combo → Bolt Rush → the next battle skill is the plain one', () => {
    const rotation = parseRot(
      'team: Chen Qianyu, Argent Flow\nChen Qianyu: BS\nArgent Flow: CS\nArgent Flow: BS\nArgent Flow: BS',
      buildAliases(bundle),
    );
    const team = teamOf(bundle, rotation.team, rotation.steps);
    const { frames } = simulate(rotation.steps, team, bundle.timings ?? FALLBACK_TIMINGS, {
      sp: bundle.sp ?? FALLBACK_SP,
      synergy: bundle.synergy,
      unlimitedSp: true,
    });
    const [bolt, plain] = frames.filter((frame) => frame.step.actor === 'Argent Flow' && frame.step.kind === 'BS');
    const combo = frames.find((frame) => frame.step.actor === 'Argent Flow' && frame.step.kind === 'CS')!;
    expect(bolt!.transformed?.into).toBe('Bolt Rush');
    // Within the window the combo opened: it is the Bolt Rush that closed it.
    expect(plain!.world - combo.world).toBeLessThan(20);
    expect(plain!.transformed ?? null).toBeNull();
    expect(plain!.applied.map((item) => item.term)).toContain('Lift');
  });
});
