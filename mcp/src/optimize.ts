/**
 * The `optimize` tool: the best weapon and gear for one operator, searched by
 * the engine (`optimizeBuild`) in one call instead of a model calling
 * `damage` or `simulate` hundreds of times.
 *
 * The search is over every item in the data, not the player's inventory: an
 * Enka showcase lists only what is equipped. A UID gives the starting build
 * to compare with, and the output says so.
 */

import {
  analyse,
  optimizeBuild,
  parseRot,
  type Build,
  type Bundle,
  type OptimizeAssumption,
  type OptimizedBuild,
  type OptimizeResult,
} from '../../engine/src/index.js';

import { describeBuild, describeOrigin, onShowcase, resolveBuild, withShowcase, type BuildSpec, type ResolvedBuild, type Showcase } from './builds.js';
import { InputError, NameError, operatorName } from './names.js';
import { rotLink } from './share.js';
import { LIMITS, type Context } from './tools.js';

/** Gear slots as the tool names them, in the engine's slot order. */
export const GEAR_SLOTS = ['gloves', 'armor', 'kit1', 'kit2'] as const;

/**
 * The search's budget in one call. On the development machine endmin-core
 * ends by itself at ~400 evaluations in ~2 s; a 300-step rotation hits the
 * time cap, and with the replays (up to 1.4× the cap) took 6-7 s there. The
 * cap is measured where it runs. On the VPS (one EPYC vCPU) endmin-core got
 * 199 evaluations in 5 s, short of the full search, so the cap is 8 s: with
 * replays up to 1.4× it stays near 11 s, inside the server's 15 s limit.
 */
export const OPTIMIZE_BUDGET = { evaluations: 600, ms: 8000 };

export interface OptimizeArgs {
  operator: string;
  rot?: string | undefined;
  enemy?: string | undefined;
  dummy?: string | undefined;
  build?: BuildSpec | undefined;
  builds?: Record<string, BuildSpec> | undefined;
  max_weapon_rarity?: number | undefined;
  max_gear_rarity?: number | undefined;
  keep_weapon?: boolean | undefined;
  keep_gear?: Array<(typeof GEAR_SLOTS)[number]> | undefined;
  exclude?: string[] | undefined;
  weapon_rank?: number | undefined;
  weapon_potential?: number | undefined;
  distinct_kits?: boolean | undefined;
}

/** How a suggested weapon's component levels are taken: one level for all (`weapon_rank`), or a potential with a perfect essence. */
interface WeaponLevel {
  rank: number | null;
  potential: number;
}

const fmt = (value: number): string => Math.round(value).toLocaleString('en-US');
const signedPct = (value: number): string => `${value < 0 ? '-' : '+'}${Math.abs(value * 100).toFixed(1)} %`;
const SLOT_LABEL = ['gloves', 'armor', 'kit', 'kit'] as const;

/** A weapon, a gear piece or a whole set, by name. */
function excluded(context: Context, name: string): string {
  let first: Error | null = null;
  for (const kind of ['weapon', 'set', 'gear'] as const) {
    try {
      return context.names.resolve(kind, name);
    } catch (error) {
      if (!(error instanceof NameError)) throw error;
      first ??= error;
    }
  }
  throw new InputError(`exclude: "${name}" is not a weapon, a gear set or a gear piece the data knows. ${first?.message ?? ''}`.trim());
}

function assumptionLine(item: OptimizeAssumption, keepWeapon: boolean): string {
  switch (item.kind) {
    case 'proxy':
      return (
        'NO ROTATION: the objective is a PROXY, not rotation damage: one cast of each skill and one basic attack chain of this ' +
        'operator alone, bare sheet, no team buffs, triggered weapon and set effects NOT counted. Pass `rot` for real numbers.'
      );
    case 'weaponRank':
      return keepWeapon ? '' : `a weapon the starting build does not wield is taken with every component at skill level ${item.rank}/9 (\`weapon_rank\`)`;
    case 'weaponPotential':
      return keepWeapon
        ? ''
        : `a weapon the starting build does not wield is taken at potential ${item.potential} (${item.potential === 0 ? 'a single copy' : `${item.potential + 1} copies`}) ` +
            `with a perfect essence: stat components 9/9, the named weapon skill ${4 + item.potential}/9 (\`weapon_potential\` 0-5)`;
    case 'weaponLevel':
      return keepWeapon ? '' : `a weapon the starting build does not wield is taken at level ${item.level}`;
    case 'gearTopTier':
      return 'every suggested gear piece is at its top upgrade tier';
    case 'variantsSummed':
      return `the rotation has ${item.count} variants: the objective is their damage summed`;
    case 'fixedTimeline':
      return (
        "candidates were scored on the starting build's timeline (a build can change timing through Ultimate Gain or Stagger); " +
        `the best ${item.verified} were then replayed whole, and the numbers below are the replayed ones`
      );
  }
}

