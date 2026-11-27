/**
 * Golden test: Ember's Protection sets off Eternal Xiranite.
 *
 * The set: «After the wearer applies Amp, Protection, Susceptibility, or
 * Weakness, other teammates gain DMG Dealt +16 % for 15s». Ember's talent
 * gives herself Protection while casting her battle skill and her combo.
 * Source — `docs/measurements.md`, #78 (Teo, 2026-11-26): the set's buff
 * came up on the teammates from both casts.
 */

import { expect, it } from 'vitest';

import { buildAliases, emptyBuild, FALLBACK_SP, FALLBACK_TIMINGS, parseRot, simulate, trackDamage, type ActiveBuff, type Build, type Bundle } from '../../src/index.js';
import { describeWithBundle, teamOf } from '../support/bundle.js';

function gearOf(bundle: Bundle, names: string[]): Build['gear'] {
  return names.map((name) => ({ key: name, tier: bundle.gear.pieces[name]!.stats[0]!.values.length - 1 }));
}

describeWithBundle('Eternal Xiranite on Ember: her Protection counts as applied (measurements, #78)', (bundle) => {
  const xiranite = gearOf(bundle, ['Eternal Xiranite HVY Gauntlets', 'Swordmancer Fiber Armor', 'Eternal Xiranite Heavy Slab', 'Eternal Xiranite Heavy Slab']);
  const swordmancer = gearOf(bundle, ['Swordmancer TAC Gloves', 'Swordmancer Fiber Armor', 'Swordmancer Micro Filter', 'Swordmancer Micro Filter']);

  /** The set's buff on Chen at each step, sourced by Ember. */
  function onChen(script: string, gear: Build['gear']): boolean[] {
    const rotation = parseRot(script, buildAliases(bundle));
    const team = teamOf(bundle, rotation.team, rotation.steps);
    const sim = simulate(rotation.steps, team, bundle.timings ?? FALLBACK_TIMINGS, { sp: bundle.sp ?? FALLBACK_SP, synergy: bundle.synergy, unlimitedSp: true });
    const damage = trackDamage(
      bundle,
      { frames: sim.frames, length: sim.real, team: [...team.keys()] },
      (key) => (key === 'Ember' ? { ...emptyBuild(key), gear } : emptyBuild(key)),
      null,
    );
    return damage.steps.map((step) =>
      ((step as unknown as { buffs: ActiveBuff[] }).buffs ?? []).some(
        (buff) => buff.source === 'Ember' && buff.receiver === 'Chen Qianyu' && buff.effect.source.name === 'Eternal Xiranite',
      ),
    );
  }

  it('her battle skill puts the team buff up from the next step', () => {
    expect(onChen('team: Ember, Chen Qianyu\nChen Qianyu: BA\nEmber: BS\nChen Qianyu: BA', xiranite)).toEqual([false, false, true]);
  });

  it('her combo does too', () => {
    expect(onChen('team: Ember, Chen Qianyu\nChen Qianyu: BA\nEmber: CS\nChen Qianyu: BA', xiranite)).toEqual([false, false, true]);
  });

  it('another set gives nothing of the kind', () => {
    expect(onChen('team: Ember, Chen Qianyu\nEmber: BS\nChen Qianyu: BA', swordmancer)).toEqual([false, false]);
  });
});
