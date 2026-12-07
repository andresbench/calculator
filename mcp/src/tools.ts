/**
 * The tools' work: input in, text for a language model out.
 *
 * Pure and synchronous over a loaded `Data`: the Enka fetch happens before
 * (`server.ts`), and the result of it arrives here as a `Showcase`. That
 * keeps these functions runnable in a worker thread with a time limit, and
 * testable without a network.
 *
 * Everything numeric comes from the engine. Simulation goes through
 * `playRotation`, the walk `engine/sim.ts` prints; a build's damage through
 * `analyse`, the table behind the site's build editor.
 */

import {
  analyse,
  ENEMY_CLASSES,
  formatMessage,
  parseRot,
  playRotation,
  statAt,
  type Build,
  type Bundle,
  type Message,
  type Operator,
  type RotStep,
  type Skill,
  type SkillType,
  type StatRow,
} from '../../engine/src/index.js';

import { describeBuild, describeOrigin, onShowcase, resolveBuild, withShowcase, type BuildSpec, type ResolvedBuild, type Showcase } from './builds.js';
import type { Data } from './data.js';
import { InputError, NameIndex, operatorName, type Kind } from './names.js';
import { NOTATION } from './notation.js';
import { rotLink, textLink } from './share.js';

/** Caps for one call. The public HTTP mode relies on them; stdio keeps them too. */
export const LIMITS = {
  rotBytes: 20 * 1024,
  steps: 300,
};

/** A loaded bundle with its name index, built once per bundle version. */
export interface Context {
  data: Data;
  names: NameIndex;
}

const contexts = new WeakMap<Data, Context>();

export function contextFor(data: Data): Context {
  let context = contexts.get(data);
  if (!context) {
    context = { data, names: new NameIndex(data) };
    contexts.set(data, context);
  }
  return context;
}

const fmt = (value: number): string => Math.round(value).toLocaleString('en-US');
const pct = (value: number, digits = 0): string => `${(value * 100).toFixed(digits)} %`;
/** A bonus fraction with its sign: "+0.0 %", "-12.5 %". */
const signed = (value: number, digits = 0): string => `${value < 0 ? '-' : '+'}${Math.abs(value * 100).toFixed(digits)} %`;
const SHORT: Record<SkillType, string> = { 'Basic Attack': 'BA', 'Battle Skill': 'BS', 'Combo Skill': 'CS', Ultimate: 'ULT' };

function sayer(bundle: Bundle): (message: Message | undefined) => string {
  const context = { name: (key: string) => operatorName(bundle, key) };
  return (message) => (message ? formatMessage(message, context) : '(none)');
}

// ------------------------------------------------------------------ notation

export function notationTool(context: Context): string {
  const { data } = context;
  return `${NOTATION}\nData: bundle generated ${data.generatedAt}, wiki ${data.bundle.source.wiki}.\n`;
}

// ------------------------------------------------------------------ search

export function searchTool(context: Context, args: { query: string; kind?: Kind | undefined }): string {
  const { data, names } = context;
  // An empty query lists the whole kind; a real one gets the best few.
  const all = names.search(args.query, args.kind, Infinity);
  const found = all.slice(0, args.query.trim() === '' ? 300 : 25);
  if (found.length === 0) {
    return `Nothing matches "${args.query}"${args.kind ? ` among ${args.kind}s` : ''}. Try a shorter part of the name, or another kind.`;
  }
  const lines = found.map((entry) => {
    const ru = entry.ru && entry.ru !== entry.name ? ` (RU: ${entry.ru})` : '';
    return `- [${entry.kind}] ${entry.name}${ru} — key \`${entry.key}\`; ${oneLine(data.bundle, entry.kind, entry.key)}`;
  });
  const cut =
    all.length > found.length
      ? `${all.length} matches for "${args.query}", the first ${found.length} shown (${all.length - found.length} cut): give more of the name${args.kind ? '' : ' or a kind'} to narrow it:`
      : `${found.length} match${found.length === 1 ? '' : 'es'} for "${args.query}":`;
  return `${cut}\n${lines.join('\n')}\n`;
}

