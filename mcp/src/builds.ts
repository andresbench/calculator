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
  applyBuildSpec,
  BuildSpecError,
  gearTierCount,
  readShowcase,
  showcaseBuild,
  starterBuild,
  twinEntry,
  type BuildSpec,
  type Build,
  type Bundle,
  type RosterEntry,
  type ShowcasePayload,
  type SpecNames,
} from '../../engine/src/index.js';

import type { Data } from './data.js';
import { InputError, type NameIndex } from './names.js';

/** One operator's build as the tools accept it: the engine's spec (`buildSpec.ts`), which the site's "Copy for AI" writes. */
export type { BuildSpec };

export type BuildOrigin = 'given' | 'showcase' | 'starter';

export interface ResolvedBuild {
  build: Build;
  origin: BuildOrigin;
  /** What the given spec changed over the base, when it was laid over a showcase build. */
  base: 'showcase' | 'starter';
  /** Values the caller left unsaid and this call filled in, worded for the label. */
  assumed?: string[] | undefined;
  /** What the given spec says it does not know (a weapon level the site had no Essence for). */
  gaps?: string[] | undefined;
  /** The spec was a whole build: copied from the site, not described in words. */
  copied?: boolean | undefined;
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

/** Weapon and gear names through the fuzzy index: "did you mean" on a miss. */
function specNames(names: NameIndex): SpecNames {
  return { weapon: (name) => names.resolve('weapon', name), gear: (name) => names.resolve('gear', name) };
}

/**
 * The build an operator plays with in this call. Throws `NameError` on a
 * weapon or gear name the bundle does not know, and `InputError` on a value out
 * of range. The spec is laid over the showcase build or the starter by the
 * engine's `applyBuildSpec`, the one the site's "Copy for AI" is written for.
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
  try {
    const applied = applyBuildSpec(build, spec, bundle, specNames(names));
    return { build: applied.build, origin: 'given', base, assumed: applied.assumed, gaps: applied.gaps, copied: applied.whole };
  } catch (error) {
    if (error instanceof BuildSpecError) throw new InputError(error.message);
    throw error;
  }
}

/** "lv 90 · E4 · P0 · skills 9/9/9/9 · Prominent Edge (skill lv 9) · gear: …". */
export function describeBuild(bundle: Bundle, build: Build): string {
  const { skills } = build;
  const weapon = build.weaponKey ? bundle.weapons[build.weaponKey] : null;
  const columns = Object.values(build.weaponColumns ?? {}).filter((value): value is number => value != null);
  const rank = columns.length > 0 ? ` (skill lv ${[...new Set(columns)].join('/')})` : '';
  const worn = build.gear.filter((slot): slot is { key: string; tier: number } => slot !== null);
  // A piece below its top tier says so; the top tier is what a showcase piece and a bare name give.
  const gear = worn.map((slot) => {
    const piece = bundle.gear.pieces[slot.key];
    return piece && slot.tier < gearTierCount(piece) - 1 ? `${slot.key} (tier ${slot.tier + 1}/${gearTierCount(piece)})` : slot.key;
  });
  const sets = new Map<string, number>();
  for (const { key } of worn) {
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
  if (resolved.copied) {
    // A whole build copied from the site: nothing is left to the base, so nothing is "the rest". What the
    // site itself only had from defaults (an elite the showcase does not report) stays named as such.
    const defaults = by('default');
    return (
      (given.length > 0
        ? `given (copied from the site): ${given.join(', ')}` + (defaults.length > 0 ? `; defaults on the site, not facts: ${defaults.join(', ')}` : '')
        : `given (copied from the site): nothing the player set, only the site's own defaults (${defaults.join(', ')}): a stand-in, not a fact about the player's account`) +
      (resolved.gaps?.length ? `; not known: ${resolved.gaps.join('; ')}` : '') +
      (resolved.assumed?.length ? `; assumed: ${resolved.assumed.join('; ')}` : '')
    );
  }
  const rest = Object.keys(marks).filter((field) => !given.includes(field));
  // Over a showcase build only what the showcase reported is "from the showcase"; its defaults are assumptions.
  const facts = resolved.base === 'showcase' ? rest.filter((field) => marks[field] === 'profile') : rest;
  const guessed = resolved.base === 'showcase' ? rest.filter((field) => marks[field] !== 'profile') : [];
  const base = resolved.base === 'showcase' ? `the Enka showcase of UID ${showcase?.uid ?? '?'}` : 'the starter build (stand-in)';
  return (
    `given: ${given.join(', ') || 'nothing'}` +
    (facts.length > 0 ? `; the rest (${facts.join(', ')}) from ${base}` : '') +
    (guessed.length > 0 ? `; assumed, not in the showcase: ${guessed.join(', ')}` : '') +
    (resolved.gaps?.length ? `; not known: ${resolved.gaps.join('; ')}` : '') +
    (resolved.assumed?.length ? `; assumed: ${resolved.assumed.join('; ')}` : '')
  );
}
