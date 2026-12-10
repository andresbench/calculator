/**
 * A build as text: what the site copies for an AI assistant, and what the MCP
 * tools read back. `buildToSpec` and `applyBuildSpec` are the one place the two
 * agree, so these tests hold the pair to a round trip: whatever the engine
 * reads from a build is the same after it has been written as a spec and laid
 * over another build.
 */

import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import {
  analyse,
  applyBuildSpec,
  BuildSpecError,
  buildToSpec,
  emptyBuild,
  exactNames,
  forAiBuildText,
  forAiTeamText,
  gearTierCount,
  isWholeSpec,
  readShowcase,
  showcaseBuild,
  SLOT_TYPES,
  starterBuild,
  weaponColumns,
  type Build,
  type Bundle,
  type BuildSpec,
  type ShowcaseCharacter,
} from '../src/index.js';
import { describeWithBundle } from './support/bundle.js';

const CASES = JSON.parse(readFileSync(new URL('./fixtures/showcase-parity.json', import.meta.url), 'utf8')) as {
  cases: Array<{ operator: string | null; char: ShowcaseCharacter }>;
};

/** A spec as it travels: through JSON text, which drops `undefined` and keeps `null`. */
const traveled = (spec: BuildSpec): BuildSpec => JSON.parse(JSON.stringify(spec)) as BuildSpec;

/**
 * Everything of a build the engine reads. The weapon's levels are the effective
 * ones in the bundle the build is played in: the roster's Essence stands behind
 * a build that has none of its own.
 */
function engineFields(build: Build, bundle: Bundle): Record<string, unknown> {
  return {
    operatorKey: build.operatorKey,
    level: build.level,
    elite: build.elite,
    potential: build.potential,
    skills: build.skills,
    weaponKey: build.weaponKey,
    weaponLevel: build.weaponKey ? build.weaponLevel : null,
    // A level that is missing or `null` is the same to the engine: that effect is not applied.
    columns: build.weaponKey ? Object.fromEntries(Object.entries(weaponColumns(build, bundle).columns).filter(([, level]) => level != null)) : null,
    gear: build.gear,
    talentNodes: build.talentNodes ?? null,
  };
}

/** What the damage table says: if it is the same, the engine read the same build. */
function damageOf(build: Build, bundle: Bundle): unknown {
  const analysis = analyse(build, bundle, { enemyKey: null, tier: 5, staggered: false, crit: false, assume: {} })!;
  return { sheet: analysis.sheet, rows: analysis.skills.map((row) => [row.id, row.result.damage]), sets: analysis.sets, unaccounted: analysis.unaccounted };
}