function oneLine(bundle: Bundle, kind: Kind, key: string): string {
  switch (kind) {
    case 'operator': {
      const operator = bundle.operators[key]!;
      return `${operator.rarity}★ ${operator.class}, ${operator.element}, ${operator.weaponType}${operator.upcoming ? ', NOT RELEASED YET' : ''}`;
    }
    case 'weapon': {
      const weapon = bundle.weapons[key]!;
      return `${weapon.rarity}★ ${weapon.type}${weapon.skillName ? `, skill "${weapon.skillName}"` : ''}`;
    }
    case 'gear': {
      const piece = bundle.gear.pieces[key]!;
      return `${piece.type}, lv ${piece.level}, ${piece.rarity}★${piece.set ? `, set ${piece.set}` : ', no set'}`;
    }
    case 'set': {
      const set = bundle.gear.sets[key]!;
      return `3-piece bonus: ${clip(set.text, 160)}`;
    }
    case 'enemy': {
      const enemy = bundle.enemies[key]!;
      const res = Object.entries(enemy.resistances)
        .filter(([, value]) => value !== 1)
        .map(([element, value]) => `${element} ${pct(1 - (value ?? 1))}`);
      return `${enemy.class} ${enemy.type}, Stagger HP ${enemy.stagger.hp}${res.length > 0 ? `, RES ${res.join(', ')}` : ', no RES'}`;
    }
  }
}

function clip(text: string, length: number): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length <= length ? flat : `${flat.slice(0, length - 1)}…`;
}

// ------------------------------------------------------------------ operator

/** What the bundle says each term implies (Lift → Vulnerable), transitively. */
function implied(bundle: Bundle, term: string): Set<string> {
  const out = new Set([term]);
  const queue = [term];
  while (queue.length > 0) {
    const next = queue.shift()!;
    for (const follows of bundle.synergy?.implications?.[next] ?? []) {
      if (!out.has(follows)) {
        out.add(follows);
        queue.push(follows);
      }
    }
  }
  return out;
}

/** Operators whose skills put `term` (or something implying it) on the target. */
function providers(bundle: Bundle, term: string): string[] {
  const out: string[] = [];
  for (const [key, applies] of Object.entries(bundle.synergy?.applies ?? {})) {
    if (Object.keys(applies).some((applied) => implied(bundle, applied).has(term))) out.push(key);
  }
  return out;
}

const EVENTS: Record<string, string> = {
  FS: 'a Final Strike',
  'FS|FIN': 'a Final Strike or Finisher',
  CS: "another operator's combo skill dealing damage",
  STG: 'the enemy becoming Staggered or hitting a Stagger Node',
};

/** A value at skill levels 9 and 12, one number when they agree. */
function at9and12(skill: Skill, label: string, unit = '', sequence: number | null = null): string | null {
  const low = statAt(skill, label, 9, sequence);
  const high = statAt(skill, label, 12, sequence);
  if (low == null && high == null) return null;
  const show = (value: number | null): string => `${value == null ? '?' : Number(value.toFixed(2))}${unit}`;
  return low === high ? show(high) : `${show(low)} at skill lv 9, ${show(high)} at lv 12`;
}

