/**
 * Builds for a call: given by the caller, read from an Enka showcase, or the
 * engine's starter stand-in — and an honest label on which is which.
 *
 * A given build is laid over the operator's base build: the showcase's when
 * the operator is on display, otherwise `starterBuild`. Every field the
 * caller set is marked `manual`; what they left out keeps the base's mark,
 * so a default never reads as a fact.
 */

import {
  readShowcase,
  SLOT_TYPES,
  showcaseBuild,
  starterBuild,
  twinEntry,
  type Build,
  type Bundle,
  type GearPiece,
  type RosterEntry,
  type ShowcasePayload,
} from '../../engine/src/index.js';

import type { Data } from './data.js';
import { InputError, type NameIndex } from './names.js';

/** One operator's build as the tools accept it. */
export interface BuildSpec {
  potential?: number | undefined;
  level?: number | undefined;
  elite?: number | undefined;
  skills?: number | { basic?: number | undefined; battle?: number | undefined; combo?: number | undefined; ultimate?: number | undefined } | undefined;
  weapon?: string | undefined;
  weapon_rank?: number | undefined;
  weapon_level?: number | undefined;
  gear?: string[] | undefined;
}

export type BuildOrigin = 'given' | 'showcase' | 'starter';

export interface ResolvedBuild {
  build: Build;
  origin: BuildOrigin;
  /** What the given spec changed over the base, when it was laid over a showcase build. */
  base: 'showcase' | 'starter';
  /** Values the caller left unsaid and this call filled in, worded for the label. */
  assumed?: string[] | undefined;
}

/**
 * Whether the showcase holds this operator: their own record, or the twin
 * the account has (`twinEntry`), whose build they play.
 */
export function onShowcase(showcase: Showcase, operatorKey: string): boolean {
  return twinEntry(showcase.entries, operatorKey) !== undefined;
}

/** The showcase as this call read it. */
export interface Showcase {
  uid: string;
  nickname: string | null;
  entries: Record<string, RosterEntry>;
  unresolved: string[];
  unknown: number[];
}

export function readShowcaseFor(bundle: Bundle, uid: string, payload: ShowcasePayload): Showcase {
  const read = readShowcase(payload, bundle);
  return { uid, nickname: read.nickname, entries: read.entries, unresolved: read.unresolved, unknown: read.unknown };
}

/** The bundle with the showcase as its roster: what the site does after an Enka import. */
export function withShowcase(bundle: Bundle, showcase: Showcase | null): Bundle {
  if (!showcase) return bundle;
  return { ...bundle, roster: { operators: showcase.entries, defaults: {} } };
}

const SKILL_KEYS = ['basic', 'battle', 'combo', 'ultimate'] as const;
/** Skill level of components the starter build uses, and of a given weapon without `weapon_rank`. */
const DEFAULT_WEAPON_RANK = 9;

/**
 * The build an operator plays with in this call. Throws `NameError` on a
 * weapon or gear name the bundle does not know, and `InputError` on a value out
 * of range.
 */