/**
 * Where the budget cut the search, in words: what it did not reach is what
 * the reader must not take the list for (issue #1: a cut before any gear
 * layout read like "no gear beats the starter set").
 */
function stopNote(result: OptimizeResult): string {
  const budget = result.stoppedAtBudget === 'time' ? 'TIME' : 'EVALUATION';
  switch (result.stoppedIn) {
    case 'replays':
      return `The search finished; the ${budget} BUDGET cut only the full replays, so fewer candidates are listed than usual.`;
    case 'descent':
      return `SEARCH STOPPED AT THE ${budget} BUDGET in its last step: every set was tried, the slot-by-slot polish of the best was cut short.`;
    case 'crossed':
      return `SEARCH STOPPED AT THE ${budget} BUDGET after trying every set: the best weapons were not all crossed with the best layouts, and nothing was polished slot by slot.`;
    case 'layouts':
      return `SEARCH STOPPED AT THE ${budget} BUDGET while trying the sets: some sets were never tried, so a missing set is NOT a verdict on it.`;
    case 'weapons':
    case 'pieces':
    default:
      return `SEARCH STOPPED AT THE ${budget} BUDGET BEFORE ANY GEAR LAYOUT WAS TRIED: only weapon changes are judged here, and "no better gear" is NOT a finding. Narrow the search (\`keep_weapon\`, \`max_gear_rarity\`, \`exclude\`) and call again.`;
  }
}

/** The build as the `simulate`/`damage` tools take it, to check the suggestion in full. */
function specFor(bundle: Bundle, build: Build, level: WeaponLevel, base: Build, given: BuildSpec | undefined): BuildSpec {
  const spec: BuildSpec = { ...given };
  if (build.weaponKey && build.weaponKey !== base.weaponKey) {
    spec.weapon = bundle.weapons[build.weaponKey]?.name ?? build.weaponKey;
    if (level.rank != null) spec.weapon_rank = level.rank;
    else spec.weapon_potential = level.potential;
  }
  spec.gear = build.gear.filter((slot): slot is { key: string; tier: number } => slot !== null).map((slot) => bundle.gear.pieces[slot.key]?.name ?? slot.key);
  return spec;
}

/**
 * What a build wields that the effects layer has no layout for: the weapon's
 * named skill and the sets whose bonus is on. The numbers leave these out
 * whole, so two weapons (or two sets) are then compared on their stats alone.
 * `analyse` already lists them (`weaponNoLayout`, `setNoLayout`); the same
 * entries head the "not counted" list of `simulate`.
 */
export function notModeled(bundle: Bundle, build: Build): { weapon: { name: string; skill: string } | null; sets: string[] } {
  const unaccounted = analyse(build, bundle, { enemyKey: null, tier: 0, staggered: false, crit: false, assume: {} })?.unaccounted ?? [];
  let weapon: { name: string; skill: string } | null = null;
  const sets: string[] = [];
  for (const message of unaccounted) {
    if (message.code === 'weaponNoLayout') weapon = { name: message.weapon, skill: message.component };
    else if (message.code === 'setNoLayout') sets.push(message.set);
  }
  return { weapon, sets };
}

function notModeledLines(bundle: Bundle, build: Build, indent: string): string[] {
  const { weapon, sets } = notModeled(bundle, build);
  return [
    ...(weapon ? [`${indent}Not modeled: ${weapon.name} skill (${weapon.skill}) — its effect is NOT in this number, so this weapon is compared on stats only`] : []),
    ...sets.map((set) => `${indent}Not modeled: ${set} set bonus — its effect is NOT in this number, so this set is compared on its pieces' stats only`),
  ];
}