function skillBlock(bundle: Bundle, operator: Operator, skill: Skill): string {
  const key = operator.key;
  const short = SHORT[skill.type];
  const lines: string[] = [];
  const title = `### ${short} — ${skill.name}${skill.variant ? ` (stance: ${skill.variant})` : ''}`;
  lines.push(title);
  const facts: string[] = [];
  const spCost = skill.stats.find((row) => row.label === 'SP Cost');
  if (spCost) {
    facts.push(
      spCost.sequences
        ? `SP cost per stage ${spCost.sequences.map((_, index) => at9and12(skill, 'SP Cost', '', index + 1)).join(' / ')}`
        : `SP cost ${at9and12(skill, 'SP Cost')}`,
    );
  }
  const cost = at9and12(skill, 'Ultimate Energy Cost');
  if (cost) facts.push(`energy cost ${cost}`);
  for (const row of skill.stats.filter((stat) => /cooldown/i.test(stat.label))) facts.push(`${row.label.toLowerCase()} ${at9and12(skill, row.label, ' s')}`);
  for (const row of skill.stats.filter((stat) => stat.unit === 'energy' && stat.label !== 'Ultimate Energy Cost')) {
    facts.push(`${row.label} ${at9and12(skill, row.label)}${row.energy && row.energy.role !== 'base' ? ` (${row.energy.role})` : ''}`);
  }
  for (const row of skill.stats.filter((stat) => stat.unit === 'sp' && stat.label !== 'SP Cost')) {
    facts.push(`${row.label} ${at9and12(skill, row.label)}${row.sp ? ` (${row.sp.kind}${row.sp.when !== 'always' ? `, ${row.sp.when}` : ''})` : ''}`);
  }
  for (const row of skill.stats.filter((stat) => stat.unit === 'sec' && !/cooldown/i.test(stat.label))) {
    facts.push(`${row.label} ${at9and12(skill, row.label, ' s')}`);
  }
  const basic = bundle.sp?.basicAttack?.[key];
  if (skill.type === 'Basic Attack') {
    const chain = new Set(skill.stats.filter((row) => row.hit?.part === 'chain').map((row) => row.hit!.sequence)).size;
    if (chain > 0) facts.push(`chain of ${chain} sequences (BA = up to the Final Strike; FS = the last sequence)`);
    if (basic?.sequenceSeconds) facts.push(`chain ${basic.sequenceSeconds.toFixed(2)} s`);
    const fsSp = basic?.finalStrikeSp ?? bundle.sp?.finalStrike.known[key] ?? bundle.sp?.finalStrike.default;
    if (fsSp != null) facts.push(`Final Strike recovers ${fsSp} SP`);
    if (skill.finalStrikeStagger) facts.push(`Final Strike Stagger ${skill.finalStrikeStagger} as the controlled operator`);
  } else {
    const kind = short as 'BS' | 'CS' | 'ULT';
    const hits = basic?.skillHits?.[kind]?.length;
    const rows = skill.stats.filter((row) => row.hit && row.hit.role === 'hit');
    const fromRows = rows.reduce((sum, row) => sum + (row.hit!.count ?? 1), 0);
    if (hits) facts.push(`${hits} hit${hits === 1 ? '' : 's'} (client frames)`);
    else if (fromRows > 0) facts.push(`${fromRows} hit${fromRows === 1 ? '' : 's'} (from the skill rows)`);
    const window = basic?.skillWindows?.[kind];
    if (window) facts.push(`holds the buttons ${window.seconds.toFixed(2)} s`);
  }
  if (facts.length > 0) lines.push(facts.join(' · '));

  const damage = skill.stats.filter((row) => row.hit);
  if (damage.length > 0) {
    lines.push(`damage rows (lv 12): ${damage.map((row) => damageRow(row)).join('; ')}`);
  }

  const applies = Object.entries(bundle.synergy?.applies?.[key] ?? {})
    .filter(([, skills]) => skills.includes(skill.name))
    .map(([term]) => {
      const follows = [...implied(bundle, term)].filter((item) => item !== term);
      return follows.length > 0 ? `${term} (→ ${follows.join(', ')})` : term;
    });
  if (applies.length > 0) lines.push(`applies: ${applies.join(', ')}`);
  const consumes = Object.entries(bundle.synergy?.consumes?.[key] ?? {}).filter(([, skills]) => skills.includes(skill.name)).map(([term]) => term);
  if (consumes.length > 0) lines.push(`consumes: ${consumes.join(', ')}`);
  const forced = Object.entries(bundle.synergy?.forced?.[key] ?? {}).filter(([, skills]) => skills.includes(skill.name)).map(([term]) => term);
  if (forced.length > 0) lines.push(`forces: ${forced.join(', ')} (Status Level I, consumes no Infliction)`);
  if (bundle.synergy?.takesControl?.[key]?.includes(skill.name)) lines.push('takes control: the caster becomes the controlled operator');

  if (skill.type === 'Combo Skill') {
    const trigger = bundle.synergy?.comboTriggers?.[key];
    if (trigger && trigger.skill === skill.name) lines.push(...triggerLines(bundle, key, trigger));
  }
  lines.push(`text: ${clip(skill.text, 700)}`);
  return lines.join('\n');
}

function damageRow(row: StatRow): string {
  const value = row.values[row.values.length - 1] ?? 0;
  const count = row.hit?.count === undefined ? '' : row.hit.count === null ? ' ×?' : row.hit.count > 1 ? ` ×${row.hit.count}` : '';
  const role = row.hit?.role !== 'hit' ? ` [${row.hit?.role}${row.hit?.when ? `: ${row.hit.when}` : ''}]` : '';
  const seq = row.hit?.sequence != null ? ` (seq ${row.hit.sequence})` : '';
  return `${row.label} ${Math.round(value * 100)} %${count}${seq}${role}`;
}

