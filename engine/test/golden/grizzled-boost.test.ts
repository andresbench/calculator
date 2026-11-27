/**
 * Golden test: Grizzled Edge's ×1.5 on the track.
 *
 * «If the target already has Physical Susceptibility, is Staggered, or has
 * attached Originium Crystals, increase the aforementioned buff to 1.5
 * times.» Source — `docs/measurements.md`, #12 (2026-09-06): after the seal
 * was broken, the stat screen read Physical DMG Bonus 150.4 % = 74.8 + 57.6
 * + 18.0, where 18.0 is 6 % × 2 stacks × 1.5 for the crystals. The crystals
 * are measured, and so is Physical Susceptibility (#24, 2026-11-26: Lifeng's
 * battle skill, a Crush on 2 stacks with no seal, the screen read 92.8 % =
 * 74.8 + 6 × 2 × 1.5); and Staggered (2026-11-27: a Crush on 4 stacks
 * in stagger, no seal, no susceptibility, the screen read 180.4 % = 74.8 +
 * 57.6 Grand Vision + 6 × 4 × 1.5 + 12 Never Rest).
 *
 * The condition is the target as the Crush met it: the seal the Crush itself
 * shatters still counts. The factor stays with the buff after the crystals
 * are gone.
 *
 * «Met» is the target after the waits and after the hits in flight landed
 * (`Frame.met`), and the stagger is read as the cast's own hits go by it
 * (`Frame.staggeredAtStart`): a meter that ran out before the press does not
 * count, one that broke during the Endministrator's SP wait does, and a
 * Physical Susceptibility that landed during the wait does.
 */

import { expect, it } from 'vitest';

import {
  buildAliases,
  emptyBuild,
  FALLBACK_SP,
  FALLBACK_TIMINGS,
  parseRot,
  simulate,
  targetFor,
  trackDamage,
  type ActiveBuff,
  type Build,
  type Bundle,
  type Frame,
  type Target,
} from '../../src/index.js';
import { describeWithBundle, teamOf } from '../support/bundle.js';

const EM = 'Endministrator (female)';

function gearOf(bundle: Bundle, names: string[]): Build['gear'] {
  return names.map((name) => ({ key: name, tier: bundle.gear.pieces[name]!.stats[0]!.values.length - 1 }));
}

