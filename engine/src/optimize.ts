/**
 * The best weapon and gear for one operator, by the engine's own numbers.
 *
 * An agent once looked for the best gear by calling the damage tool almost a
 * thousand times. This is the same search done once, inside the engine, with
 * the formula the track uses — no second damage path.
 *
 * The objective is the damage of a rotation: the team's total, since a set
 * bonus can buff the whole squad. Without a rotation it is a labelled proxy:
 * one cast of each skill and one basic attack chain on the bare sheet
 * (`analyse`), triggered effects left out.
 *
 * Gear rarely changes timing, so the rotation is simulated once and every
 * candidate is scored on that fixed timeline with `trackDamage` (team buffs
 * and set bonuses recomputed per candidate). What a build does change in the
 * timeline — Ultimate Gain, Stagger — is caught at the end: the best few
 * are replayed whole with `playRotation`, sensitivity passes included, and
 * ranked by the replayed numbers.
 *
 * The search, each step on the fixed timeline:
 *
 * 1. every allowed weapon with the base gear;
 * 2. the marginal value of each piece alone on the bare operator with the
 *    best weapon, the additive model the next steps pick pieces by. A piece
 *    alone completes no set, so its value is its stat lines': each kind of
 *    stat is measured once with a probe piece and a piece is the sum of its
 *    lines (on a long rotation, measured on its first frames only);
 * 3. for each set, its best 3- or 4-piece layout by that model (the free
 *    slot takes the best piece of any set), and the best set-less layout;
 * 4. the best weapons crossed with the best layouts;
 * 5. coordinate descent from the best few: one slot (or the weapon) at a
 *    time, over each slot's best pieces and the set-mates of what is worn.
 *
 * Deterministic: lists are walked in key order, and a tie goes to the build
 * whose signature sorts first. The evaluation budget is deterministic too;
 * the optional time budget is not, and says so when it stops the search.
 */

import { analyse, rowId, showcaseBuild, SLOT_TYPES, type Build } from './build.js';
import type { Bundle, GearPiece, Weapon } from './bundle.js';
import { playRotation, type PlayedRotation } from './play.js';
import { buildAliases, parseRot, type Rotation } from './rot.js';
import type { Target } from './simulate.js';
import { perfectEssenceColumns } from './showcase.js';
import { trackDamage } from './trackDamage.js';

export interface OptimizeFilters {
  /** Weapons above this rarity are left out. */
  maxWeaponRarity?: number;
  /** Gear pieces above this rarity are left out. */
  maxGearRarity?: number;
  /** Keep the base build's weapon. */
  keepWeapon?: boolean;
  /** Slots (0 gloves, 1 armor, 2 and 3 kits) that keep the base build's piece. */
  keepGear?: number[];
  /** Weapon, gear piece or set keys never to suggest. */
  exclude?: string[];
  /** The two kit slots may not hold the same kit. Default: they may, as showcases show they do in the game. */
  distinctKits?: boolean;
  /** Items the bundle marks as not released yet. Default: left out. */
  includeUpcoming?: boolean;
}

export interface OptimizeBudget {
  /** Candidate evaluations on the fixed timeline (or of the proxy). Default 600. */
  evaluations?: number;
  /**
   * Wall-clock limit of the search in ms; not deterministic. Off by default.
   * The replays after the search may run to 1.4× it; at least two are replayed.
   */
  ms?: number;
  /** The clock for `ms`; default `Date.now`. */
  now?: () => number;
}

export interface OptimizeOptions {
  /** The operator's key. */
  operator: string;
  /** `.rot` text or a parsed rotation; without one the objective is the proxy. */
  rotation?: string | Rotation | null;
  enemyKey?: string | null;
  dummyClass?: string | null;
  /** The operator's starting build: what candidates are compared with. Default: `builds[operator]`, else `showcaseBuild`. */
  base?: Build;
  /** Builds of the rest of the team, as `playRotation` takes them. */
  builds?: Record<string, Build>;
  filters?: OptimizeFilters;
  /** Skill level of every component of a weapon the base build does not wield (1-9), the named skill included. Wins over `weaponPotential`. */
  weaponRank?: number;
  /**
   * Potential (duplicates, 0-5) of a weapon the base build does not wield, with a perfect essence:
   * stat components 9/9, the named skill 4 + potential (`perfectEssenceColumns`). Default 0, a single copy.
   */
  weaponPotential?: number;
  /** Level of a weapon the base build does not wield. Default 90. */
  weaponLevel?: number;
  budget?: OptimizeBudget;
  /** How many candidates to return. Default 5. */
  top?: number;
  /** How many candidates to replay whole before ranking. Default 8. */
  verify?: number;
}

