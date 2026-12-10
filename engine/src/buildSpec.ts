/**
 * A build as text: the spec the MCP tools take, and what the site copies for an
 * AI assistant ("Copy for AI").
 *
 * One place for both directions, so the site and the server cannot drift:
 * `buildToSpec` writes a `Build` as a spec, `applyBuildSpec` lays a spec over
 * a base build. A spec written by `buildToSpec` is *whole* (`isWholeSpec`):
 * it names every field the engine reads, so laying it over any base gives
 * back the same build, and nothing is left to a starter stand-in or an
 * assumption.
 *
 * Words, not keys, are what a caller writes: weapon and gear are names, and a
 * gear piece's tier counts from 1 as the build editor shows it (the engine's
 * own index is 0-based). The server resolves names with its fuzzy index
 * (`SpecNames`); the site writes the bundle's own names, which `exactNames`
 * reads back.
 *
 * Pure: no DOM, no network, no phrases for people (the strings here are for a
 * model that reads the pasted block, and stay English).
 */

import { SLOT_TYPES, weaponColumns, type Build } from './build.js';
import type { Bundle, GearPiece, TalentNodes } from './bundle.js';
import { isStatComponent, perfectEssenceColumns } from './showcase.js';

/** Fields a build marks with provenance: the ones `site_defaults` can name. */
export const SPEC_FIELDS = ['level', 'elite', 'potential', 'skills', 'weapon', 'gear'] as const;
export type SpecField = (typeof SPEC_FIELDS)[number];

/** A gear piece in a spec: a name (top tier), or a name with its tier and, when the name alone would not place it, its slot. */
export type GearSpec = string | { name: string; tier?: number | undefined; slot?: number | undefined };

/** One operator's build as the tools accept it. */
export interface BuildSpec {
  potential?: number | undefined;
  level?: number | undefined;
  elite?: number | undefined;
  skills?: number | { basic?: number | undefined; battle?: number | undefined; combo?: number | undefined; ultimate?: number | undefined } | undefined;
  /** A weapon name; `null` — no weapon. */
  weapon?: string | null | undefined;
  /** Skill level of every weapon component at once, the named skill included (1-9). */
  weapon_rank?: number | undefined;
  /**
   * Weapon potential (duplicates), 0-5, with a perfect essence assumed: stat
   * components 9/9, the named skill 4 + potential. Without it, and without
   * `weapon_rank`, a given weapon is taken at 0: a single copy.
   */
  weapon_potential?: number | undefined;
  weapon_level?: number | undefined;
  /** Skill level of each component, by name; `null` — not known, and the effect is not counted. */
  weapon_columns?: Record<string, number | null> | undefined;
  /** Up to four pieces: placed by type (gloves, armor, kit, kit) unless a piece gives its `slot` (1-4). */
  gear?: GearSpec[] | undefined;
  /** Unlocked talent nodes; `null` — every tier the elite allows. */
  talent_nodes?: TalentNodes | null | undefined;
  /** Fields the site filled in from defaults, not from the game or the player: they are not facts. */
  site_defaults?: SpecField[] | undefined;
}

/** A spec the engine cannot lay over a build: the caller's input, to be shown as it is. */
export class BuildSpecError extends Error {}

/** Names to keys. Throws on a name it does not know; the server's version suggests the closest. */
export interface SpecNames {
  weapon(name: string): string;
  gear(name: string): string;
}

/** Names as the bundle spells them: a key, or the English name in any case. */
export function exactNames(bundle: Bundle): SpecNames {
  const find = <T extends { key: string; name: string }>(kind: string, pool: Record<string, T>) => (name: string): string => {
    if (pool[name]) return name;
    const wanted = name.trim().toLowerCase();
    const found = Object.values(pool).filter((item) => item.name.toLowerCase() === wanted || item.key.toLowerCase() === wanted);
    if (found.length !== 1) throw new BuildSpecError(`Unknown ${kind} "${name}".`);
    return found[0]!.key;
  };
  return { weapon: find('weapon', bundle.weapons), gear: find('gear piece', bundle.gear.pieces) };
}

/** How many upgrade tiers a piece has (a piece with no tier rows has one). */
export function gearTierCount(piece: GearPiece): number {
  return Math.max(1, piece.stats[0]?.values.length ?? 1);
}

const SKILL_KEYS = ['basic', 'battle', 'combo', 'ultimate'] as const;