function triggerLines(bundle: Bundle, key: string, trigger: NonNullable<Bundle['synergy']['comboTriggers'][string]>): string[] {
  const lines = [`COMBO TRIGGER: "${trigger.text}"`];
  const needs: string[] = [];
  if (trigger.on) needs.push(`event: ${EVENTS[trigger.on] ?? trigger.on}`);
  trigger.groups.forEach((group) => {
    const terms = group.map((term) => `${term}${trigger.min?.[term] ? ` ×${trigger.min[term]}+` : ''}`);
    needs.push(group.length > 1 ? `one of ${terms.join(' / ')}` : terms[0]!);
  });
  if (trigger.consumed) needs.push('the moment those stacks are CONSUMED (presence alone does not open it)');
  if (trigger.orConsumed) needs.push('presence, or the moment it is consumed');
  if (trigger.absent?.length) needs.push(`target must NOT have ${trigger.absent.join(' or ')}`);
  if (trigger.while) needs.push(`only while ${trigger.while} is active`);
  if (trigger.own) needs.push(`own counter "${trigger.own}" (not tracked by the engine: the trigger is not checked)`);
  if (needs.length > 0) lines.push(`trigger needs (all of): ${needs.join('; ')}`);
  const sources = trigger.groups.flat().map((term) => {
    const who = providers(bundle, term).filter((other) => other !== key).map((other) => operatorName(bundle, other));
    return `${term} ← ${who.length > 0 ? [...new Set(who)].join(', ') : 'no operator in the data applies it directly'}`;
  });
  if (sources.length > 0) lines.push(`who can provide it: ${sources.join(' | ')}`);
  return lines;
}

/** Other operators' combos this operator's skills can open. */
function opens(bundle: Bundle, key: string): string[] {
  const mine = new Set(Object.keys(bundle.synergy?.applies?.[key] ?? {}).flatMap((term) => [...implied(bundle, term)]));
  const out: string[] = [];
  for (const [other, trigger] of Object.entries(bundle.synergy?.comboTriggers ?? {})) {
    if (other === key || bundle.operators[other]?.upcoming) continue;
    const helps = trigger.groups.flat().filter((term) => mine.has(term));
    if (helps.length > 0) out.push(`${operatorName(bundle, other)} (${[...new Set(helps)].join(', ')})`);
  }
  return [...new Set(out)].sort();
}

export function operatorTool(context: Context, args: { name: string }): string {
  const { data, names } = context;
  const bundle = data.bundle;
  const key = names.resolve('operator', args.name);
  const operator = bundle.operators[key]!;
  const ru = data.ru?.operators[key];
  const aliases = [...new Set([...(bundle.aliases[key] ?? bundle.aliases[operator.name] ?? []), ...(ru ? [ru] : [])])];
  const out: string[] = [];
  out.push(`# ${operator.name}${ru ? ` (RU: ${ru})` : ''} — key \`${key}\``);
  out.push(
    `${operator.rarity}★ ${operator.class} · ${operator.element} · ${operator.weaponType} · ` +
      `main ${operator.mainAttribute ?? '?'}, secondary ${operator.subAttribute ?? '?'}` +
      (operator.upcoming ? ' · NOT RELEASED YET: data may change' : ''),
  );
  out.push(`In .rot write \`${operator.name}\`${aliases.length > 0 ? `; also accepted: ${aliases.slice(0, 8).join(', ')}` : ''}.`);
  if (!bundle.effects.covered.includes(key)) {
    out.push('NOTE: the engine has no effect layout for this operator yet; talents and potentials are NOT counted in damage.');
  }
  out.push('');
  out.push('## Skills (values at skill level 9 / 12 where they differ)');
  for (const skill of operator.skills) out.push(skillBlock(bundle, operator, skill), '');

  const rules = bundle.synergy?.teamPosition?.[key] ?? [];
  if (rules.length > 0) {
    out.push('## Team position rules');
    for (const rule of rules) out.push(`- ${clip(rule.text, 300)}`);
    out.push('');
  }
  const stances = Object.entries(bundle.synergy?.stances?.[key] ?? {});
  if (stances.length > 0) {
    out.push('## Stances');
    for (const [skill, stance] of stances) out.push(`- ${skill} enters ${stance.enters}${stance.replaces ? `, replacing ${stance.replaces}` : ''}`);
    out.push('');
  }
  const helps = opens(bundle, key);
  if (helps.length > 0) out.push(`## Combos this operator's skills can help open\n${helps.join(', ')}\n`);

  out.push('## Talents');
  for (const talent of operator.talents) {
    const last = talent.levels[talent.levels.length - 1];
    if (!last) continue;
    const tiers = talent.levels.length > 1 ? ` [${talent.levels.map((level) => level.condition).join(', ')}; highest shown]` : ` [${last.condition}]`;
    out.push(`- ${talent.name}${tiers}: ${clip(last.text, 300)}`);
  }
  out.push('', '## Potentials');
  for (const potential of operator.potentials) {
    out.push(`- P${potential.rank}${potential.title ? ` ${potential.title}` : ''}: ${clip(potential.text, 250)}`);
  }
  return out.join('\n') + '\n';
}

// ------------------------------------------------------------------ builds

export interface BuildArgs {
  uid?: string | undefined;
  builds?: Record<string, BuildSpec> | undefined;
}