function candidateBlock(
  bundle: Bundle,
  key: string,
  item: OptimizedBuild,
  index: number,
  result: OptimizeResult,
  start: { build: Build; spec: BuildSpec | undefined; level: WeaponLevel },
): string[] {
  const { mode, baseline } = result;
  const lines: string[] = [];
  const share = item.damage > 0 ? ` (${operatorName(bundle, key)} ${fmt(item.operatorDamage)}, ${((100 * item.operatorDamage) / item.damage).toFixed(0)} %)` : '';
  const what = mode === 'rotation' ? 'team damage' : 'proxy';
  lines.push(`${index}. ${item.isBaseline ? 'THE STARTING BUILD ITSELF — nothing found beats it' : signedPct(item.delta)} · ${what} ${fmt(item.damage)}${mode === 'rotation' ? share : ''}`);
  if (!item.isBaseline) {
    const change = item.changes.map((change) => {
      const label = change.slot === 'weapon' ? 'weapon' : SLOT_LABEL[change.slot];
      const name = (id: string | null) => (id == null ? 'nothing' : change.slot === 'weapon' ? (bundle.weapons[id]?.name ?? id) : id);
      return `${label} ${name(change.from)} → ${name(change.to)}`;
    });
    lines.push(`   Change: ${change.join('; ')}`);
  }
  const active = item.sets.filter((set) => set.active);
  lines.push(`   Set bonus: ${active.length > 0 ? active.map((set) => `${set.name} (${set.count} pieces)`).join(', ') : 'none (no set has 3 pieces)'}`);
  lines.push(`   Build: ${describeBuild(bundle, item.build)}`);
  lines.push(...notModeledLines(bundle, item.build, '   '));
  if (mode === 'rotation') {
    const notes: string[] = [];
    if (item.timelineChanged) notes.push('this build changes the timing of some steps (energy or stagger); the numbers are from the full replay');
    if (item.problemsChanged) notes.push(`its PROBLEMS differ from the starting build's: ${item.problems} (was ${baseline.problems}); check with simulate`);
    if (notes.length > 0) lines.push(`   Note: ${notes.join('; ')}`);
  }
  if (!item.isBaseline) lines.push(`   To check it in full: \`builds\` → ${JSON.stringify({ [operatorName(bundle, key)]: specFor(bundle, item.build, start.level, start.build, start.spec) })}`);
  return lines;
}

