/**
 * Golden test: how long a combo and an ultimate hold the track, and what an
 * ultimate's cutscene and a perfect dodge do to SP.
 *
 * Source — `docs/measurements.md`:
 *
 * * #35 — Endministrator, 60 fps video. After their combo another operator's
 *   battle skill starts 25 ± 1 client frames in — their combo's slowdown,
 *   0.867 s at ×0.05 (#64); after their ultimate at 46 (the cutscene ends at
 *   44, so 45). During
 *   the cutscene the stage clock and combo cooldowns run, natural SP regen
 *   stands still (run L5: a battle skill pressed after it waited for a full
 *   gauge).
 * * #40 — perfect dodge: net +3.37 ± 0.05 SP (jump minus the regen lost).
 * * #42 — a dodge keeps the basic chain.
 */

import { expect, it } from 'vitest';

import { buildAliases, FALLBACK_SP, FALLBACK_TIMINGS, parseRot, simulate, type Bundle, type SimulateOptions } from '../../src/index.js';
import { describeWithBundle, teamOf } from '../support/bundle.js';

const FPS = 30;
/** One client frame: the video resolves 60 fps, the reading ±1 client frame. */
const FRAME = 1 / FPS;

describeWithBundle('skill windows, cutscene and dodge (measurements, #35, #40)', (data: Bundle) => {
  const aliases = buildAliases(data);
  const run = (text: string, extra: SimulateOptions = {}) => {
    const rotation = parseRot(text, aliases);
    const team = teamOf(data, rotation.team, rotation.steps);
    return simulate(rotation.steps, team, data.timings ?? FALLBACK_TIMINGS, {
      sp: data.sp ?? FALLBACK_SP,
      synergy: data.synergy,
      ...extra,
    });
  };

  it("another operator's battle skill comes 25 ± 1 frames after the Endministrator's combo, whatever the scale", () => {
    for (const scale of [0.5, 1, 2]) {
      const sim = run(
        'team: Chen Qianyu, Pogranichnik, Endministrator\nChen Qianyu: BS\nChen Qianyu: CS\nEndministrator: CS\nPogranichnik: BS',
        { scale },
      );
      const [, , combo, battle] = sim.frames;
      expect(Math.abs(battle!.world - combo!.world - 25 * FRAME)).toBeLessThanOrEqual(FRAME);
    }
  });

  it('their ultimate holds the track until the cutscene ends', () => {
    const sim = run('Endministrator: ULT', { ultimatesCharged: true });
    expect(Math.abs(sim.frames[0]!.duration - 46 * FRAME)).toBeLessThanOrEqual(FRAME);
  });

  it('natural SP regen stands still through the cutscene', () => {
    const regen = data.sp?.passiveRegen ?? 8;
    // The same time on the track, once as the ultimate and once as a plain pause.
    const ultimate = run('Endministrator: BS\nEndministrator: ULT\nEndministrator: WAIT 3s', { ultimatesCharged: true });
    const cutscene = ultimate.frames[1]!.duration;
    const pause = run(`Endministrator: BS\nEndministrator: WAIT ${cutscene}s\nEndministrator: WAIT 3s`, { ultimatesCharged: true });
    const lost = pause.frames[2]!.sp - ultimate.frames[2]!.sp;
    expect(lost).toBeCloseTo(cutscene * regen, 6);
  });

  it("Chen's battle skill holds another operator only as long as the button mashing (#35, 2026-11-05)", () => {
    // Pogranichnik's battle skill started 8 and 13 client frames after hers; the faster is the bound.
    // A press, not a step: his press comes 8 frames after hers, while she is
    // still busy with her own window.
    for (const scale of [0.5, 2]) {
      const sim = run('team: Chen Qianyu, Pogranichnik\nChen Qianyu: BS\nPogranichnik: BS', { scale });
      expect(Math.abs(sim.frames[0]!.holds.input - 8 * FRAME)).toBeLessThanOrEqual(1e-4);
      expect(Math.abs(sim.frames[1]!.world - sim.frames[0]!.world - 8 * FRAME)).toBeLessThanOrEqual(1e-4);
      expect(sim.frames[0]!.duration).toBeGreaterThan(8 * FRAME);
    }
    // Her own next action waits for her window (frame 25 + 1), unmeasured on video.
    const own = run('Chen Qianyu: BS\nChen Qianyu: BA');
    expect(own.frames[0]!.duration).toBeGreaterThan(8 * FRAME);
  });

  it('a perfect dodge nets the measured SP', () => {
    const regen = data.sp?.passiveRegen ?? 8;
    const dodge = data.sp!.perfectDodge!;
    const net = dodge.sp - dodge.regenPause * regen;
    expect(Math.abs(net - 3.37)).toBeLessThanOrEqual(0.05);
  });
});