function enemyArg(context: Context, enemy: string | undefined): string | null {
  return enemy ? context.names.resolve('enemy', enemy) : null;
}

function dummyArg(dummy: string | undefined): string | null {
  if (!dummy) return null;
  const found = ENEMY_CLASSES.find((name) => name.toLowerCase() === dummy.trim().toLowerCase());
  if (!found) throw new InputError(`Unknown dummy class "${dummy}": one of ${ENEMY_CLASSES.join(', ')}.`);
  return found;
}

function targetLine(bundle: Bundle, enemyKey: string | null, target: { name: string; staggerMeter: number | null; finisherMultiplier: number; finisherSp: number }): string {
  if (enemyKey) {
    const enemy = bundle.enemies[enemyKey]!;
    const res = Object.entries(enemy.resistances)
      .filter(([, value]) => value !== 1)
      .map(([element, value]) => `${element} ${pct(1 - (value ?? 1))}`);
    return (
      `Target: ${enemy.name} (${enemy.class}), DEF ${enemy.def[Math.min(5, enemy.def.length - 1)] ?? 100}, ` +
      `RES ${res.length > 0 ? res.join(', ') : 'none'}${enemy.resistanceConfidence !== 'confirmed' ? ` (resistances ${enemy.resistanceConfidence})` : ''}, ` +
      `Stagger HP ${target.staggerMeter}, Finisher ×${target.finisherMultiplier} and +${target.finisherSp} SP`
    );
  }
  return target.staggerMeter == null
    ? 'Target: dummy (DEF 100, no RES), no stagger meter: never staggered, a Finisher cannot be played'
    : `Target: ${target.name}: DEF 100, no RES, Stagger HP ${target.staggerMeter} (the most common among that class), Finisher ×${target.finisherMultiplier} and +${target.finisherSp} SP`;
}

// ------------------------------------------------------------------ simulate

export interface SimulateArgs extends BuildArgs {
  rot: string;
  enemy?: string | undefined;
  dummy?: string | undefined;
}