/** The weapon components a level can be set for: those with a value table. */
function leveledComponents(weapon: Bundle['weapons'][string]): string[] {
  return weapon.components.filter((component) => component.valuesByRank[0]?.length).map((component) => component.key);
}

// ------------------------------------------------------------------ Build → spec

/**
 * A build as a whole spec: every field the engine reads, at the value the
 * engine would read it. `bundle` is the one the build is played in, roster
 * included: a build that leaves its weapon's skill levels to the roster's
 * Essence gets them written out here, because the reader has no roster.
 */
export function buildToSpec(build: Build, bundle: Bundle): BuildSpec {
  const spec: BuildSpec = {
    level: build.level,
    elite: build.elite,
    potential: build.potential,
    skills: { ...build.skills },
  };

  // An item the bundle does not know is nothing to the engine (`analyse`): nothing to write.
  const weapon = build.weaponKey ? bundle.weapons[build.weaponKey] : undefined;
  if (weapon) {
    const columns = weaponColumns(build, bundle).columns;
    spec.weapon = weapon.name;
    spec.weapon_level = build.weaponLevel;
    spec.weapon_columns = Object.fromEntries(leveledComponents(weapon).map((key) => [key, columns[key] ?? null]));
  } else {
    spec.weapon = null;
  }

  const worn: Array<{ piece: GearPiece; tier: number; slot: number }> = [];
  for (const [index, slot] of build.gear.entries()) {
    const piece = slot ? bundle.gear.pieces[slot.key] : undefined;
    if (slot && piece) worn.push({ piece, tier: Math.min(Math.max(slot.tier, 0), gearTierCount(piece) - 1), slot: index });
  }
  // Placed by type, in this order, a piece lands in the first free slot of its type. Name the slot only
  // where that is not where it stands (a lone kit in the last slot), one piece at a time until it holds.
  const pins: Array<number | undefined> = worn.map(() => undefined);
  const unpinnable = new Set<number>();
  for (;;) {
    const placed = placeByType(worn.map((item) => item.piece.type), pins);
    const wrong = worn.findIndex((item, at) => pins[at] === undefined && !unpinnable.has(at) && placed[at] !== item.slot);
    if (wrong < 0) break;
    // A piece standing in a slot of another type cannot be pinned there; it is placed by type, which the engine does not tell apart.
    if (SLOT_TYPES[worn[wrong]!.slot] === worn[wrong]!.piece.type) pins[wrong] = worn[wrong]!.slot;
    else unpinnable.add(wrong);
  }
  spec.gear = worn.map((item, at) => ({
    name: item.piece.name,
    tier: item.tier + 1,
    ...(pins[at] !== undefined ? { slot: item.slot + 1 } : {}),
  }));

  spec.talent_nodes = build.talentNodes ? { attribute: build.talentNodes.attribute, passive: [...build.talentNodes.passive] } : null;

  const defaults = SPEC_FIELDS.filter((field) => build.provenance[field] === 'default');
  if (defaults.length > 0) spec.site_defaults = defaults;
  return spec;
}

/**
 * The slot each piece takes: its pin, else the first free slot of its type
 * once the pinned have taken theirs. `null` — no slot is free for it.
 */
function placeByType(types: Array<GearPiece['type']>, pins: Array<number | undefined>): Array<number | null> {
  const taken = SLOT_TYPES.map(() => false);
  for (const pin of pins) if (pin !== undefined) taken[pin] = true;
  return types.map((type, at) => {
    const pin = pins[at];
    if (pin !== undefined) return pin;
    const slot = SLOT_TYPES.findIndex((other, index) => other === type && !taken[index]);
    if (slot < 0) return null;
    taken[slot] = true;
    return slot;
  });
}

/** Builds as the `builds` argument: by operator key, which every name index resolves. */
export function buildsToSpecs(builds: Build[], bundle: Bundle): Record<string, BuildSpec> {
  const out: Record<string, BuildSpec> = {};
  for (const build of builds) {
    if (bundle.operators[build.operatorKey]) out[build.operatorKey] = buildToSpec(build, bundle);
  }
  return out;
}

/**
 * Whether a spec names every field the engine reads: what `buildToSpec`
 * writes. Such a spec is a copy of a whole build, not a description in words.
 */
