/** The `optimize` tool on the real bundle: what it prints, how long it takes, and what it refuses. */

import { expect, it } from 'vitest';

import { optimizeBuild, parseRot, starterBuild, type Build } from '../../engine/src/index.js';
import type { Data } from '../src/data.js';
import { InputError } from '../src/names.js';
import { notModeled, optimizeTool } from '../src/optimize.js';
import { contextFor } from '../src/tools.js';
import { execute } from '../src/runner.js';

import { describeWithData, ENDMIN_CORE, showcasePayload } from './support.js';
import { readShowcaseFor } from '../src/builds.js';

const fmt = (value: number): string => Math.round(value).toLocaleString('en-US');
const EM = 'Endministrator (female)';

describeWithData('optimize', ({ data, names }) => {
  const context = { data, names };

  it('prints the top builds with their changes, sets, assumptions and the link, the engine numbers unchanged', () => {
    const started = performance.now();
    const text = optimizeTool(context, { operator: 'Endministrator', rot: ENDMIN_CORE }, null);
    const seconds = (performance.now() - started) / 1000;
    // One operator on endmin-core: ~1 s on the development machine; the server's limit is 15 s.
    expect(seconds).toBeLessThan(10);

    // The same search in the engine: starter builds for everyone, the budget the tool uses but without its clock.
    const rotation = parseRot(ENDMIN_CORE, data.aliases);
    const result = optimizeBuild(data.bundle, { operator: EM, rotation, base: starterBuild(EM, data.bundle), budget: { evaluations: 600 } });
    expect(result.stoppedAtBudget).toBe(false);
    const best = result.candidates[0]!;
    // A machine slow enough to hit the tool's time cap gets a shorter search or fewer replays: then only the shape is the same.
    const capped = text.includes('TIME BUDGET');
    expect(text).toContain('# Best weapon and gear for Endministrator — rotation "Endmin core"');
    expect(text).toContain("Searched over ALL items in the game data, not the player's inventory");
    expect(text).toContain(`Team damage ${fmt(result.baseline.damage)} (Endministrator ${fmt(result.baseline.operatorDamage)}) · PROBLEMS: 0`);
    if (!capped) expect(text).toContain(`1. +${(best.delta * 100).toFixed(1)} % · team damage ${fmt(best.damage)} (Endministrator ${fmt(best.operatorDamage)},`);
    expect(text).toMatch(/\n {3}Change: weapon .+ → /);
    expect(text).toMatch(/\n {3}Set bonus: /);
    expect(text).toContain('To check it in full: `builds` → {"Endministrator":{');
    expect(text).toContain('## Assumptions');
    expect(text).toContain('taken at potential 0 (a single copy) with a perfect essence: stat components 9/9, the named weapon skill 4/9');
    expect(text).toContain('replayed whole');
    expect(text).toMatch(/https:\/\/andresbench\.moe\/#track\?rot=[A-Za-z0-9_-]+\n/);
    expect(text.match(/^\d\. /gm)?.length).toBe(Math.min(5, result.candidates.length));
  });

  it('says when a weapon or a set has no effect layout, and not when it has one', () => {
    const { bundle } = data;
    const entries = bundle.effects.entries;
    const named = (weapon: (typeof bundle.weapons)[string]) => weapon.components.find((component) => !/ \[[LMS]\]$/.test(component.key));
    const withLayout = Object.values(bundle.weapons).find((weapon) => {
      if (weapon.type !== bundle.operators[EM]!.weaponType) return false;
      const component = named(weapon);
      return component && entries.some((entry) => entry.item === weapon.key && entry.component === component.key);
    })!;
    expect(withLayout).toBeDefined();
    // A set with a layout, worn as a gloves, an armor and a kit: three pieces, the bonus is on.
    const setWithLayout = [...new Set(entries.filter((entry) => entry.source.kind === 'gear-set').map((entry) => entry.item))].find((set) =>
      (['Gloves', 'Armor', 'Kit'] as const).every((type) => Object.values(bundle.gear.pieces).some((piece) => piece.set === set && piece.type === type)),
    )!;
    expect(setWithLayout).toBeDefined();
    const pieces = (['Gloves', 'Armor', 'Kit'] as const).map((type) => Object.values(bundle.gear.pieces).find((piece) => piece.set === setWithLayout && piece.type === type)!);
    const wearing = (base: Build): Build => ({ ...base, gear: [...pieces.map((piece) => ({ key: piece.key, tier: 0 })), null] });
    // A weapon and a set that have a layout are not flagged.
    const modeled = wearing({ ...starterBuild(EM, bundle), weaponKey: withLayout.key });
    expect(notModeled(bundle, modeled)).toEqual({ weapon: null, sets: [] });

    // The same build in a bundle where no weapon and no set has one: both are named, by the weapon's skill and the set.
    const bare: Data = {
      ...data,
      bundle: { ...bundle, effects: { ...bundle.effects, covered: [], entries: entries.filter((entry) => entry.source.kind !== 'weapon' && entry.source.kind !== 'gear-set') } },
    };
    expect(notModeled(bare.bundle, modeled)).toEqual({ weapon: { name: withLayout.name, skill: named(withLayout)!.key }, sets: [setWithLayout] });

    // In the tool: under the starting build and under each candidate (here the starting build is the only one), and one assumption.
    const text = optimizeTool(contextFor(bare), { operator: 'Endministrator', rot: ENDMIN_CORE, keep_weapon: true, keep_gear: ['gloves', 'armor', 'kit1', 'kit2'] }, null);
    const start = notModeled(bare.bundle, starterBuild(EM, bare.bundle));
    expect(start.weapon).not.toBeNull();
    const weaponLine = `Not modeled: ${start.weapon!.name} skill (${start.weapon!.skill}) — its effect is NOT in this number, so this weapon is compared on stats only`;
    const lines = text.split('\n');
    expect(lines.filter((line) => line === weaponLine)).toHaveLength(1);
    expect(lines.filter((line) => line === `   ${weaponLine}`)).toHaveLength(1);
    for (const set of start.sets) {
      const setLine = `Not modeled: ${set} set bonus — its effect is NOT in this number, so this set is compared on its pieces' stats only`;
      expect(lines).toContain(setLine);
      expect(lines).toContain(`   ${setLine}`);
    }
    expect(text).toContain('- a weapon or set marked "Not modeled" has no effect layout yet: it is compared on its stats only');
    // Nothing is marked, and no assumption added, when the build is fully laid out.
    const plain = optimizeTool(
      context,
      { operator: 'Endministrator', rot: ENDMIN_CORE, build: { weapon: withLayout.name, gear: pieces.map((piece) => piece.name) }, keep_weapon: true, keep_gear: ['gloves', 'armor', 'kit1', 'kit2'] },
      null,
    );
    expect(plain).toContain('THE STARTING BUILD ITSELF');
    expect(plain).not.toContain('Not modeled');
  });

  it('labels the proxy without a rotation, and applies exclusions by weapon, set and piece', () => {
    const text = optimizeTool(context, { operator: 'Chen', exclude: ['Grand Vision', 'Swordmancer', 'Redeemer Gloves'], keep_gear: ['armor'] }, null);
    expect(text).toContain('PROXY (no rotation given)');
    expect(text).toContain('NO ROTATION: the objective is a PROXY, not rotation damage');
    const builds = text.split('\n').filter((line) => line.startsWith('   Build: '));
    expect(builds.length).toBeGreaterThan(0);
    for (const line of builds) {
      expect(line).not.toContain('Grand Vision');
      expect(line).not.toContain('Swordmancer');
      expect(line).not.toContain('Redeemer Gloves');
      // The starter's armor stays.
      expect(line).toContain('AIC Fieldwork CQB Armor');
    }
    expect(text).not.toContain('## Open on the track');
  });

  it('starts from the showcase build when given a uid', () => {
    const showcase = readShowcaseFor(data.bundle, '123456789', showcasePayload(['Chen Qianyu']));
    const text = optimizeTool(context, { operator: 'Chen', rot: ENDMIN_CORE }, showcase);
    expect(text).toContain('from the Enka showcase of UID 123456789');
  });

  it('refuses an operator who does not play in the rotation and an unknown exclusion', () => {
    expect(() => optimizeTool(context, { operator: 'Laevatain', rot: ENDMIN_CORE }, null)).toThrow(/does not play in the rotation/);
    expect(() => optimizeTool(context, { operator: 'Chen', exclude: ['Nothing Like This At All'] }, null)).toThrow(InputError);
    const outcome = execute(data, { tool: 'optimize', args: { operator: 'Laevatain', rot: ENDMIN_CORE }, showcase: null });
    expect(outcome).toMatchObject({ ok: false, input: true });
  });
});