export function simulateTool(context: Context, args: SimulateArgs, showcase: Showcase | null): string {
  const { data, names } = context;
  if (Buffer.byteLength(args.rot, 'utf8') > LIMITS.rotBytes) {
    throw new InputError(`The rotation is over ${LIMITS.rotBytes / 1024} KB; split it into shorter rotations.`);
  }
  const enemyKey = enemyArg(context, args.enemy);
  const dummyClass = enemyKey ? null : dummyArg(args.dummy);
  const bundle = withShowcase(data.bundle, showcase);
  const say = sayer(bundle);
  const rotation = parseRot(args.rot, data.aliases);
  if (rotation.steps.length === 0) {
    throw new InputError(
      'No steps in the rotation. A step line is "Operator: ACTION > ACTION", e.g. "Chen Qianyu: BS > CS".' +
        (rotation.warnings.length > 0 ? ` Parser: ${rotation.warnings.map(say).join('; ')}.` : ' Call the notation tool for the format.'),
    );
  }
  if (rotation.steps.length > LIMITS.steps) {
    throw new InputError(`${rotation.steps.length} steps; the limit is ${LIMITS.steps}. Split the rotation.`);
  }

  const given: Record<string, ResolvedBuild> = {};
  const notes: string[] = [];
  for (const [name, spec] of Object.entries(args.builds ?? {})) {
    const key = names.resolve('operator', name);
    given[key] = resolveBuild(data, names, key, spec, showcase);
  }

  const played = playRotation(bundle, rotation, {
    enemyKey,
    dummyClass,
    builds: Object.fromEntries(Object.entries(given).map(([key, resolved]) => [key, resolved.build])),
  });

  const members = new Map<string, number>();
  for (const part of played.variants) for (const member of part.team.values()) if (!members.has(member.key)) members.set(member.key, member.slot ?? members.size + 1);
  for (const key of Object.keys(given)) {
    if (!members.has(key)) notes.push(`a build was given for ${operatorName(bundle, key)}, who is not in the rotation: ignored`);
  }

  const out: string[] = [];
  out.push(`# ${rotation.title ?? 'Rotation'} — simulated`);
  out.push(targetLine(bundle, enemyKey, played.target));
  const unreleased = [...members.keys()].filter((key) => bundle.operators[key]?.upcoming);
  if (unreleased.length > 0) {
    out.push(`WARNING: not released yet: ${unreleased.map((key) => operatorName(bundle, key)).join(', ')}. Their data may change, and these numbers with it.`);
  }
  const flags = [rotation.ultimatesCharged ? 'ultimates charged at the start' : null, rotation.unlimitedSp ? 'SP unlimited (a sketch: SP never runs short)' : null].filter(Boolean);
  if (flags.length > 0) out.push(`Settings: ${flags.join('; ')}`);
  out.push('');

  out.push('## Builds used (damage depends on them)');
  for (const [key, slot] of [...members].sort((a, b) => a[1] - b[1])) {
    const resolved = given[key] ?? resolveBuild(data, names, key, undefined, showcase);
    const unreleasedTag = bundle.operators[key]?.upcoming ? ' (NOT RELEASED YET)' : '';
    out.push(`- slot ${String(slot).padStart(2, '0')} ${operatorName(bundle, key)}${unreleasedTag}: ${describeOrigin(resolved, showcase)}. ${describeBuild(bundle, resolved.build)}`);
  }
  if (showcase) out.push(...showcaseNotes(bundle, showcase, [...members.keys()]));
  for (const note of notes) out.push(`- note: ${note}`);
  out.push('');

  const warnings = rotation.warnings.map((warning) => {
    if (warning.code === 'rotUnknownOperator' || warning.code === 'rotUnknownTeamMember') {
      const close = names
        .closest(warning.code === 'rotUnknownOperator' ? warning.actor : warning.name, 'operator', 3)
        .map((entry) => `"${entry.name}"`);
      return `${say(warning)}${close.length > 0 ? ` — did you mean ${close.join(', ')}?` : ''}`;
    }
    return say(warning);
  });
  if (warnings.length > 0) {
    out.push('## Parse warnings (fix these first)');
    for (const warning of warnings) out.push(`- ${warning}`);
    out.push('');
  }

  for (const part of played.variants) {
    const { result } = part.run;
    const { damage } = part;
    const problems = part.timeline.reduce((sum, row) => sum + row.problems.length, 0);
    out.push(`## Variant: ${part.variant ?? '(none)'}`);
    out.push(
      `${part.steps.length} steps · ${result.real.toFixed(1)} s · waiting ${result.waited.toFixed(1)} s ` +
        `(${((100 * result.waited) / Math.max(result.real, 0.001)).toFixed(0)} %) · ` +
        `controlled at start: ${result.controlled ? operatorName(bundle, result.controlled) : 'nobody'} · ` +
        `PROBLEMS: ${problems}` +
        // The count covers the timeline; a rotation that parsed with warnings is not clean, and must not read as such.
        (warnings.length > 0 ? ` · PARSE WARNINGS: ${warnings.length} (above)` : ''),
    );
    out.push(`Damage ${fmt(damage.total)} · DPS ${fmt(damage.dps)} (expected damage: crit averaged; DPS over the whole length, waits included)`);
    const shares = damage.byOperator.map(
      (row) => `${operatorName(bundle, row.key)} ${fmt(row.damage)} (${((100 * row.damage) / Math.max(damage.total, 1)).toFixed(0)} %)`,
    );
    if (shares.length > 0) out.push(`By operator: ${shares.join(', ')}`);
    out.push('', '### Timeline (t = when the press comes; SP after the step)');
    for (const row of part.timeline) {
      const step = row.step;
      const action = `${step.kind}${step.sequence ?? ''}${step.kind === 'WAIT' ? ` ${step.seconds ?? 0}s` : ''}${step.optional ? '~' : ''}${step.uncertain ? '?' : ''}${step.perfect ? '!' : ''}`;
      const who = step.actor ? operatorName(bundle, step.actor) : `${step.actorRaw} (unknown)`;
      let tail = '';
      if (row.problems.length > 0) tail = ` — PROBLEM: ${row.problems.map(say).join('; ')}`;
      else if (row.openedBy) tail = ` — opened by: ${say(row.openedBy)}`;
      if (row.applies) tail += ` — applies: ${say(row.applies)}`;
      out.push(`${step.index}. ${row.at.toFixed(1)} s · ${who} · ${action} · SP ${Math.floor(row.sp)}${tail} (line ${step.line})`);
    }
    out.push('');
    if (result.waits.length > 0) {
      out.push('### Waits (derived from cooldowns, SP and hit timing)');
      for (const wait of result.waits) out.push(`- step ${wait.step}: +${wait.seconds.toFixed(1)} s — ${wait.reason}`);
      out.push('');
    }
    if (part.fragile.length > 0) {
      out.push('### Verdicts that depend on an unmeasured action duration (they flip when durations are scaled)');
      for (const verdict of part.fragile) {
        out.push(`- ${verdictLabel(bundle, part.steps, verdict.key)}: ${verdict.passes.map((pass) => `×${pass.scale} → ${say(pass.verdict)}`).join('; ')}`);
      }
    } else {
      out.push('Every verdict survives scaling the unmeasured action durations ×0.5 and ×2.');
    }
    out.push('', `### Not counted in the damage (${damage.notCounted.length})`);
    if (damage.notCounted.length === 0) out.push('- nothing listed');
    for (const item of damage.notCounted) out.push(`- ${item.operator ? `${operatorName(bundle, item.operator)}: ` : ''}${say(item.message)}`);
    out.push('');
  }

  out.push('## Open on the track');
  out.push(rotLink(args.rot));
  const readable = textLink(args.rot);
  out.push(readable ? `Readable form: ${readable}` : 'Readable form: not available (the text contains "|").');
  // A dummy class with no stagger meter in the data plays as the plain dummy: nothing to pick.
  if (enemyKey || (dummyClass && played.target.staggerMeter != null)) {
    // The site opens a link on the plain dummy (Track.tsx); its target list is the select labelled "Enemy",
    // and these are its option labels (i18n/en.ts: track.dummyMeter, and "[class] name" for an enemy).
    const pick = enemyKey
      ? `"[${bundle.enemies[enemyKey]!.class}] ${bundle.enemies[enemyKey]!.name}"`
      : `"dummy: stagger meter of a typical ${dummyClass} (${played.target.staggerMeter})"`;
    out.push(`The link does not carry the target (the site opens it on the plain dummy): pick ${pick} in the target list on the site to see these numbers.`);
  }
  out.push(
    "The site replays the rotation with the builds stored in the visitor's own browser (their Enka import " +
      'or edits, else starter builds), so its numbers match these only for the same builds.',
  );
  return out.join('\n') + '\n';
}