/** One gear slot or the weapon, before and after. */
export interface BuildChange {
  slot: 'weapon' | 0 | 1 | 2 | 3;
  from: string | null;
  to: string | null;
}

export interface OptimizedBuild {
  build: Build;
  /** The objective: the team's damage over the rotation (variants summed), or the proxy. */
  damage: number;
  /** The optimized operator's own part of `damage`. */
  operatorDamage: number;
  /** On the baseline's timeline, before the replay. Equal to `damage` for the proxy. */
  fast: number;
  /** `damage` over the baseline's, minus one: 0.05 is 5 % more. */
  delta: number;
  changes: BuildChange[];
  /** Sets worn, the active ones (3+ pieces) first. */
  sets: Array<{ name: string; count: number; active: boolean }>;
  /** Problems on the replayed timeline (all variants). */
  problems: number;
  /** The replay's problems or skipped steps differ from the baseline's. */
  problemsChanged: boolean;
  /** The replay pressed some step at a different time than the baseline. */
  timelineChanged: boolean;
  /** This is the base build itself: nothing found beats it. */
  isBaseline: boolean;
}

/**
 * The search's steps in order (see the header): `weapons` 1, `pieces` 2,
 * `layouts` 3, `crossed` 4, `descent` 5; `replays` — the search finished,
 * and only the whole replays of its best were cut short.
 */
export type OptimizeStage = 'weapons' | 'pieces' | 'layouts' | 'crossed' | 'descent' | 'replays';

/** What the numbers rest on beyond the data: each is shown with the result. */
export type OptimizeAssumption =
  | { kind: 'proxy' }
  | { kind: 'weaponRank'; rank: number }
  | { kind: 'weaponPotential'; potential: number }
  | { kind: 'weaponLevel'; level: number }
  | { kind: 'gearTopTier' }
  | { kind: 'variantsSummed'; count: number }
  | { kind: 'fixedTimeline'; verified: number };

export interface OptimizeResult {
  operator: string;
  mode: 'rotation' | 'proxy';
  baseline: OptimizedBuild;
  /** Best first; never below the baseline: when nothing beats it, it leads the list itself. */
  candidates: OptimizedBuild[];
  /** Evaluations spent by the search. */
  evaluated: number;
  /** Candidates replayed whole (rotation mode). */
  verified: number;
  /** Why the search ended early, if it did. */
  stoppedAtBudget: false | 'evaluations' | 'time';
  /** The step the budget ran out in; `null` when it did not. Before `layouts`, no gear layout was scored at all. */
  stoppedIn: OptimizeStage | null;
  /** How many items the search could pick from. */
  space: { weapons: number; gloves: number; armor: number; kits: number };
  assumptions: OptimizeAssumption[];
}

const DEFAULT_EVALUATIONS = 600;
/** Steps 2-5: how many of each kind go on. */
const TOP_WEAPONS = 4;
const TOP_LAYOUTS = 4;
const REFINE_FROM = 3;
/** Per slot in the descent: the best pieces by the additive model, and per worn set its best pieces. */
const POOL_FREE = 6;
const POOL_SET = 2;
/** Piece values are taken on at most this many frames of the rotation. */
const SAMPLE_FRAMES = 60;
/** The probe piece's key: no piece in the data has it. */
const PROBE = '\u0000probe';

type Slots = Array<string | null>;

interface Scored {
  build: Build;
  sig: string;
  total: number;
  own: number;
}

/** Ties: the larger score, then the signature that sorts first. */
function better(a: Scored, b: Scored): number {
  const scale = Math.max(Math.abs(a.total), Math.abs(b.total), 1);
  if (Math.abs(a.total - b.total) > scale * 1e-12) return b.total - a.total;
  return a.sig < b.sig ? -1 : a.sig > b.sig ? 1 : 0;
}

/** Items the export marks as unreleased. Weapons and gear carry no such flag yet; operators do. */
function upcoming(item: Weapon | GearPiece): boolean {
  return (item as { upcoming?: boolean }).upcoming === true;
}