export function isWholeSpec(spec: BuildSpec): boolean {
  const skills = spec.skills;
  const allSkills = typeof skills === 'object' && skills !== null && SKILL_KEYS.every((key) => skills[key] !== undefined);
  const weaponDone = spec.weapon === null || (typeof spec.weapon === 'string' && spec.weapon_level !== undefined && spec.weapon_columns !== undefined);
  const gearDone = spec.gear !== undefined && spec.gear.every((item) => typeof item !== 'string' && item.tier !== undefined);
  return (
    spec.level !== undefined &&
    spec.elite !== undefined &&
    spec.potential !== undefined &&
    allSkills &&
    weaponDone &&
    gearDone &&
    spec.talent_nodes !== undefined
  );
}

// ------------------------------------------------------------------ spec → Build

export interface AppliedSpec {
  build: Build;
  /** Values the spec left unsaid and this call filled in, worded for the label. */
  assumed: string[];
  /** What the spec says it does not know: not an assumption, a gap in the numbers. */
  gaps: string[];
  /** The spec was whole (`isWholeSpec`): a copy of a build, not words. */
  whole: boolean;
}

/**
 * The spec laid over `base`: what the spec gives replaces the base's field and
 * is marked `manual` (or `default`, for what the site itself had only from
 * defaults); the rest keeps the base's value and mark. `base` is not changed.
 *
 * Throws `BuildSpecError` on a value out of range, a weapon of the wrong
 * type, gear that does not fit the slots. Name errors are the `names`'s.
 */