const VERDICT_WORDS: Record<string, string> = { trigger: 'combo trigger', sp: 'SP', ownStacks: 'own stacks' };

/** A verdict key, "12:trigger" or "7:landsHere:Chen Qianyu", as "step 12 (Lifeng CS): combo trigger". */
function verdictLabel(bundle: Bundle, steps: RotStep[], key: string): string {
  const [index = '?', what = '', ...rest] = key.split(':');
  const step = steps.find((item) => String(item.index) === index);
  const press = step ? ` (${step.actor ? operatorName(bundle, step.actor) : step.actorRaw} ${step.kind}${step.sequence ?? ''})` : '';
  const words = VERDICT_WORDS[what] ?? what.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  const detail = rest.map((part) => (bundle.operators[part] ? operatorName(bundle, part) : part)).join(', ');
  return `step ${index}${press}: ${words}${detail ? ` [${detail}]` : ''}`;
}

function showcaseNotes(bundle: Bundle, showcase: Showcase, keys: string[]): string[] {
  const lines = [
    `- showcase UID ${showcase.uid}${showcase.nickname ? ` (${showcase.nickname})` : ''}: an Enka showcase lists ONLY the operators on display ` +
      `(${Object.keys(showcase.entries).map((key) => operatorName(bundle, key)).join(', ') || 'none'}); everyone else plays a starter build.`,
  ];
  const missing = keys.filter((key) => !onShowcase(showcase, key));
  if (missing.length > 0) lines.push(`- not on the showcase: ${missing.map((key) => operatorName(bundle, key)).join(', ')}`);
  if (showcase.unresolved.length > 0) lines.push(`- showcase items the data does not know (left empty): ${showcase.unresolved.join('; ')}`);
  if (showcase.unknown.length > 0) lines.push(`- ${showcase.unknown.length} showcase character(s) newer than the data: ignored`);
  return lines;
}

// ------------------------------------------------------------------ damage

export interface DamageArgs extends BuildArgs {
  operator: string;
  enemy?: string | undefined;
  build?: BuildSpec | undefined;
  staggered?: boolean | undefined;
}