function topTier(piece: GearPiece): number {
  return piece.stats[0] ? piece.stats[0].values.length - 1 : 0;
}

/** Every component at `rank`, as a given weapon without a rank is taken elsewhere (`mcp/src/builds.ts`). */
export function weaponColumnsAt(weapon: Weapon, rank: number): Record<string, number> {
  return Object.fromEntries(
    weapon.components
      .filter((component) => component.valuesByRank[0]?.length)
      .map((component) => [component.key, Math.min(rank, component.valuesByRank[0]!.length)]),
  );
}

/**
 * The proxy objective: one cast of each skill and one basic attack chain,
 * plain hits only (dive and finisher rows apart), expected damage on the bare
 * sheet.
 */
export function proxyDamage(bundle: Bundle, build: Build, enemyKey: string | null): number {
  const analysis = analyse(build, bundle, { enemyKey, tier: 5, staggered: false, crit: false, assume: {} });
  if (!analysis) return 0;
  const rate = Math.min(1, Math.max(0, analysis.sheet.critRate));
  const rows = new Map<string, { role: string; part: string | null | undefined }>();
  for (const skill of analysis.operator.skills) {
    for (const stat of skill.stats) if (stat.hit) rows.set(rowId(skill, stat.label), { role: stat.hit.role, part: stat.hit.part });
  }
  let sum = 0;
  for (const row of analysis.skills) {
    const hit = rows.get(row.id);
    if (!hit || hit.role !== 'hit' || hit.part === 'dive' || hit.part === 'finisher' || row.count == null) continue;
    sum += row.count * row.result.damage * (1 + rate * row.critDmg);
  }
  return sum;
}

/** A replay's problems and skipped steps, as comparable text. */
function problemSignature(played: PlayedRotation): { count: number; key: string; times: string } {
  let count = 0;
  const parts: string[] = [];
  const times: string[] = [];
  for (const variant of played.variants) {
    for (const row of variant.timeline) {
      count += row.problems.length;
      for (const problem of row.problems) parts.push(`${variant.variant ?? ''}|${row.step.index}:${problem.code}`);
      if (row.skipped) parts.push(`${variant.variant ?? ''}|${row.step.index}:skipped`);
      times.push(`${row.step.index}@${row.frame ? row.at.toFixed(2) : '-'}`);
    }
  }
  return { count, key: parts.join(','), times: times.join(',') };
}