export function resolveBuild(
  data: Data,
  names: NameIndex,
  operatorKey: string,
  spec: BuildSpec | undefined,
  showcase: Showcase | null,
): ResolvedBuild {
  const bundle = data.bundle;
  // The engine's roster read: an account with the male Endministrator shows him
  // for a rotation that names the Endministrator (the female key).
  const entry = showcase ? twinEntry(showcase.entries, operatorKey) : undefined;
  const base: ResolvedBuild['base'] = entry ? 'showcase' : 'starter';
  const build = entry ? showcaseBuild(operatorKey, withShowcase(bundle, showcase)) : starterBuild(operatorKey, bundle);
  if (!spec || Object.values(spec).every((value) => value === undefined)) {
    return { build, origin: base, base };
  }
  const operator = bundle.operators[operatorKey]!;
  const who = operator.name;
  const provenance = { ...build.provenance };
  const assumed: string[] = [];
  const range = (field: string, value: number, low: number, high: number): number => {
    if (!Number.isInteger(value) || value < low || value > high) {
      throw new InputError(`${who}: ${field} must be a whole number from ${low} to ${high}, got ${value}.`);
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
    const skills = { ...build.skills };
    if (typeof spec.skills === 'number') {
      const level = range('skills', spec.skills, 1, 12);
      for (const key of SKILL_KEYS) skills[key] = level;
    } else {
      for (const key of SKILL_KEYS) {
        const value = spec.skills[key];
        if (value !== undefined) skills[key] = range(`skills.${key}`, value, 1, 12);
      }
    }
    build.skills = skills;
    provenance.skills = 'manual';
  }
  if (spec.weapon !== undefined || spec.weapon_rank !== undefined) {
    const weaponKey = spec.weapon !== undefined ? names.resolve('weapon', spec.weapon) : build.weaponKey;
    if (!weaponKey) throw new InputError(`${who}: weapon_rank needs a weapon; give "weapon" too.`);
    const weapon = bundle.weapons[weaponKey]!;
    if (weapon.type !== operator.weaponType) {
      throw new InputError(`${who} uses a ${operator.weaponType}; "${weapon.name}" is a ${weapon.type}.`);
    }
    const changed = weaponKey !== build.weaponKey;
    build.weaponKey = weaponKey;
    if (spec.weapon_rank !== undefined || changed) {
      const rank = spec.weapon_rank !== undefined ? range('weapon_rank', spec.weapon_rank, 1, 9) : DEFAULT_WEAPON_RANK;
      if (spec.weapon_rank === undefined) assumed.push(`weapon_rank not given: the weapon's component skill levels are assumed ${DEFAULT_WEAPON_RANK}/9`);
      build.weaponColumns = Object.fromEntries(
        weapon.components
          .filter((component) => component.valuesByRank[0]?.length)
          .map((component) => [component.key, Math.min(rank, component.valuesByRank[0]!.length)]),
      );
    }
    provenance.weapon = 'manual';
  }
  if (spec.weapon_level !== undefined) {
    build.weaponLevel = range('weapon_level', spec.weapon_level, 1, 90);
    provenance.weapon = 'manual';
  }
  if (spec.gear !== undefined) {
    build.gear = gearSlots(bundle, names, who, spec.gear);
    provenance.gear = 'manual';
    assumed.push('gear upgrade tiers are not given: every piece is assumed at the top tier');
  }
  build.provenance = provenance;
  return { build, origin: 'given', base, assumed };
}

/** Piece names → the four slots (gloves, armor, kit, kit), at the top tier like a showcase piece. */
function gearSlots(bundle: Bundle, names: NameIndex, who: string, pieces: string[]): Build['gear'] {
  if (pieces.length > 4) throw new InputError(`${who}: at most 4 gear pieces (gloves, armor, two kits), got ${pieces.length}.`);
  const slots: Build['gear'] = [null, null, null, null];
  for (const name of pieces) {
    const key = names.resolve('gear', name);
    const piece: GearPiece = bundle.gear.pieces[key]!;
    const index = SLOT_TYPES.findIndex((type, slot) => type === piece.type && slots[slot] === null);
    if (index < 0) {
      throw new InputError(`${who}: no free ${piece.type} slot for "${piece.name}" (one gloves, one armor, two kits).`);
    }
    slots[index] = { key, tier: piece.stats[0] ? piece.stats[0].values.length - 1 : 0 };
  }
  return slots;
}

/** "lv 90 · E4 · P0 · skills 9/9/9/9 · Prominent Edge (skill lv 9) · gear: …". */
export function describeBuild(bundle: Bundle, build: Build): string {
  const { skills } = build;
  const weapon = build.weaponKey ? bundle.weapons[build.weaponKey] : null;
  const columns = Object.values(build.weaponColumns ?? {}).filter((value): value is number => value != null);
  const rank = columns.length > 0 ? ` (skill lv ${[...new Set(columns)].join('/')})` : '';
  const gear = build.gear.filter((slot): slot is { key: string; tier: number } => slot !== null).map((slot) => slot.key);
  const sets = new Map<string, number>();
  for (const key of gear) {
    const set = bundle.gear.pieces[key]?.set;
    if (set) sets.set(set, (sets.get(set) ?? 0) + 1);
  }
  const active = [...sets].filter(([, count]) => count >= 3).map(([set, count]) => `${set} ×${count}`);
  return (
    `lv ${build.level} · E${build.elite} · P${build.potential} · ` +
    `skills ${skills.basic}/${skills.battle}/${skills.combo}/${skills.ultimate} (BA/BS/CS/ULT) · ` +
    `weapon ${weapon ? `${weapon.name} lv ${build.weaponLevel}${rank}` : 'none'} · ` +
    `gear: ${gear.length > 0 ? gear.join(', ') : 'none'}${active.length > 0 ? ` (set bonus: ${active.join(', ')})` : ''}`
  );
}

/** Which fields are facts from the showcase, which were given, which are stand-ins. */
export function describeOrigin(resolved: ResolvedBuild, showcase: Showcase | null): string {
  const marks = resolved.build.provenance;
  const by = (kind: string): string[] => Object.entries(marks).filter(([, mark]) => mark === kind).map(([field]) => field);
  if (resolved.origin === 'starter') {
    return 'STARTER BUILD — a stand-in, not anyone\'s account (skills 9, a 4★ weapon of the type, AIC Fieldwork set)';
  }
  if (resolved.origin === 'showcase') {
    const assumed = by('default');
    return `from the Enka showcase of UID ${showcase?.uid ?? '?'}` + (assumed.length > 0 ? `; assumed, not in the showcase: ${assumed.join(', ')}` : '') + '; gear at top tier (the showcase does not report tiers)';
  }
  const given = by('manual');
  const rest = Object.keys(marks).filter((field) => !given.includes(field));
  // Over a showcase build only what the showcase reported is "from the showcase"; its defaults are assumptions.
  const facts = resolved.base === 'showcase' ? rest.filter((field) => marks[field] === 'profile') : rest;
  const guessed = resolved.base === 'showcase' ? rest.filter((field) => marks[field] !== 'profile') : [];
  const base = resolved.base === 'showcase' ? `the Enka showcase of UID ${showcase?.uid ?? '?'}` : 'the starter build (stand-in)';
  return (
    `given: ${given.join(', ') || 'nothing'}` +
    (facts.length > 0 ? `; the rest (${facts.join(', ')}) from ${base}` : '') +
    (guessed.length > 0 ? `; assumed, not in the showcase: ${guessed.join(', ')}` : '') +
    (resolved.assumed?.length ? `; assumed: ${resolved.assumed.join('; ')}` : '')
  );
}