export function damageTool(context: Context, args: DamageArgs, showcase: Showcase | null): string {
  const { data, names } = context;
  const key = names.resolve('operator', args.operator);
  const enemyKey = enemyArg(context, args.enemy);
  const bundle = withShowcase(data.bundle, showcase);
  const resolved = resolveBuild(data, names, key, args.build, showcase);
  const staggered = args.staggered ?? false;
  const analysis = analyse(resolved.build, bundle, { enemyKey, tier: 5, staggered, crit: false, assume: {} });
  if (!analysis) throw new InputError(`No data for ${args.operator}.`);
  const say = sayer(bundle);
  const operator = analysis.operator;
  const sheet = analysis.sheet;
  const rate = Math.min(1, Math.max(0, sheet.critRate));
  const out: string[] = [];
  out.push(`# ${operator.name} — damage per hit of one build`);
  out.push(`Build: ${describeOrigin(resolved, showcase)}. ${describeBuild(bundle, resolved.build)}`);
  if (showcase && !onShowcase(showcase, key)) out.push(`Not on the showcase of UID ${showcase.uid} (a showcase lists only displayed operators): starter build used.`);
  out.push(
    enemyKey
      ? targetLine(bundle, enemyKey, { name: enemyKey, staggerMeter: bundle.enemies[enemyKey]!.stagger.hp, finisherMultiplier: bundle.enemies[enemyKey]!.finisherMultiplier ?? 1, finisherSp: bundle.enemies[enemyKey]!.finisherSp ?? 0 })
      : 'Target: dummy (DEF 100, no RES)',
  );
  out.push(`Target staggered: ${staggered ? 'yes (+30 % Staggered bonus; finisher rows at the enemy\'s Finisher multiplier)' : 'no'}. No team buffs, no stacks assumed: the bare sheet.`);
  out.push(
    `Sheet: ATK ${fmt(sheet.attack)} · crit rate ${pct(sheet.critRate, 1)} · crit DMG ${pct(sheet.critDmg, 1)} · ` +
      `Arts Intensity ${fmt(sheet.artsIntensity)} · Ultimate Gain ${signed(sheet.ultGainEfficiency, 1)} · Stagger Efficiency ${signed(sheet.staggerEfficiency, 1)}`,
  );
  const sets = analysis.sets.filter((set) => set.active).map((set) => `${set.name} (${set.count} pieces)`);
  if (sets.length > 0) out.push(`Set bonus on: ${sets.join(', ')}`);
  out.push('', '## Rows (per hit; expected = non-crit × (1 + crit rate × crit DMG))');
  const perCast = new Map<SkillType, { total: number; unknown: boolean }>();
  for (const row of analysis.skills) {
    const skill = operator.skills.find((item) => item.type === row.type && item.name === row.name);
    const stat = skill?.stats.find((item) => item.label === row.label);
    const role = stat?.hit?.role ?? 'hit';
    const expected = row.result.damage * (1 + rate * row.critDmg);
    const boost = row.skillMultiplier !== 1 ? ` ×${row.skillMultiplier.toFixed(2)} from ${row.multiplierFrom.map((from) => from.source).join(', ')}` : '';
    const count = row.count == null ? '×?' : `×${row.count}`;
    const note = role !== 'hit' ? ` [${role}${stat?.hit?.when ? `: ${stat.hit.when}` : ''}: not in the per-cast sum]` : '';
    out.push(
      `- ${SHORT[row.type]} ${row.name} · ${row.label}: ${Math.round(row.multiplier * 100)} %${boost} ${count} → ` +
        `${fmt(row.result.damage)} non-crit, ${fmt(row.result.damage * (1 + row.critDmg))} crit, ${fmt(expected)} expected${note}`,
    );
    if (role === 'hit' && stat?.hit?.part !== 'dive' && stat?.hit?.part !== 'finisher') {
      const entry = perCast.get(row.type) ?? { total: 0, unknown: false };
      if (row.count == null) entry.unknown = true;
      else entry.total += expected * row.count;
      perCast.set(row.type, entry);
    }
  }
  out.push('', '## Per cast (expected; plain hits only, dive and finisher rows apart)');
  for (const [type, entry] of perCast) {
    out.push(`- ${SHORT[type]}: ${fmt(entry.total)}${entry.unknown ? ' + rows with an unknown hit count' : ''}${type === 'Basic Attack' ? ' (the whole chain, Final Strike included)' : ''}`);
  }
  const dynamic = analysis.effects.dynamic.map(({ effect, apply }) => `${effect.source.name} — ${apply.stat} ${apply.rawValue}${apply.trigger ? ` on "${apply.trigger}"` : ''}`);
  if (dynamic.length > 0) {
    out.push('', '## Triggered effects NOT in these numbers (the track counts them in simulate)');
    for (const line of [...new Set(dynamic)]) out.push(`- ${line}`);
  }
  const caveats = [...analysis.unaccounted.map(say), ...sheet.warnings.map(say)];
  out.push('', `## Not counted (${caveats.length})`);
  if (caveats.length === 0) out.push('- nothing listed');
  for (const line of caveats) out.push(`- ${line}`);
  return out.join('\n') + '\n';
}

/** For tests and the server: the build a resolved spec gives, without the text. */
export function buildFor(context: Context, operator: string, spec: BuildSpec | undefined, showcase: Showcase | null): Build {
  const key = context.names.resolve('operator', operator);
  return resolveBuild(context.data, context.names, key, spec, showcase).build;
}