export function applyBuildSpec(base: Build, spec: BuildSpec, bundle: Bundle, names: SpecNames = exactNames(bundle)): AppliedSpec {
  const operator = bundle.operators[base.operatorKey];
  if (!operator) throw new BuildSpecError(`No data for ${base.operatorKey}.`);
  const who = operator.name;
  const build: Build = {
    ...base,
    skills: { ...base.skills },
    gear: [...base.gear],
    provenance: { ...base.provenance },
    ...(base.weaponColumns ? { weaponColumns: { ...base.weaponColumns } } : {}),
  };
  const provenance = build.provenance;
  const assumed: string[] = [];
  const gaps: string[] = [];
  const range = (field: string, value: number, low: number, high: number): number => {
    if (!Number.isInteger(value) || value < low || value > high) {
      throw new BuildSpecError(`${who}: ${field} must be a whole number from ${low} to ${high}, got ${value}.`);
    }
    return value;
  };

  if (spec.level !== undefined) {
    build.level = range('level', spec.level, 1, 90);
    provenance.level = 'manual';
    // Elite follows the level unless given: the highest the level allows, as `npm run calc` takes it.
    if (spec.elite === undefined) {
      build.elite = operator.breakpoints.filter((point) => point.level <= build.level).reduce((best, point) => Math.max(best, point.elite), 0);
    }
  }
  if (spec.elite !== undefined) {
    build.elite = range('elite', spec.elite, 0, 4);
    provenance.elite = 'manual';
  }
  if (spec.potential !== undefined) {
    build.potential = range('potential', spec.potential, 0, 5);
    provenance.potential = 'manual';
  }
  if (spec.skills !== undefined) {
    if (typeof spec.skills === 'number') {
      const level = range('skills', spec.skills, 1, 12);
      for (const key of SKILL_KEYS) build.skills[key] = level;
    } else {
      for (const key of SKILL_KEYS) {
        const value = spec.skills[key];
        if (value !== undefined) build.skills[key] = range(`skills.${key}`, value, 1, 12);
      }
    }
    provenance.skills = 'manual';
  }

  const levelField =
    spec.weapon_rank !== undefined ? 'weapon_rank' : spec.weapon_potential !== undefined ? 'weapon_potential' : spec.weapon_columns !== undefined ? 'weapon_columns' : null;
  if (spec.weapon === null) {
    if (levelField) {
      throw new BuildSpecError(`${who}: ${levelField} needs a weapon, and "weapon" is null.`);
    }
    build.weaponKey = null;
    delete build.weaponColumns;
    provenance.weapon = 'manual';
  } else if (spec.weapon !== undefined || levelField) {
    const weaponKey = spec.weapon !== undefined ? names.weapon(spec.weapon) : build.weaponKey;
    if (!weaponKey) {
      throw new BuildSpecError(`${who}: ${levelField} needs a weapon; give "weapon" too.`);
    }
    const weapon = bundle.weapons[weaponKey]!;
    if (weapon.type !== operator.weaponType) {
      throw new BuildSpecError(`${who} uses a ${operator.weaponType}; "${weapon.name}" is a ${weapon.type}.`);
    }
    const changed = weaponKey !== build.weaponKey;
    build.weaponKey = weaponKey;
    const components = leveledComponents(weapon);
    const byRank = (rank: number): Record<string, number | null> =>
      Object.fromEntries(
        weapon.components
          .filter((component) => component.valuesByRank[0]?.length)
          .map((component) => [component.key, Math.min(rank, component.valuesByRank[0]!.length)]),
      );
    let columns: Record<string, number | null> | undefined;
    // A weapon's named skill tops out at the essence's 3 plus its rank: 4/9 for a single
    // copy, 9/9 only at potential 5. Assuming 9 everywhere was a fully duplicated weapon (issue #4).
    const named = (levels: Record<string, number>): string =>
      Object.entries(levels)
        .filter(([key]) => !isStatComponent(key))
        .map(([key, level]) => `${key} ${level}/9`)
        .join(', ');
    if (spec.weapon_rank !== undefined) {
      columns = byRank(range('weapon_rank', spec.weapon_rank, 1, 9));
    } else if (spec.weapon_potential !== undefined) {
      const potential = range('weapon_potential', spec.weapon_potential, 0, 5);
      const levels = perfectEssenceColumns(weapon, potential);
      columns = levels;
      if (spec.weapon_columns === undefined) {
        assumed.push(`weapon potential ${potential} with a perfect essence: stat components at 9/9, the weapon skill ${named(levels)}`);
      }
    } else if (changed && spec.weapon_columns === undefined) {
      const levels = perfectEssenceColumns(weapon, 0);
      assumed.push(
        `weapon_potential not given: a single copy (potential 0) with a perfect essence is assumed — stat components 9/9, ` +
          `the weapon skill ${named(levels)}; duplicates raise it by 1 each, to 9/9 at potential 5`,
      );
      columns = levels;
    }
    if (spec.weapon_columns !== undefined) {
      columns = { ...(columns ?? {}) };
      for (const [component, level] of Object.entries(spec.weapon_columns)) {
        if (!components.includes(component)) {
          throw new BuildSpecError(`${who}: "${weapon.name}" has no component "${component}" to set a level for; its components are ${components.join(', ')}.`);
        }
        columns[component] = level === null ? null : range(`weapon_columns.${component}`, level, 1, 9);
      }
      const unknown = components.filter((component) => columns![component] == null);
      if (unknown.length > 0) gaps.push(`${weapon.name}: skill level of ${unknown.join(', ')} not known, so what it gives is not counted`);
    }
    if (columns) build.weaponColumns = columns;
    provenance.weapon = 'manual';
  }
  if (spec.weapon_level !== undefined) {
    build.weaponLevel = range('weapon_level', spec.weapon_level, 1, 90);
    provenance.weapon = 'manual';
  }

  if (spec.gear !== undefined) {
    const { slots, untiered } = gearSlots(bundle, names, who, spec.gear);
    build.gear = slots;
    provenance.gear = 'manual';
    if (untiered.length > 0) {
      assumed.push(
        untiered.length === spec.gear.length
          ? 'gear upgrade tiers are not given: every piece is assumed at the top tier'
          : `gear upgrade tier is not given for ${untiered.join(', ')}: assumed at the top tier`,
      );
    }
  }

  if (spec.talent_nodes === null) {
    delete build.talentNodes;
  } else if (spec.talent_nodes !== undefined) {
    const nodes = spec.talent_nodes;
    if (nodes.passive.length > 20) throw new BuildSpecError(`${who}: talent_nodes.passive lists ${nodes.passive.length} talents; at most 20.`);
    build.talentNodes = {
      attribute: range('talent_nodes.attribute', nodes.attribute, 0, 10),
      passive: nodes.passive.map((open, index) => range(`talent_nodes.passive[${index}]`, open, 0, 10)),
    };
  }

  // What the site only had from defaults stays a default: a copy is exact, not a fact.
  for (const field of spec.site_defaults ?? []) {
    if (provenance[field] === 'manual') provenance[field] = 'default';
  }

  return { build, assumed, gaps, whole: isWholeSpec(spec) };
}