export function optimizeBuild(bundle: Bundle, options: OptimizeOptions): OptimizeResult {
  const key = options.operator;
  const operator = bundle.operators[key];
  if (!operator) throw new Error(`optimizeBuild: unknown operator ${key}`);
  const filters = options.filters ?? {};
  const teamBuilds = options.builds ?? {};
  const base: Build = options.base ?? teamBuilds[key] ?? showcaseBuild(key, bundle);
  const rank = options.weaponRank ?? null;
  const weaponPotential = options.weaponPotential ?? 0;
  const weaponLevel = options.weaponLevel ?? 90;
  const enemyKey = options.enemyKey && bundle.enemies[options.enemyKey] ? options.enemyKey : null;
  const exclude = new Set(filters.exclude ?? []);
  const kept = new Set((filters.keepGear ?? []).filter((slot) => slot >= 0 && slot < 4));
  const distinctKits = filters.distinctKits ?? false;
  const budget = options.budget ?? {};
  const maxEvaluations = budget.evaluations ?? DEFAULT_EVALUATIONS;
  const now = budget.now ?? Date.now;
  const started = now();

  // ---------------------------------------------------------------- the space
  const weapons = filters.keepWeapon
    ? base.weaponKey ? [base.weaponKey] : []
    : Object.values(bundle.weapons)
        .filter((weapon) => weapon.type === operator.weaponType)
        .filter((weapon) => filters.maxWeaponRarity == null || weapon.rarity <= filters.maxWeaponRarity)
        .filter((weapon) => !exclude.has(weapon.key) && (filters.includeUpcoming || !upcoming(weapon)))
        .map((weapon) => weapon.key)
        .sort();
  const allowedPiece = (piece: GearPiece): boolean =>
    (filters.maxGearRarity == null || piece.rarity <= filters.maxGearRarity) &&
    !exclude.has(piece.key) &&
    !(piece.set && exclude.has(piece.set)) &&
    (filters.includeUpcoming || !upcoming(piece));
  const piecesOf = (type: GearPiece['type']): string[] =>
    Object.values(bundle.gear.pieces)
      .filter((piece) => piece.type === type && allowedPiece(piece))
      .map((piece) => piece.key)
      .sort();
  const pieces: Record<GearPiece['type'], string[]> = { Gloves: piecesOf('Gloves'), Armor: piecesOf('Armor'), Kit: piecesOf('Kit') };
  const baseSlots: Slots = [0, 1, 2, 3].map((slot) => base.gear[slot]?.key ?? null);

  /** The build a weapon and four pieces make: what the base has stays as it is, new items at the assumed levels. */
  const make = (weaponKey: string | null, slots: Slots): Build => {
    const sameWeapon = weaponKey === base.weaponKey;
    const weapon = weaponKey ? bundle.weapons[weaponKey] : undefined;
    const gear = slots.map((piece, slot) => {
      if (!piece) return null;
      const was = base.gear[slot];
      if (was && was.key === piece) return { ...was };
      const data = bundle.gear.pieces[piece];
      return data ? { key: piece, tier: topTier(data) } : null;
    });
    const changedGear = slots.some((piece, slot) => piece !== baseSlots[slot]);
    const build: Build = {
      ...base,
      skills: { ...base.skills },
      gear,
      weaponKey,
      weaponLevel: sameWeapon ? base.weaponLevel : weaponLevel,
      provenance: {
        ...base.provenance,
        ...(sameWeapon ? {} : { weapon: 'default' as const }),
        ...(changedGear ? { gear: 'default' as const } : {}),
      },
    };
    if (sameWeapon) {
      if (base.weaponColumns) build.weaponColumns = { ...base.weaponColumns };
    } else if (weapon) {
      build.weaponColumns = rank != null ? weaponColumnsAt(weapon, rank) : perfectEssenceColumns(weapon, weaponPotential);
    } else {
      delete build.weaponColumns;
    }
    return build;
  };
  /** The two kits in key order unless a kit slot is kept: the same layout, one signature. */
  const normal = (slots: Slots): Slots => {
    if (kept.has(2) || kept.has(3)) return slots;
    const [a, b] = [slots[2] ?? null, slots[3] ?? null];
    return (a ?? '') <= (b ?? '') ? slots : [slots[0] ?? null, slots[1] ?? null, b, a];
  };
  const signature = (weaponKey: string | null, slots: Slots): string => `${weaponKey ?? '-'}|${normal(slots).map((piece) => piece ?? '-').join('|')}`;

  // ---------------------------------------------------------------- the objective
  const rotation: Rotation | null =
    options.rotation == null ? null : typeof options.rotation === 'string' ? parseRot(options.rotation, buildAliases(bundle)) : options.rotation;
  const replay = (build: Build): PlayedRotation =>
    playRotation(bundle, rotation!, { enemyKey, dummyClass: options.dummyClass ?? null, builds: { ...teamBuilds, [key]: build } });
  const basePlayed = rotation ? replay(base) : null;
  if (basePlayed && !basePlayed.variants.some((variant) => variant.team.has(key))) {
    throw new Error(`optimizeBuild: ${key} does not play in the rotation`);
  }
  const target: Target | undefined = basePlayed?.target;
  const fixed = (basePlayed?.variants ?? []).map((variant) => ({
    frames: variant.run.result.frames,
    length: variant.run.result.real,
    team: [...variant.team.keys()],
    ...(target ? { target } : {}),
  }));
  const others = new Map<string, Build>();
  const teammate = (member: string): Build => {
    let build = others.get(member);
    if (!build) {
      build = basePlayed ? basePlayed.buildOf(member) : showcaseBuild(member, bundle);
      others.set(member, build);
    }
    return build;
  };
  // Piece values only rank pieces: on a long rotation its first frames are enough, and far cheaper.
  let left = SAMPLE_FRAMES;
  const sample = fixed
    .map((run) => {
      const frames = run.frames.slice(0, Math.max(0, left));
      left -= frames.length;
      return { ...run, frames };
    })
    .filter((run) => run.frames.length > 0);
  /** `data` — the bundle with a probe piece added (step 2); the build may wear it. */
  const objective = (build: Build, runs = fixed, data: Bundle = bundle): { total: number; own: number } => {
    if (!rotation) {
      const value = proxyDamage(data, build, enemyKey);
      return { total: value, own: value };
    }
    let total = 0;
    let own = 0;
    for (const run of runs) {
      const damage = trackDamage(data, run, (member) => (member === key ? build : teammate(member)), enemyKey);
      total += damage.total;
      own += damage.byOperator.find((row) => row.key === key)?.damage ?? 0;
    }
    return { total, own };
  };

  // ---------------------------------------------------------------- evaluation and budget
  const cache = new Map<string, Scored>();
  let evaluated = 0;
  let stopped: OptimizeResult['stoppedAtBudget'] = false;
  let stage: OptimizeStage = 'weapons';
  let stoppedIn: OptimizeStage | null = null;
  const spent = (): boolean => {
    if (stopped) return true;
    if (evaluated >= maxEvaluations) stopped = 'evaluations';
    else if (budget.ms != null && now() - started > budget.ms) stopped = 'time';
    if (stopped) stoppedIn = stage;
    return stopped !== false;
  };
  /**
   * The score of a layout; null once the budget is spent and it was never
   * scored. Only real layouts come here: whatever is scored is a candidate.
   */
  const score = (weaponKey: string | null, slots: Slots): Scored | null => {
    const layout = normal(slots);
    const sig = signature(weaponKey, layout);
    const known = cache.get(sig);
    if (known) return known;
    if (spent()) return null;
    evaluated += 1;
    const build = make(weaponKey, layout);
    const value = objective(build);
    const scored = { build, sig, total: value.total, own: value.own };
    cache.set(sig, scored);
    return scored;
  };
  const baseScored: Scored = (() => {
    const sig = signature(base.weaponKey, baseSlots);
    const value = objective(base);
    const scored = { build: base, sig, total: value.total, own: value.own };
    cache.set(sig, scored);
    return scored;
  })();

  // ---------------------------------------------------------------- 1. weapons
  const byWeapon: Scored[] = [];
  for (const weaponKey of weapons) {
    const scored = score(weaponKey, baseSlots);
    if (scored) byWeapon.push(scored);
  }
  byWeapon.sort(better);
  const topWeapons = byWeapon.slice(0, TOP_WEAPONS).map((item) => item.build.weaponKey);
  if (topWeapons.length === 0) topWeapons.push(base.weaponKey);
  const bestWeapon = topWeapons[0] ?? null;

  // ---------------------------------------------------------------- 2. piece values
  /**
   * The marginal value of a piece alone on the operator with `bestWeapon`.
   * A piece alone completes no set, so what it gives is its stat lines, and
   * each kind of stat is measured once: a probe piece carrying only that
   * line, at the median amount the allowed pieces have of it, on the bare
   * operator. A piece is the sum of its lines. That is some 27 probes where
   * scoring every piece alone took 291; for five operators on two real
   * rotations each slot's top six came out the same, the top twelve differed
   * by one piece at most (2026-12-10, issue #1: on the server the
   * piece-by-piece pass ate the whole time budget). What the linear model
   * misses — the crossing of ATK and crit inside one piece — the layouts
   * and the descent score in full. Probes are never candidates: a build
   * with empty slots is not a suggestion.
   */
  stage = 'pieces';
  const value = new Map<string, number>();
  const empty: Slots = [null, null, null, null];
  const lineKey = (stat: GearPiece['stats'][number]): string => `${stat.stat}|${stat.unit}`;
  const lineValue = (piece: GearPiece, stat: GearPiece['stats'][number]): number =>
    stat.values[Math.min(topTier(piece), stat.values.length - 1)] ?? 0;
  const allowedPieces = (['Gloves', 'Armor', 'Kit'] as const).flatMap((type) => pieces[type]).map((piece) => bundle.gear.pieces[piece]!);
  const amounts = new Map<string, { line: GearPiece['stats'][number]; values: number[] }>();
  for (const piece of allowedPieces) {
    for (const line of piece.stats) {
      const entry = amounts.get(lineKey(line)) ?? { line, values: [] };
      entry.values.push(lineValue(piece, line));
      amounts.set(lineKey(line), entry);
    }
  }
  const proto = allowedPieces.find((piece) => piece.type === 'Gloves') ?? allowedPieces[0];
  /** One probe: the bare operator wearing a piece with this one line in the gloves slot. */
  const probe = (line: GearPiece['stats'][number], amount: number): number | null => {
    if (!proto || spent()) return null;
    evaluated += 1;
    const piece: GearPiece = { ...proto, key: PROBE, name: PROBE, set: null, artifice: false, stats: [{ ...line, values: [amount] }] };
    const data: Bundle = { ...bundle, gear: { ...bundle.gear, pieces: { ...bundle.gear.pieces, [PROBE]: piece } } };
    const build: Build = { ...make(bestWeapon, empty), gear: [{ key: PROBE, tier: 0 }, null, null, null] };
    return objective(build, sample, data).total;
  };
  let bareTotal: number | null = null;
  if (!spent()) {
    evaluated += 1;
    bareTotal = objective(make(bestWeapon, empty), sample).total;
  }
  /** What one unit of each kind of line adds; a kind the budget did not reach is missing. */
  const perUnit = new Map<string, number>();
  if (bareTotal != null) {
    for (const [kind, { line, values }] of [...amounts].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
      const sorted = [...values].sort((a, b) => a - b);
      const amount = sorted[Math.floor(sorted.length / 2)]!;
      if (amount === 0) {
        perUnit.set(kind, 0);
        continue;
      }
      const total = probe(line, amount);
      if (total == null) break;
      perUnit.set(kind, (total - bareTotal) / amount);
    }
  }
  for (const piece of allowedPieces) {
    let sum = 0;
    let known = true;
    for (const line of piece.stats) {
      const unit = perUnit.get(lineKey(line));
      if (unit === undefined) known = false;
      else sum += unit * lineValue(piece, line);
    }
    if (known) value.set(piece.key, sum);
  }
  const worth = (piece: string): number => value.get(piece) ?? -Infinity;
  const byWorth = (a: string, b: string): number => {
    const x = worth(a);
    const y = worth(b);
    return x !== y ? (y > x ? 1 : -1) : a < b ? -1 : a > b ? 1 : 0;
  };
  /** Pieces allowed in a slot, best first; a kept slot allows only what it holds, empty included. */
  const choices = (slot: number, from: string[] = pieces[SLOT_TYPES[slot]!]): Array<string | null> =>
    kept.has(slot) ? [baseSlots[slot] ?? null] : [...from].sort(byWorth);

  // ---------------------------------------------------------------- 3. layouts
  stage = 'layouts';
  /** The best layout by the additive model where `allowed[slot]` lists each slot's options, best first. */
  const pick = (allowed: Array<Array<string | null>>): Slots | null => {
    const slots: Slots = [null, null, null, null];
    // A kept kit first: the other kit may then have to differ from it.
    for (const slot of kept.has(3) ? [0, 1, 3, 2] : [0, 1, 2, 3]) {
      const other = slot === 2 ? slots[3] : slot === 3 ? slots[2] : null;
      const best = allowed[slot]!.find((piece) => !distinctKits || piece === null || piece !== other);
      if (best === undefined) return null;
      slots[slot] = best;
    }
    return slots;
  };
  const additive = (slots: Slots): number => slots.reduce((sum, piece) => sum + (piece ? worth(piece) : 0), 0);
  const layouts: Slots[] = [];
  const setless = pick([0, 1, 2, 3].map((slot) => choices(slot)));
  if (setless) layouts.push(setless);
  const sets = [...new Set(Object.values(bundle.gear.pieces).map((piece) => piece.set).filter((set): set is string => set != null))].sort();
  /** Which slots the set fills: three of them, or all four. */
  const patterns = [
    [0, 1, 2],
    [0, 2, 3],
    [1, 2, 3],
    [0, 1, 2, 3],
  ];
  for (const set of sets) {
    if (exclude.has(set)) continue;
    let best: Slots | null = null;
    for (const pattern of patterns) {
      const allowed = [0, 1, 2, 3].map((slot) =>
        pattern.includes(slot)
          ? choices(slot).filter((piece) => piece !== null && bundle.gear.pieces[piece]?.set === set)
          : choices(slot),
      );
      const slots = pick(allowed);
      if (!slots) continue;
      if (best === null || additive(slots) > additive(best)) best = slots;
    }
    if (best) layouts.push(best);
  }
  const byLayout: Scored[] = [];
  for (const slots of layouts) {
    const scored = score(bestWeapon, slots);
    if (scored) byLayout.push(scored);
  }
  byLayout.sort(better);

  // ---------------------------------------------------------------- 4. weapons × layouts
  stage = 'crossed';
  const joint: Scored[] = [...byWeapon, ...byLayout];
  for (const layout of byLayout.slice(0, TOP_LAYOUTS)) {
    for (const weaponKey of topWeapons) {
      const scored = score(weaponKey, layout.build.gear.map((slot) => slot?.key ?? null));
      if (scored) joint.push(scored);
    }
  }
  joint.push(baseScored);

  // ---------------------------------------------------------------- 5. coordinate descent
  stage = 'descent';
  /** Options for a slot: its best pieces, and the best of each set worn twice or more. */
  const pool = (slot: number, slots: Slots): Array<string | null> => {
    if (kept.has(slot)) return choices(slot);
    const counts = new Map<string, number>();
    for (const piece of slots) {
      const set = piece ? bundle.gear.pieces[piece]?.set : null;
      if (set) counts.set(set, (counts.get(set) ?? 0) + 1);
    }
    const all = choices(slot) as string[];
    const out = new Set(all.slice(0, POOL_FREE));
    for (const [set, count] of [...counts].sort()) {
      if (count < 2) continue;
      for (const piece of all.filter((item) => bundle.gear.pieces[item]?.set === set).slice(0, POOL_SET)) out.add(piece);
    }
    return [...out].sort();
  };
  const starts = [...new Map([...joint].sort(better).map((item) => [item.sig, item])).values()].slice(0, REFINE_FROM);
  for (const start of starts) {
    let current = start;
    for (let sweep = 0; sweep < 6 && !spent(); sweep += 1) {
      const before = current.sig;
      const slots = (): Slots => current.build.gear.map((slot) => slot?.key ?? null);
      for (const weaponKey of topWeapons) {
        const scored = score(weaponKey, slots());
        if (scored && better(scored, current) < 0) current = scored;
      }
      for (const slot of [0, 1, 2, 3]) {
        for (const piece of pool(slot, slots())) {
          const next = slots();
          if (distinctKits && slot >= 2 && next[slot === 2 ? 3 : 2] === piece) continue;
          next[slot] = piece;
          const scored = score(current.build.weaponKey, next);
          if (scored && better(scored, current) < 0) current = scored;
        }
      }
      if (current.sig === before) break;
    }
  }

  // ---------------------------------------------------------------- the replay and the ranking
  const changesOf = (build: Build): BuildChange[] => {
    const changes: BuildChange[] = [];
    if (build.weaponKey !== base.weaponKey) changes.push({ slot: 'weapon', from: base.weaponKey, to: build.weaponKey });
    const slots = build.gear.map((slot) => slot?.key ?? null);
    for (const slot of [0, 1, 2, 3] as const) {
      if (slots[slot] !== baseSlots[slot]) changes.push({ slot, from: baseSlots[slot] ?? null, to: slots[slot] ?? null });
    }
    return changes;
  };
  /** The kits in the base build's slots where they are the same piece, so a swap of two kits is no change. */
  const aligned = (build: Build): Build => {
    const [a, b] = [build.gear[2] ?? null, build.gear[3] ?? null];
    if (kept.has(2) || kept.has(3)) return build;
    const keepsOrder = (a?.key === baseSlots[2] ? 1 : 0) + (b?.key === baseSlots[3] ? 1 : 0);
    const swaps = (b?.key === baseSlots[2] ? 1 : 0) + (a?.key === baseSlots[3] ? 1 : 0);
    if (swaps <= keepsOrder) return build;
    return { ...build, gear: [build.gear[0] ?? null, build.gear[1] ?? null, b, a] };
  };
  const setsOf = (build: Build): OptimizedBuild['sets'] => {
    const counts = new Map<string, number>();
    for (const slot of build.gear) {
      const set = slot ? bundle.gear.pieces[slot.key]?.set : null;
      if (set) counts.set(set, (counts.get(set) ?? 0) + 1);
    }
    return [...counts]
      .map(([name, count]) => ({ name, count, active: count >= 3 }))
      .sort((a, b) => b.count - a.count || (a.name < b.name ? -1 : 1));
  };
  const baseProblems = basePlayed ? problemSignature(basePlayed) : null;
  const totalsOf = (played: PlayedRotation): { total: number; own: number } => {
    let total = 0;
    let own = 0;
    for (const variant of played.variants) {
      total += variant.damage.total;
      own += variant.damage.byOperator.find((row) => row.key === key)?.damage ?? 0;
    }
    return { total, own };
  };
  const baseTotals = basePlayed ? totalsOf(basePlayed) : { total: baseScored.total, own: baseScored.own };
  const finish = (scored: Scored, played: PlayedRotation | null, isBaseline: boolean): OptimizedBuild => {
    const build = isBaseline ? base : aligned(scored.build);
    const totals = played ? totalsOf(played) : { total: scored.total, own: scored.own };
    const problems = played ? problemSignature(played) : null;
    return {
      build,
      damage: totals.total,
      operatorDamage: totals.own,
      fast: scored.total,
      delta: baseTotals.total > 0 ? totals.total / baseTotals.total - 1 : 0,
      changes: isBaseline ? [] : changesOf(build),
      sets: setsOf(build),
      problems: problems?.count ?? 0,
      problemsChanged: problems != null && baseProblems != null && problems.key !== baseProblems.key,
      timelineChanged: problems != null && baseProblems != null && problems.times !== baseProblems.times,
      isBaseline,
    };
  };
  const baseline = finish(baseScored, basePlayed, true);

  // One per family (weapon and active set), best first: the alternatives say more than five near-twins.
  const ranked = [...cache.values()].filter((item) => item.sig !== baseScored.sig).sort(better);
  const family = (item: Scored): string => `${item.build.weaponKey ?? '-'}|${setsOf(item.build).filter((set) => set.active).map((set) => set.name).join('+')}`;
  const verifyCount = Math.max(options.verify ?? 8, options.top ?? 5);
  const picked: Scored[] = [];
  const families = new Set<string>();
  for (const item of ranked) {
    if (picked.length >= verifyCount) break;
    const name = family(item);
    if (families.has(name)) continue;
    families.add(name);
    picked.push(item);
  }
  // Fill up with the next best when there are fewer families than places.
  for (const item of ranked) {
    if (picked.length >= verifyCount) break;
    if (!picked.includes(item)) picked.push(item);
  }
  // Replays can cost as much as the search on a long rotation: past the time budget (with 40 % grace)
  // only the first two are replayed, and candidates left unreplayed are dropped, not ranked by estimates.
  let verified = 0;
  const results: OptimizedBuild[] = [];
  for (const item of picked) {
    if (!rotation) {
      results.push(finish(item, null, false));
      continue;
    }
    if (verified >= 2 && budget.ms != null && now() - started > budget.ms * 1.4) {
      if (!stopped) {
        stopped = 'time';
        stoppedIn = 'replays';
      }
      break;
    }
    verified += 1;
    results.push(finish(item, replay(item.build), false));
  }
  results.push(baseline);
  const sigOf = (item: OptimizedBuild): string => signature(item.build.weaponKey, item.build.gear.map((slot) => slot?.key ?? null));
  results.sort((a, b) => {
    const scale = Math.max(Math.abs(a.damage), Math.abs(b.damage), 1);
    if (Math.abs(a.damage - b.damage) > scale * 1e-12) return b.damage - a.damage;
    if (a.isBaseline !== b.isBaseline) return a.isBaseline ? -1 : 1;
    return sigOf(a) < sigOf(b) ? -1 : sigOf(a) > sigOf(b) ? 1 : 0;
  });
  // Only what beats the baseline is a suggestion; when nothing does, the baseline itself leads.
  const winners = results.slice(0, results.findIndex((item) => item.isBaseline));
  const candidates = winners.length > 0 ? winners.slice(0, options.top ?? 5) : [baseline];

  const assumptions: OptimizeAssumption[] = [];
  if (!rotation) assumptions.push({ kind: 'proxy' });
  if (!filters.keepWeapon) {
    assumptions.push(rank != null ? { kind: 'weaponRank', rank } : { kind: 'weaponPotential', potential: weaponPotential }, { kind: 'weaponLevel', level: weaponLevel });
  }
  assumptions.push({ kind: 'gearTopTier' });
  if (basePlayed && basePlayed.variants.length > 1) assumptions.push({ kind: 'variantsSummed', count: basePlayed.variants.length });
  if (rotation) assumptions.push({ kind: 'fixedTimeline', verified });

  return {
    operator: key,
    mode: rotation ? 'rotation' : 'proxy',
    baseline,
    candidates,
    evaluated,
    verified,
    stoppedAtBudget: stopped,
    stoppedIn,
    space: { weapons: weapons.length, gloves: pieces.Gloves.length, armor: pieces.Armor.length, kits: pieces.Kit.length },
    assumptions,
  };
}
