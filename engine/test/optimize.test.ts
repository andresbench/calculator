/**
 * The gear optimizer (`optimize.ts`): deterministic, never below the build it
 * starts from, within its filters and budget, and — on a space small enough
 * to walk by hand — the true best, with numbers the track reproduces.
 *
 * Builds are explicit starter builds: tests do not read the roster.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { expect, it } from 'vitest';

import {
  buildAliases,
  optimizeBuild,
  parseRot,
  playRotation,
  proxyDamage,
  starterBuild,
  trackDamage,
  perfectEssenceColumns,
  type Build,
  type Bundle,
  type OptimizeOptions,
} from '../src/index.js';
import { describeWithBundle } from './support/bundle.js';

const ROT = readFileSync(fileURLToPath(new URL('../../rotations/endmin-core.rot', import.meta.url)), 'utf8');
const EM = 'Endministrator (female)';

describeWithBundle('optimizeBuild', (bundle) => {
  const rotation = parseRot(ROT, buildAliases(bundle));
  /** Everyone on starter builds, given explicitly. */
  const builds: Record<string, Build> = Object.fromEntries(rotation.team.filter((key) => bundle.operators[key]).map((key) => [key, starterBuild(key, bundle)]));
  const options = (extra: Partial<OptimizeOptions> = {}): OptimizeOptions => ({ operator: EM, rotation, builds, budget: { evaluations: 150 }, ...extra });

  it('gives the same answer twice', () => {
    const first = optimizeBuild(bundle, options());
    const second = optimizeBuild(bundle, options());
    expect(second).toEqual(first);
    expect(first.mode).toBe('rotation');
    expect(first.candidates.length).toBeGreaterThan(0);
  });

  it('never suggests less than the build it starts from, and the baseline is the plain replay', () => {
    const result = optimizeBuild(bundle, options());
    const played = playRotation(bundle, rotation, { builds });
    expect(result.baseline.damage).toBeCloseTo(played.variants.reduce((sum, variant) => sum + variant.damage.total, 0), 6);
    expect(result.baseline.isBaseline).toBe(true);
    for (const candidate of result.candidates) expect(candidate.damage).toBeGreaterThanOrEqual(result.baseline.damage);
    // Ranked by the replayed number, best first.
    const damages = result.candidates.map((candidate) => candidate.damage);
    expect([...damages].sort((a, b) => b - a)).toEqual(damages);
  });

  it('keeps to its filters and kept slots', () => {
    const base = builds[EM]!;
    const banned = 'Grizzled Edge';
    const result = optimizeBuild(bundle, options({ filters: { maxWeaponRarity: 5, maxGearRarity: 5, keepGear: [0, 2], exclude: [banned] } }));
    for (const candidate of result.candidates.filter((item) => !item.isBaseline)) {
      const weapon = candidate.build.weaponKey;
      if (weapon !== base.weaponKey) expect(bundle.weapons[weapon!]!.rarity).toBeLessThanOrEqual(5);
      expect(candidate.build.gear[0]?.key).toBe(base.gear[0]?.key);
      expect(candidate.build.gear[2]?.key).toBe(base.gear[2]?.key);
      for (const slot of candidate.build.gear) {
        const piece = slot ? bundle.gear.pieces[slot.key]! : null;
        expect(piece?.set).not.toBe(banned);
      }
    }
    const kept = optimizeBuild(bundle, options({ filters: { keepWeapon: true } }));
    for (const candidate of kept.candidates) expect(candidate.build.weaponKey).toBe(base.weaponKey);
  });

  it('finds the best of a space small enough to walk by hand: two weapons, one set', () => {
    const set = 'Grizzled Edge';
    const weapons = ['Grand Vision', 'Prominent Edge'];
    for (const weapon of weapons) expect(bundle.weapons[weapon], weapon).toBeDefined();
    const sword = (key: string): boolean => bundle.weapons[key]!.type === bundle.operators[EM]!.weaponType;
    const exclude = [
      ...Object.keys(bundle.weapons).filter((key) => sword(key) && !weapons.includes(key)),
      ...Object.values(bundle.gear.pieces).filter((piece) => piece.set !== set).map((piece) => piece.key),
    ];
    // No gear to start from: the space is exactly two weapons and the set's pieces.
    const base: Build = { ...builds[EM]!, gear: [null, null, null, null] };
    const result = optimizeBuild(bundle, options({ base, filters: { exclude }, budget: { evaluations: 1000 } }));
    expect(result.stoppedAtBudget).toBe(false);

    // Every layout, scored directly on the base's timeline.
    const played = playRotation(bundle, rotation, { builds: { ...builds, [EM]: base } });
    const of = (type: string): string[] =>
      Object.values(bundle.gear.pieces).filter((piece) => piece.set === set && piece.type === type).map((piece) => piece.key).sort();
    const top = (key: string) => ({ key, tier: bundle.gear.pieces[key]!.stats[0]!.values.length - 1 });
    const total = (build: Build): number =>
      played.variants.reduce((sum, variant) => {
        const run = { frames: variant.run.result.frames, length: variant.run.result.real, team: [...variant.team.keys()], target: played.target };
        return sum + trackDamage(bundle, run, (key) => (key === EM ? build : played.buildOf(key)), null).total;
      }, 0);
    let best = -Infinity;
    const kits = of('Kit');
    for (const weapon of weapons) {
      // A weapon the base does not wield: a single copy with a perfect essence, as the optimizer takes it.
      const columns = weapon === base.weaponKey ? base.weaponColumns : perfectEssenceColumns(bundle.weapons[weapon]!, 0);
      for (const gloves of of('Gloves')) {
        for (const armor of of('Armor')) {
          for (const [i, first] of kits.entries()) {
            for (const second of kits.slice(i)) {
              const build: Build = { ...base, weaponKey: weapon, ...(columns ? { weaponColumns: columns } : {}), gear: [top(gloves), top(armor), top(first), top(second)] };
              best = Math.max(best, total(build));
            }
          }
        }
      }
    }
    const winner = result.candidates[0]!;
    expect(winner.fast).toBeCloseTo(best, 6);
    expect(total(winner.build)).toBeCloseTo(winner.fast, 6);
    // The replayed number is what the track gives that build.
    const replay = playRotation(bundle, rotation, { builds: { ...builds, [EM]: winner.build } });
    expect(winner.damage).toBeCloseTo(replay.variants.reduce((sum, variant) => sum + variant.damage.total, 0), 6);
    expect(winner.sets.find((item) => item.name === set)?.active).toBe(true);
  });

  it('stops at the evaluation budget and still returns the best found', () => {
    const result = optimizeBuild(bundle, options({ budget: { evaluations: 5 } }));
    expect(result.stoppedAtBudget).toBe('evaluations');
    expect(result.evaluated).toBeLessThanOrEqual(5);
    expect(result.candidates[0]!.damage).toBeGreaterThanOrEqual(result.baseline.damage);
    // A clock past the limit stops it too.
    let clock = 0;
    const timed = optimizeBuild(bundle, options({ budget: { evaluations: 1000, ms: 10, now: () => (clock += 5) } }));
    expect(timed.stoppedAtBudget).toBe('time');
  });

  it('never suggests an empty slot, however early the budget stops it, and says where it stopped (issue #1)', () => {
    // A rotation short enough that piece values are taken on all its frames: there the
    // single-piece probes once landed among the candidates ("gloves → nothing").
    const short = parseRot(ROT.split('\n').slice(0, ROT.split('\n').findIndex((line) => /^cycle 2/i.test(line))).join('\n'), buildAliases(bundle));
    const stages = new Set<string | null>();
    for (const evaluations of [3, 12, 20, 30, 45, 60, 90, 1000]) {
      const result = optimizeBuild(bundle, options({ rotation: short, budget: { evaluations } }));
      stages.add(result.stoppedIn);
      expect(result.stoppedIn === null, `${evaluations}`).toBe(result.stoppedAtBudget === false);
      for (const candidate of result.candidates) {
        expect(candidate.build.gear.every((slot) => slot !== null), `${evaluations}: ${candidate.build.gear.map((slot) => slot?.key ?? '-').join(', ')}`).toBe(true);
      }
    }
    // The budgets above stop it in each long step (the crossing is short, mostly cached), and the last one lets it finish.
    for (const stage of ['weapons', 'pieces', 'layouts', 'descent', null]) expect(stages.has(stage), String(stage)).toBe(true);
  });

  it('without a rotation scores the labelled proxy', () => {
    const result = optimizeBuild(bundle, { operator: EM, base: builds[EM]!, budget: { evaluations: 300 } });
    expect(result.mode).toBe('proxy');
    expect(result.assumptions).toContainEqual({ kind: 'proxy' });
    for (const candidate of [result.baseline, ...result.candidates]) {
      expect(candidate.damage).toBeCloseTo(proxyDamage(bundle as Bundle, candidate.build, null), 6);
    }
    expect(result.candidates[0]!.damage).toBeGreaterThanOrEqual(result.baseline.damage);
  });
});