describeWithBundle('a build as a spec', (bundle) => {
  const names = exactNames(bundle);
  const released = Object.values(bundle.operators).filter((operator) => !operator.upcoming);

  /** A build laid over this base must come out as `original`, whatever the base held. */
  function expectRoundTrip(original: Build, played: Bundle): BuildSpec {
    const spec = traveled(buildToSpec(original, played));
    expect(isWholeSpec(spec)).toBe(true);
    // A base that differs everywhere and carries leftovers a spec must clear.
    const base = { ...emptyBuild(original.operatorKey), level: 1, elite: 0, potential: 5, talentNodes: { attribute: 1, passive: [1] }, weaponColumns: { Junk: 3 } };
    const { build } = applyBuildSpec(base, spec, bundle, names);
    expect(engineFields(build, bundle)).toEqual(engineFields(original, played));
    // The roster is gone on the reader's side: the numbers must not need it.
    expect(damageOf(build, bundle)).toEqual(damageOf(original, played));
    return spec;
  }

  it('every starter build comes back the same', () => {
    for (const operator of released) expectRoundTrip(starterBuild(operator.key, bundle), bundle);
  });

  it('a showcase build comes back the same: columns from the Essence, talent nodes, gear in its slots', () => {
    const chars = CASES.cases.filter((item) => item.operator).map((item) => item.char);
    const read = readShowcase({ uid: '100000000', ttl: 60, playerInfo: { charData: chars } }, bundle);
    const played: Bundle = { ...bundle, roster: { operators: read.entries, defaults: {} } };
    const keys = Object.keys(read.entries);
    expect(keys.length).toBeGreaterThan(10);
    let withNodes = 0;
    let withColumns = 0;
    for (const key of keys) {
      const original = showcaseBuild(key, played);
      const spec = expectRoundTrip(original, played);
      if (spec.talent_nodes) withNodes += 1;
      if (Object.values(spec.weapon_columns ?? {}).some((level) => level !== null)) withColumns += 1;
      // What the showcase does not report stays a default on the other side too.
      expect(spec.site_defaults).toContain('elite');
    }
    expect(withNodes).toBeGreaterThan(0);
    expect(withColumns).toBeGreaterThan(0);
  });

  it('a variant with another weapon, mixed gear tiers and a kit alone in the last slot', () => {
    const chen = starterBuild('Chen Qianyu', bundle);
    const weapon = Object.values(bundle.weapons).find((item) => item.type === 'Sword' && item.rarity === 5)!;
    const components = weapon.components.filter((component) => component.valuesByRank[0]?.length).map((component) => component.key);
    const pieces = Object.values(bundle.gear.pieces).filter((piece) => gearTierCount(piece) === 4);
    const gloves = pieces.find((piece) => piece.type === 'Gloves')!;
    const armor = pieces.find((piece) => piece.type === 'Armor')!;
    const kit = pieces.find((piece) => piece.type === 'Kit')!;
    const variant: Build = {
      ...chen,
      level: 80,
      elite: 3,
      potential: 2,
      skills: { basic: 6, battle: 12, combo: 10, ultimate: 11 },
      weaponKey: weapon.key,
      weaponLevel: 60,
      // One component known, one unknown, the rest absent.
      weaponColumns: { [components[0]!]: 5, ...(components[1] ? { [components[1]]: null } : {}) },
      gear: [{ key: gloves.key, tier: 1 }, { key: armor.key, tier: 3 }, null, { key: kit.key, tier: 0 }],
      talentNodes: { attribute: 2, passive: [1, 0] },
      provenance: { level: 'manual', elite: 'manual', potential: 'manual', skills: 'manual', weapon: 'manual', gear: 'manual' },
    };
    const spec = expectRoundTrip(variant, bundle);
    // Tiers count from 1 as the editor shows them; the lone kit names its slot, the rest are placed by type.
    expect(spec.gear).toEqual([
      { name: gloves.name, tier: 2 },
      { name: armor.name, tier: 4 },
      { name: kit.name, tier: 1, slot: 4 },
    ]);
    expect(spec.weapon).toBe(weapon.name);
    expect(spec.weapon_columns).toEqual(Object.fromEntries(components.map((key, at) => [key, at === 0 ? 5 : null])));
    expect(spec.site_defaults).toBeUndefined();
    expect(spec.talent_nodes).toEqual({ attribute: 2, passive: [1, 0] });
  });

  it('no weapon and no gear are said, not left out', () => {
    const bare = emptyBuild('Lifeng');
    const spec = expectRoundTrip(bare, bundle);
    expect(spec.weapon).toBeNull();
    expect(spec.gear).toEqual([]);
    expect(spec.talent_nodes).toBeNull();
    // Over a starter build it still empties the weapon and the gear.
    const over = applyBuildSpec(starterBuild('Lifeng', bundle), spec, bundle, names).build;
    expect(over.weaponKey).toBeNull();
    expect(over.gear).toEqual([null, null, null, null]);
    expect(over.weaponColumns).toBeUndefined();
  });

  it('a whole spec leaves nothing assumed or unlabelled; a spec in words still does', () => {
    const spec = buildToSpec(starterBuild('Chen Qianyu', bundle), bundle);
    const whole = applyBuildSpec(emptyBuild('Chen Qianyu'), spec, bundle, names);
    expect(whole.whole).toBe(true);
    expect(whole.assumed).toEqual([]);
    expect(whole.gaps).toEqual([]);
    // The starter is all defaults on the site, and stays so over here.
    expect(Object.values(whole.build.provenance)).toEqual(Array(6).fill('default'));

    const starter = starterBuild('Chen Qianyu', bundle);
    const words = applyBuildSpec(emptyBuild('Chen Qianyu'), { weapon: starter.weaponKey!, gear: [bundle.gear.pieces[starter.gear[0]!.key]!.name] }, bundle, names);
    expect(words.whole).toBe(false);
    expect(words.assumed).toHaveLength(2);
    expect(words.build.provenance.weapon).toBe('manual');
  });

  it('a whole spec marks only what the site really gave as given', () => {
    const original = { ...starterBuild('Lifeng', bundle), level: 70, potential: 3, provenance: { level: 'manual', elite: 'default', potential: 'manual', skills: 'profile', weapon: 'profile', gear: 'profile' } } as Build;
    const spec = buildToSpec(original, bundle);
    expect(spec.site_defaults).toEqual(['elite']);
    const { build } = applyBuildSpec(emptyBuild('Lifeng'), spec, bundle, names);
    expect(build.provenance).toEqual({ level: 'manual', elite: 'default', potential: 'manual', skills: 'manual', weapon: 'manual', gear: 'manual' });
  });

  it('the spec of an unknown weapon or gear piece is a spec without it, as the engine plays it', () => {
    const odd: Build = { ...starterBuild('Chen Qianyu', bundle), weaponKey: 'No Such Blade', gear: [{ key: 'No Such Glove', tier: 3 }, null, null, null] };
    const spec = buildToSpec(odd, bundle);
    expect(spec.weapon).toBeNull();
    expect(spec.gear).toEqual([]);
  });

  it('refuses what cannot be laid: a tier out of range, a slot of another type, a component the weapon lacks', () => {
    const base = starterBuild('Chen Qianyu', bundle);
    const apply = (spec: BuildSpec): unknown => applyBuildSpec(base, spec, bundle, names);
    const glove = Object.values(bundle.gear.pieces).find((piece) => piece.type === 'Gloves' && gearTierCount(piece) === 4)!;
    const armor = Object.values(bundle.gear.pieces).find((piece) => piece.type === 'Armor')!;
    expect(() => apply({ gear: [{ name: glove.name, tier: 5 }] })).toThrow(/tier of .* from 1 to 4/);
    expect(() => apply({ gear: [{ name: glove.name, tier: 0 }] })).toThrow(BuildSpecError);
    expect(() => apply({ gear: [{ name: glove.name, slot: 2 }] })).toThrow(/slot 2 is for Armor/);
    expect(() => apply({ gear: [{ name: glove.name, slot: 5 }] })).toThrow(/slot must be 1 to 4/);
    expect(() => apply({ gear: [{ name: armor.name, slot: 2 }, { name: armor.name, slot: 2 }] })).toThrow(/given twice/);
    expect(() => apply({ gear: [glove.name, glove.name] })).toThrow(/no free Gloves slot/);
    expect(() => apply({ weapon_columns: { 'No Such Component': 3 } })).toThrow(/no component "No Such Component"/);
    expect(() => apply({ weapon: null, weapon_rank: 5 })).toThrow(/weapon_rank needs a weapon/);
    expect(() => apply({ weapon: null, weapon_potential: 2 })).toThrow(/weapon_potential needs a weapon/);
    expect(() => apply({ weapon: 'Forgeborn Scathe', weapon_potential: 6 })).toThrow(/weapon_potential must be a whole number from 0 to 5/);
    expect(() => apply({ talent_nodes: { attribute: 99, passive: [] } })).toThrow(/talent_nodes.attribute/);
    // An unknown name is the names' to refuse.
    expect(() => apply({ weapon: 'No Such Blade' })).toThrow(/Unknown weapon/);
  });

  it('a weapon given in words is a single copy with a perfect essence: stats 9/9, its named skill 4/9 (issue #4)', () => {
    const base = starterBuild('Chen Qianyu', bundle);
    const lay = (spec: BuildSpec) => applyBuildSpec(base, spec, bundle, names);
    const weapon = 'Forgeborn Scathe';
    const named = 'Twilight: Blazing Wail';
    expect(bundle.weapons[weapon]!.components.map((component) => component.key)).toEqual(['Intellect [L]', 'ATK [L]', named]);
    const single = lay({ weapon });
    expect(single.build.weaponColumns).toEqual({ 'Intellect [L]': 9, 'ATK [L]': 9, [named]: 4 });
    expect(single.assumed.join('\n')).toContain(`a single copy (potential 0) with a perfect essence is assumed — stat components 9/9, the weapon skill ${named} 4/9`);
    // Each duplicate raises the named skill by one, to 9/9 at potential 5.
    expect(lay({ weapon, weapon_potential: 3 }).build.weaponColumns).toEqual({ 'Intellect [L]': 9, 'ATK [L]': 9, [named]: 7 });
    expect(lay({ weapon, weapon_potential: 5 }).build.weaponColumns![named]).toBe(9);
    // weapon_rank still sets every component at once, and weapon_columns wins over both.
    expect(lay({ weapon, weapon_rank: 9, weapon_potential: 0 }).build.weaponColumns).toEqual({ 'Intellect [L]': 9, 'ATK [L]': 9, [named]: 9 });
    expect(lay({ weapon, weapon_potential: 0, weapon_columns: { [named]: 6 } }).build.weaponColumns).toEqual({ 'Intellect [L]': 9, 'ATK [L]': 9, [named]: 6 });
  });

  it('does not touch the base build', () => {
    const base = starterBuild('Chen Qianyu', bundle);
    const before = JSON.stringify(base);
    applyBuildSpec(base, traveled(buildToSpec({ ...base, level: 10, skills: { basic: 1, battle: 2, combo: 3, ultimate: 4 }, talentNodes: { attribute: 1, passive: [] } }, bundle)), bundle, names);
    expect(JSON.stringify(base)).toBe(before);
  });

  it('every weapon and gear name the site writes is one the bundle reads back', () => {
    for (const weapon of Object.values(bundle.weapons)) expect(names.weapon(weapon.name), weapon.name).toBe(weapon.key);
    for (const piece of Object.values(bundle.gear.pieces)) expect(names.gear(piece.name), piece.name).toBe(piece.key);
  });

  it('SLOT_TYPES is the order a spec places by', () => {
    expect(SLOT_TYPES).toEqual(['Gloves', 'Armor', 'Kit', 'Kit']);
  });

  describe('the pasted block', () => {
    const team = ['Chen Qianyu', 'Lifeng', 'Endministrator (female)'].map((key) => starterBuild(key, bundle));

    it('holds the instruction, the rotation, the link and the builds as JSON', () => {
      const rot = 'team: Chen Qianyu, Lifeng\nLifeng: BS\nChen Qianyu: CS\n';
      const text = forAiTeamText({ rot, link: 'https://andresbench.moe/#track?rot=abc', builds: team, bundle });
      const [first] = text.split('\n');
      expect(first).toMatch(/^Andre's Bench rotation and builds: call the andresbench simulate tool with this rot and builds/);
      expect(text).toContain(`\`\`\`\n${rot.trimEnd()}\n\`\`\``);
      expect(text).toContain('Link: https://andresbench.moe/#track?rot=abc');
      const json = /```json\n([\s\S]*?)\n```/.exec(text)![1]!;
      const builds = JSON.parse(json) as Record<string, BuildSpec>;
      expect(Object.keys(builds)).toEqual(team.map((build) => build.operatorKey));
      for (const spec of Object.values(builds)) expect(isWholeSpec(spec)).toBe(true);
    });

    it('one operator: the same JSON, one entry', () => {
      const text = forAiBuildText({ build: team[0]!, bundle });
      const builds = JSON.parse(/```json\n([\s\S]*?)\n```/.exec(text)![1]!) as Record<string, BuildSpec>;
      expect(Object.keys(builds)).toEqual(['Chen Qianyu']);
      expect(text).toContain('`build` to the damage tool');
    });
  });
});