describeWithBundle("Grizzled Edge's ×1.5 by the target the Crush met (measurements, #12)", (bundle) => {
  const endmin: Build = {
    ...emptyBuild(EM),
    potential: 4,
    skills: { basic: 12, battle: 12, combo: 12, ultimate: 12 },
    weaponKey: 'Grand Vision',
    weaponColumns: { 'Agility [L]': 9, 'ATK [L]': 9, 'Infliction: Long Time Wish': 4 },
    gear: gearOf(bundle, ['Grizzled Edge Gauntlets T1', 'Swordmancer Heavy Armor T1', 'Grizzled Edge Push Knife T1', 'Grizzled Edge Push Knife T1']),
  };

  interface Options {
    target?: Target;
    /** Default: unlimited. Pass `false` to make the Endministrator wait for SP. */
    unlimitedSp?: boolean;
  }

  /** The rotation played, and the set's Physical bonus standing on its last step: its stacks and factor. */
  function played(script: string, options: Options = {}): { frames: Frame[]; buff: ActiveBuff | undefined } {
    const rotation = parseRot(script, buildAliases(bundle));
    const team = teamOf(bundle, rotation.team, rotation.steps);
    const sim = simulate(rotation.steps, team, bundle.timings ?? FALLBACK_TIMINGS, {
      sp: bundle.sp ?? FALLBACK_SP,
      synergy: bundle.synergy,
      unlimitedSp: options.unlimitedSp ?? true,
      ...(options.target ? { target: options.target } : {}),
    });
    const damage = trackDamage(
      bundle,
      { frames: sim.frames, length: sim.real, team: [...team.keys()], ...(options.target ? { target: options.target } : {}) },
      (key) => (key === EM ? endmin : emptyBuild(key)),
      null,
    );
    const last = damage.steps.at(-1)! as unknown as { buffs: ActiveBuff[] };
    return {
      frames: sim.frames,
      buff: last.buffs.find((buff) => buff.effect.source.name === 'Grizzled Edge' && buff.apply.stat === 'dmg_bonus'),
    };
  }

  const grizzledAfter = (script: string): ActiveBuff | undefined => played(script).buff;

  it('the Crush that shatters the seal: ×1.5, kept after the crystals are gone', () => {
    const buff = grizzledAfter('team: Chen Qianyu, Endministrator\nChen Qianyu: BS > CS\nEndministrator: CS > BS > BA');
    expect(buff?.stacks).toBe(2);
    expect(buff?.scale).toBeCloseTo(1.5, 10);
    // The measured number (#12): Physical DMG Bonus carried 18.0 % for the set,
    // value per stack × 2 stacks × 1.5 for the crystals.
    expect(buff!.apply.value! * buff!.stacks * buff!.scale).toBeCloseTo(0.18, 10);
  });

  it('the seal ran out before the Crush, nothing else on the target: ×1', () => {
    const buff = grizzledAfter('team: Chen Qianyu, Endministrator\nChen Qianyu: BS > CS\nEndministrator: CS > WAIT 6s > BS > BA');
    expect(buff?.stacks).toBe(2);
    expect(buff?.scale).toBeCloseTo(1, 10);
  });

  // Lifeng's last hit puts Susceptibility only on a target with no
  // Vulnerable stacks, so his battle skill lands first; no seal here.
  it("Lifeng's Physical Susceptibility on the target, no seal: ×1.5 (measurements, #24: 92.8 % on the screen)", () => {
    const buff = grizzledAfter('team: Lifeng, Chen Qianyu, Endministrator\nLifeng: BS > WAIT 2s\nChen Qianyu: BS > CS\nEndministrator: BS > BA');
    expect(buff?.stacks).toBeGreaterThan(0);
    expect(buff?.scale).toBeCloseTo(1.5, 10);
  });

  // The stagger case. Chen builds the meter up; the dummy's meter is small and
  // SP is limited, so the Endministrator's battle skill waits for SP and the
  // meter's state at his press depends on when it broke.
  const STAGGER = 'team: Chen Qianyu, Endministrator\nChen Qianyu: BS > CS > BA > BS > BA\nChen Qianyu: BS';
  const common = () => targetFor(bundle, null, 'Common');
  const endminBattle = (frames: Frame[]) => frames.find((frame) => frame.step.actor === EM && frame.step.kind === 'BS')!;

  it('Staggered: the meter ran out before the press: ×1', () => {
    const { frames, buff } = played(`${STAGGER}\nChen Qianyu: BS\nEndministrator: BS > BA`, { target: common(), unlimitedSp: false });
    const cast = endminBattle(frames);
    // The case is only worth something if the meter did break, and recovered before his press.
    const broken = frames.filter((frame) => frame.target.staggered);
    expect(broken.length).toBeGreaterThan(0);
    expect(Math.max(...broken.map((frame) => frame.target.staggeredUntil))).toBeLessThan(cast.world);
    expect(cast.staggeredAtStart).toBe(false);
    expect(buff?.stacks).toBeGreaterThan(0);
    expect(buff?.scale).toBeCloseTo(1, 10);
  });

  it('Staggered: the meter broke during his SP wait: ×1.5', () => {
    const { frames, buff } = played(`${STAGGER}\nEndministrator: BS > BA`, { target: common(), unlimitedSp: false });
    const cast = endminBattle(frames);
    const before = frames[frames.indexOf(cast) - 1]!;
    // The step before ended with the meter still filling; it broke while he waited for SP.
    expect(before.target.staggered).toBe(false);
    expect(cast.staggeredAtStart).toBe(true);
    expect(cast.world).toBeGreaterThan(before.world + before.duration);
    expect(buff?.stacks).toBeGreaterThan(0);
    expect(buff?.scale).toBeCloseTo(1.5, 10);
  });

  it("Physical Susceptibility that landed during the wait: ×1.5, though the step before did not have it", () => {
    // Lifeng's Susceptibility comes 2 s after his cast, with Knock Down; Akekuri and Xaihi
    // spend the SP and end before the hit, the Endministrator's battle skill waits for SP.
    // Not a first Crush of the Endministrator to spend it: on the clean target it lays a
    // stack (#81), and Lifeng's Susceptibility lands only with none.
    const { frames, buff } = played('team: Lifeng, Akekuri, Xaihi, Endministrator\nLifeng: BS\nAkekuri: BS\nXaihi: BS\nEndministrator: BS > BA', {
      unlimitedSp: false,
    });
    const cast = frames.find((frame) => frame.step.actor === EM && frame.step.kind === 'BS')!;
    const before = frames[frames.indexOf(cast) - 1]!;
    const has = (debuffs: Frame['target']['debuffs']) => debuffs.some((debuff) => debuff.term === 'Physical Susceptibility');
    expect(has(before.target.debuffs)).toBe(false);
    expect(has(cast.met!.debuffs)).toBe(true);
    // Neither of the other two reasons is there: no meter, no crystals.
    expect(cast.staggeredAtStart).toBe(false);
    expect(cast.met!.debuffs.map((debuff) => debuff.term)).toEqual(['Physical Susceptibility']);
    expect(buff?.stacks).toBeGreaterThan(0);
    expect(buff?.scale).toBeCloseTo(1.5, 10);
  });
});