/** Pieces → the four slots (gloves, armor, kit, kit). Pinned pieces take their slot first. */
function gearSlots(
  bundle: Bundle,
  names: SpecNames,
  who: string,
  items: GearSpec[],
): { slots: Build['gear']; untiered: string[] } {
  if (items.length > 4) throw new BuildSpecError(`${who}: at most 4 gear pieces (gloves, armor, two kits), got ${items.length}.`);
  const slots: Build['gear'] = [null, null, null, null];
  const untiered: string[] = [];
  const parsed = items.map((item) => {
    const given = typeof item === 'string' ? { name: item } : item;
    const key = names.gear(given.name);
    const piece = bundle.gear.pieces[key]!;
    let tier = gearTierCount(piece) - 1;
    if (given.tier === undefined) untiered.push(piece.name);
    else {
      const count = gearTierCount(piece);
      if (!Number.isInteger(given.tier) || given.tier < 1 || given.tier > count) {
        throw new BuildSpecError(`${who}: tier of "${piece.name}" must be a whole number from 1 to ${count}, got ${given.tier}.`);
      }
      tier = given.tier - 1;
    }
    return { key, piece, tier, slot: 'slot' in given ? given.slot : undefined };
  });
  const pins: Array<number | undefined> = [];
  for (const item of parsed) {
    if (item.slot === undefined) {
      pins.push(undefined);
      continue;
    }
    if (!Number.isInteger(item.slot) || item.slot < 1 || item.slot > 4) {
      throw new BuildSpecError(`${who}: gear slot must be 1 to 4 (gloves, armor, kit, kit), got ${item.slot}.`);
    }
    const at = item.slot - 1;
    if (SLOT_TYPES[at] !== item.piece.type) {
      throw new BuildSpecError(`${who}: gear slot ${item.slot} is for ${SLOT_TYPES[at]}, and "${item.piece.name}" is ${item.piece.type}.`);
    }
    if (pins.includes(at)) throw new BuildSpecError(`${who}: gear slot ${item.slot} is given twice.`);
    pins.push(at);
  }
  const placed = placeByType(parsed.map((item) => item.piece.type), pins);
  for (const [index, item] of parsed.entries()) {
    const at = placed[index];
    if (at == null) throw new BuildSpecError(`${who}: no free ${item.piece.type} slot for "${item.piece.name}" (one gloves, one armor, two kits).`);
    slots[at] = { key: item.key, tier: item.tier };
  }
  return { slots, untiered };
}

// ------------------------------------------------------------------ the pasted block

/** The line a model reads first in a pasted team block: what to do with what follows. */
export const FOR_AI_TEAM_LINE =
  "Andre's Bench rotation and builds: call the andresbench simulate tool with this rot and builds (they are the player's own, copied from the site, so no Enka UID is needed); without the tool, open the link.";

/** One operator's block: the same, for a single build. */
export const FOR_AI_BUILD_LINE =
  "Andre's Bench build: use it as this operator's entry in the `builds` argument of the andresbench simulate tool, or pass the inner object as `build` to the damage tool (it is the player's own, copied from the site, so no Enka UID is needed).";

/** A spec's JSON on one line, an operator per line of the object. */
function specsJson(specs: Record<string, BuildSpec>): string {
  const lines = Object.entries(specs).map(([key, spec]) => `  ${JSON.stringify(key)}: ${JSON.stringify(spec)}`);
  return `{\n${lines.join(',\n')}\n}`;
}

/**
 * What "Copy for AI" puts on the clipboard from the track: the instruction,
 * the rotation, the link and the builds the track plays, as the JSON `builds`
 * argument takes them.
 */
export function forAiTeamText(input: { rot: string; link: string; builds: Build[]; bundle: Bundle }): string {
  const specs = buildsToSpecs(input.builds, input.bundle);
  return [
    FOR_AI_TEAM_LINE,
    '',
    'Rotation (.rot):',
    '```',
    input.rot.trimEnd(),
    '```',
    '',
    `Link: ${input.link}`,
    '',
    'Builds (JSON, the `builds` argument; fields listed in "site_defaults" were never set by the player, they are the site\'s defaults):',
    '```json',
    specsJson(specs),
    '```',
    '',
  ].join('\n');
}

/** What "Copy build for AI" puts on the clipboard in the build editor. */
export function forAiBuildText(input: { build: Build; bundle: Bundle }): string {
  const specs = buildsToSpecs([input.build], input.bundle);
  return [
    FOR_AI_BUILD_LINE,
    '',
    '```json',
    specsJson(specs),
    '```',
    '',
  ].join('\n');
}