export function optimizeTool(context: Context, args: OptimizeArgs, showcase: Showcase | null): string {
  const { data, names } = context;
  const key = names.resolve('operator', args.operator);
  const bundle = withShowcase(data.bundle, showcase);
  const operator = bundle.operators[key]!;
  const enemyKey = args.enemy ? names.resolve('enemy', args.enemy) : null;
  const dummyClass = enemyKey ? null : (args.dummy ?? null);

  let rotation = null;
  if (args.rot !== undefined) {
    if (Buffer.byteLength(args.rot, 'utf8') > LIMITS.rotBytes) throw new InputError(`The rotation is over ${LIMITS.rotBytes / 1024} KB.`);
    rotation = parseRot(args.rot, data.aliases);
    if (rotation.steps.length === 0) throw new InputError('No steps in the rotation. Check it with simulate first, or omit `rot` for the proxy.');
    if (rotation.steps.length > LIMITS.steps) throw new InputError(`${rotation.steps.length} steps; the limit is ${LIMITS.steps}.`);
    const plays = rotation.team.includes(key) || rotation.steps.some((step) => step.actor === key);
    if (!plays) {
      const team = rotation.team.filter((member) => bundle.operators[member]).map((member) => operatorName(bundle, member));
      throw new InputError(`${operator.name} does not play in the rotation (team: ${team.join(', ') || 'none'}). Optimize someone in it, or omit \`rot\`.`);
    }
  }

  const start: ResolvedBuild = resolveBuild(data, names, key, args.build, showcase);
  const teamBuilds: Record<string, Build> = {};
  for (const [name, spec] of Object.entries(args.builds ?? {})) {
    const member = names.resolve('operator', name);
    if (member === key) continue;
    teamBuilds[member] = resolveBuild(data, names, member, spec, showcase).build;
  }
  const exclude = [...new Set((args.exclude ?? []).map((name) => excluded(context, name)))];
  const keepGear = [...new Set((args.keep_gear ?? []).map((slot) => GEAR_SLOTS.indexOf(slot)))].filter((slot) => slot >= 0);
  const level: WeaponLevel = { rank: args.weapon_rank ?? null, potential: args.weapon_potential ?? 0 };

  const result = optimizeBuild(bundle, {
    operator: key,
    rotation,
    enemyKey,
    dummyClass,
    base: start.build,
    builds: teamBuilds,
    filters: {
      ...(args.max_weapon_rarity !== undefined ? { maxWeaponRarity: args.max_weapon_rarity } : {}),
      ...(args.max_gear_rarity !== undefined ? { maxGearRarity: args.max_gear_rarity } : {}),
      keepWeapon: args.keep_weapon ?? false,
      keepGear,
      exclude,
      distinctKits: args.distinct_kits ?? false,
    },
    ...(level.rank != null ? { weaponRank: level.rank } : { weaponPotential: level.potential }),
    budget: { ...OPTIMIZE_BUDGET, now: () => performance.now() },
  });

  const out: string[] = [];
  const title = rotation ? `rotation "${rotation.title ?? 'untitled'}"` : 'PROXY (no rotation given)';
  out.push(`# Best weapon and gear for ${operator.name} — ${title}`);
  out.push(
    rotation
      ? `Objective: the WHOLE TEAM's expected damage over the rotation (a set or weapon can buff teammates, so the team total decides; ${operator.name}'s own share is shown too), ` +
          `against ${enemyKey ? bundle.enemies[enemyKey]!.name : dummyClass ? `the dummy with a typical ${dummyClass} stagger meter` : 'the dummy (DEF 100, no RES)'}.`
      : `Objective: a PROXY of ${operator.name}'s damage alone — not rotation damage. Pass \`rot\` to optimize for a real rotation.`,
  );
  if (operator.upcoming) out.push(`WARNING: ${operator.name} is not released yet; the data may change.`);
  out.push(
    `Searched over ALL items in the game data, not the player's inventory (an Enka showcase shows only equipped items): ` +
      `${result.space.weapons} ${operator.weaponType} weapons, ${result.space.gloves} gloves, ${result.space.armor} armor, ${result.space.kits} kits after the filters. ` +
      `Ask the user which items they own and pass the rest in \`exclude\`, or cap rarity, if it matters.`,
  );
  out.push(
    `Evaluated ${result.evaluated} builds${result.mode === 'rotation' ? `, replayed the best ${result.verified} with the full engine` : ''}.` +
      (result.stoppedAtBudget ? ` ${stopNote(result)}` : ''),
  );
  out.push('');
  out.push('## Starting build (what the deltas compare with)');
  out.push(`${describeOrigin(start, showcase)}${showcase && !onShowcase(showcase, key) ? ` (not on the showcase of UID ${showcase.uid})` : ''}.`);
  out.push(describeBuild(bundle, start.build));
  out.push(...notModeledLines(bundle, start.build, ''));
  out.push(
    result.mode === 'rotation'
      ? `Team damage ${fmt(result.baseline.damage)} (${operator.name} ${fmt(result.baseline.operatorDamage)}) · PROBLEMS: ${result.baseline.problems}`
      : `Proxy ${fmt(result.baseline.damage)}`,
  );
  if (result.mode === 'rotation' && result.baseline.problems > 0) {
    out.push('The rotation has problems with the starting build: run simulate and fix them first, or the search optimizes a broken rotation.');
  }
  out.push('');
  out.push(`## Best found (${result.candidates.length})`);
  result.candidates.forEach((item, index) => out.push(...candidateBlock(bundle, key, item, index + 1, result, { build: start.build, spec: args.build, level })));
  out.push('');
  out.push('## Assumptions');
  for (const item of result.assumptions) {
    const line = assumptionLine(item, args.keep_weapon ?? false);
    if (line) out.push(`- ${line}`);
  }
  const flagged = [start.build, ...result.candidates.map((item) => item.build)].some((build) => {
    const missing = notModeled(bundle, build);
    return missing.weapon != null || missing.sets.length > 0;
  });
  if (flagged) {
    out.push(
      '- a weapon or set marked "Not modeled" has no effect layout yet: it is compared on its stats only, so its place in the list is NOT a verdict on it, ' +
        'and its named effect may add more than the number shows',
    );
  }
  if (Object.keys(teamBuilds).length === 0 && rotation) out.push('- teammates play their showcase builds when a uid is given, else STARTER BUILDS (stand-ins)');
  out.push('- weapon potential (duplicates) is not part of a build and is not searched');
  out.push('');
  if (args.rot !== undefined) {
    out.push('## Open on the track');
    out.push(rotLink(args.rot));
    out.push("The link carries the rotation, not the builds: the site plays it with the visitor's own builds. Enter the suggested build in the build editor to see these numbers.");
  }
  return out.join('\n') + '\n';
}
