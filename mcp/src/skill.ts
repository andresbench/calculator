/**
 * The installable Agent Skill (`skills/andresbench/`): its reference files,
 * written from the bundle, and the archives the site serves.
 *
 * A chat model without the MCP server cannot run the engine and does not
 * know Endfield kits. The skill gives it the kits as text: for every
 * released operator the `.rot` name, the actions it has, costs, what each
 * skill applies and the combo trigger with who can provide it. Every number
 * and term comes from the bundle through the same helpers the `operator`
 * tool uses (`kit.ts`); nothing here reads wiki text a second time.
 *
 * `npm run skill` writes the files into `skills/andresbench/reference/`
 * (committed, so a clone has them); `test/skill.test.ts` fails when they
 * drift from the bundle. The site's build (`app/seo.ts`) writes the
 * archives from the bundle it ships, so the download never goes stale.
 */

import { deflateRawSync, crc32 } from 'node:zlib';

import {
  actionsFor,
  BREACH_DEBUFF,
  COMBO_ENERGY,
  ENERGY_PER_100_SP,
  INFLICTION_SECONDS,
  isListed,
  LINK_BONUS,
  MAX_STACKS,
  SP_CAP,
  SP_REGEN_PER_SECOND,
  statAt,
  type Bundle,
  type Operator,
  type Skill,
} from '../../engine/src/index.js';

import type { Data } from './data.js';
import { implied, SHORT, shortOf, sourceLine, triggerSources } from './kit.js';

/** The skill's name: its folder, and the `name:` in SKILL.md. */
export const SKILL_NAME = 'andresbench';

/** Reference files, by path inside the skill folder. */
export const REFERENCE_FILES = ['reference/operators.md', 'reference/mechanics.md'] as const;

const GENERATED = 'Generated from the Andre\'s Bench data bundle by `mcp/src/skill.ts` (`cd mcp && npm run skill`). Do not edit by hand.';

function attribution(bundle: Bundle): string {
  const source = bundle.source as { wiki?: string; license?: string; maxRevid?: number };
  return (
    `Game data: Endfield Talos Wiki (${source.wiki ?? 'endfield.wiki.gg'}), ${source.license ?? 'CC BY-SA 4.0'}, modified ` +
    `(parsed and annotated), wiki revisions up to ${source.maxRevid ?? '?'}; frame and timing data from the game client.`
  );
}

/** A number without trailing noise: 2.5, 15, 0.52. */
const num = (value: number): string => String(Number(value.toFixed(2)));

/** "16/15" for a value at skill level 9 and 12, one number when they agree. */
function at9and12(skill: Skill, label: string, sequence: number | null = null): string | null {
  const low = statAt(skill, label, 9, sequence);
  const high = statAt(skill, label, 12, sequence);
  if (low == null && high == null) return null;
  const show = (value: number | null): string => (value == null ? '?' : num(value));
  return low === high ? show(high) : `${show(low)}/${show(high)}`;
}

function clip(text: string, length: number): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= length) return flat;
  // Cut at the last sentence end that fits, else at a word.
  const cut = flat.slice(0, length);
  const sentence = cut.lastIndexOf('. ');
  if (sentence > length * 0.5) return cut.slice(0, sentence + 1);
  return `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

/** The skill's description without the trigger sentence and the section labels. */
function description(skill: Skill): string {
  const text = skill.text.replace(/\s+/g, ' ');
  const at = text.indexOf('SKILL DESCRIPTION:');
  return (at >= 0 ? text.slice(at + 'SKILL DESCRIPTION:'.length) : text.replace(/^COMBO TRIGGER:.*?\.\s/, '')).trim();
}

/** Short label of a skill's SP or energy row: "SP Recovery by Consuming 2 Vulnerability Stacks" stays, "(s)" goes. */
const rowLabel = (label: string): string => label.replace(/\s*\(s\)\s*$/i, '');

/** Facts of one skill: costs, gains, cooldown, durations. */
function skillFacts(skill: Skill): string[] {
  const facts: string[] = [];
  const spCost = skill.stats.find((row) => row.label === 'SP Cost');
  if (spCost) {
    facts.push(
      spCost.sequences && spCost.sequences.length > 1 && new Set(spCost.sequences.map((_, index) => at9and12(skill, 'SP Cost', index + 1))).size > 1
        ? `SP ${spCost.sequences.map((_, index) => at9and12(skill, 'SP Cost', index + 1)).join(' / ')} by stage`
        : `SP ${at9and12(skill, 'SP Cost', spCost.sequences ? 1 : null)}`,
    );
  }
  const cost = at9and12(skill, 'Ultimate Energy Cost');
  if (cost) facts.push(`energy ${cost}`);
  for (const row of skill.stats.filter((stat) => /cooldown/i.test(stat.label))) {
    facts.push(`${row.label === 'Cooldown' ? 'CD' : rowLabel(row.label)} ${at9and12(skill, row.label)} s`);
  }
  for (const row of skill.stats.filter((stat) => stat.unit === 'energy' && stat.label !== 'Ultimate Energy Cost')) {
    facts.push(`+${at9and12(skill, row.label)} energy${row.label === 'Ultimate Energy Gain' ? '' : ` (${rowLabel(row.label)})`}`);
  }
  const sp = skill.stats.filter((stat) => stat.unit === 'sp' && stat.label !== 'SP Cost');
  if (sp.length > 2) {
    // Pogranichnik's four "SP Recovery by Consuming N Vulnerability Stacks" rows: the range says enough.
    const values = sp.map((row) => statAt(skill, row.label, 12) ?? 0);
    const top = sp[values.indexOf(Math.max(...values))]!;
    facts.push(`SP back ${num(Math.min(...values))}–${num(Math.max(...values))} at lv 12 (most: ${rowLabel(top.label)})`);
  } else if (sp.length > 0) {
    facts.push(sp.map((row) => `${rowLabel(row.label)} ${at9and12(skill, row.label)}`).join(', '));
  }
  // Durations matter for planning where a cast opens a window: the ultimate's.
  if (skill.type === 'Ultimate') {
    for (const row of skill.stats.filter((stat) => stat.unit === 'sec' && !/cooldown/i.test(stat.label))) {
      facts.push(`${rowLabel(row.label)} ${at9and12(skill, row.label)} s`);
    }
  }
  return facts;
}

/** What a skill puts on the target, consumes or forces, in one clause. */
function skillEffects(bundle: Bundle, key: string, skill: Skill): string[] {
  const synergy = bundle.synergy;
  const pick = (table: Record<string, string[]> | undefined): string[] =>
    Object.entries(table ?? {})
      .filter(([, skills]) => skills.includes(skill.name))
      .map(([term]) => term);
  const out: string[] = [];
  const applies = pick(synergy?.applies?.[key]).map((term) => {
    const times = synergy?.repeats?.[key]?.[skill.name]?.[term];
    const follows = [...implied(bundle, term)].filter((item) => item !== term && item !== 'Physical Status' && item !== 'Arts Infliction' && item !== 'Arts Reaction');
    return `${term}${times && times > 1 ? ` ×${times}` : ''}${follows.length > 0 ? ` (→ ${follows.join(', ')})` : ''}`;
  });
  if (applies.length > 0) out.push(`applies ${applies.join(', ')}`);
  const consumes = pick(synergy?.consumes?.[key]);
  if (consumes.length > 0) out.push(`consumes ${consumes.join(', ')}`);
  const forced = pick(synergy?.forced?.[key]);
  if (forced.length > 0) out.push(`forces ${forced.join(', ')}`);
  if (synergy?.takesControl?.[key]?.includes(skill.name)) out.push('takes control');
  if (synergy?.deferred?.[key]?.[skill.name] === 'FS') out.push("its effects land with the controlled operator's next Final Strike");
  return out;
}

/** Rules from the rest of `synergy` that change how the operator is played. */
function operatorNotes(bundle: Bundle, operator: Operator): string[] {
  const key = operator.key;
  const synergy = bundle.synergy;
  const short = (name: string): string => shortOf(operator, name);
  const notes: string[] = [];
  for (const rule of synergy?.teamPosition?.[key] ?? []) notes.push(`Team slot: ${clip(rule.text, 170)}`);
  for (const [skill, stance] of Object.entries(synergy?.stances?.[key] ?? {})) {
    notes.push(`${short(skill)} enters ${stance.enters}${stance.replaces ? `, replacing ${stance.replaces}` : ''}.`);
  }
  for (const [skill, entry] of Object.entries(synergy?.perfect?.[key] ?? {})) {
    const token = `${short(skill)}${entry.sequence ?? ''}!`;
    notes.push(`\`${token}\` (pressed with perfect timing) adds ${entry.count} more Vulnerable stack. Write \`!\` only if the player says they hit it.`);
  }
  for (const [skill, entry] of Object.entries(synergy?.vulnerableStacks?.[key] ?? {})) {
    notes.push(`${skill} adds ${entry.count} Vulnerable after consuming ${entry.after}.`);
  }
  for (const [skill, entry] of Object.entries(synergy?.transforms?.[key] ?? {})) {
    const as = entry.as === 'Combo Skill' ? ', counts as a combo skill' : '';
    notes.push(`After ${short(skill)}, \`BS\` becomes ${entry.into} for a while${as}${entry.free ? ', costs no SP' : ''}.`);
  }
  for (const [skill, entry] of Object.entries(synergy?.charges?.[key] ?? {})) {
    notes.push(
      `${short(skill)} gives ${entry.points} ${entry.name}; each ${entry.on.join('/')} on the enemy${entry.combo ? ' or hit of the own combo' : ''} spends one (${entry.each}); the last one triggers ${entry.last}.`,
    );
  }
  const stock = synergy?.stocks?.[key];
  if (stock) notes.push(`${short(stock.gainedBy)} leaves a ${stock.name} (up to ${stock.max}); ${short(stock.spentBy)} spends them for more ${stock.makes}${stock.onMany?.length ? ` and, with several, ${stock.onMany.join(', ')}` : ''}.`);
  const own = synergy?.ownStacks?.[key];
  if (own) {
    notes.push(
      `Own stacks ${own.name} (max ${own.max}) from ${own.gains.map((gain) => short(gain.skill)).join(', ')}; at ${own.spentBy.at}, ${short(own.spentBy.skill)} spends them${own.spentBy.applies?.length ? ` and applies ${own.spentBy.applies.join(', ')}` : ''}.`,
    );
  }
  for (const [skill, entry] of Object.entries(synergy?.detonates?.[key] ?? {})) {
    notes.push(`${short(skill)} cast while the ${entry.name} of ${short(entry.skill)} is stuck sets it off at once.`);
  }
  const device = synergy?.devices?.[key];
  if (device) {
    const skill = short(device.skill);
    const holds = device.seconds === null ? '' : ` (${num(device.seconds)} s)`;
    const on = synergy?.comboTriggers?.[key]?.groups.flat().join('/');
    notes.push(
      `\`${skill}1\` sticks the ${device.name} on the enemy. While it is on${holds}, either \`${skill}2\` sets it off, or the combo does, opened by ${on} applied AFTER it was stuck: the enhanced explosion lands ${num(device.delay)} s later and no \`${skill}2\` is needed. The engine reads \`${skill}\` without a number as \`${skill}1\` or \`${skill}2\`.`,
    );
  }
  for (const [skill, entry] of Object.entries(synergy?.echoes?.[key] ?? {})) {
    notes.push(`${short(skill)} adds one stack of whichever of ${entry.elements.join('/')} Infliction already stands (${entry.min}+ stacks).`);
  }
  const after = synergy?.strikeAfter?.[key];
  if (after) notes.push(`From Elite ${after.elite} (${after.talent}): after ${short(after.skill)} applies ${after.term}, the next basic attack is a Final Strike.`);
  for (const skill of operator.skills) {
    if (skill.switch) notes.push(`${SHORT[skill.type]} has two phases: \`${SHORT[skill.type]}1\`, then \`${SHORT[skill.type]}2\` (${skill.switch.to})${skill.switch.window ? ` within ${num(skill.switch.window)} s` : ''}.`);
    if (skill.moves) notes.push(`${SHORT[skill.type]} is one press; the Vulnerable stacks it consumes decide how many slashes (up to ${skill.moves.max}). Do not write stages for it.`);
  }
  return notes;
}

/**
 * Words of a talent that changes what to press and when: resources, combos,
 * what goes on the enemy, control. A talent that only adds stats or damage
 * («ATK +8%») stays out: it changes the numbers, which the site counts, not
 * the order.
 */
const ROTATION_WORDS = /\b(SP|Ultimate Energy|cooldown|combo skill|Final Strike|Finisher|Infliction|Vulnerab\w*|Link|Lift|Knock Down|Crush|Breach|Solidification|Combustion|Corrosion|Electrification|Stagger|controlled|Team Position|consum\w+|stacks?)\b/i;

/** Talents that change how the operator is played (`ROTATION_WORDS`), not gear unlocks. */
function notableTalents(operator: Operator): string[] {
  const out: string[] = [];
  for (const talent of operator.talents) {
    const last = talent.levels[talent.levels.length - 1];
    if (!last) continue;
    const text = last.text.replace(/\s+/g, ' ').trim();
    if (!ROTATION_WORDS.test(text) || /equip gold quality gear/i.test(text)) continue;
    out.push(`${talent.name} (${last.condition}): ${clip(text, 125)}`);
  }
  return out;
}

function operatorEntry(data: Data, operator: Operator): string {
  const bundle = data.bundle;
  const key = operator.key;
  const ru = data.ru?.operators[key];
  const aliases = [...new Set([...(bundle.aliases[key] ?? bundle.aliases[operator.name] ?? []), ...(ru ? [ru] : [])])].filter((alias) => alias !== operator.name);
  const lines: string[] = [];
  lines.push(`## ${operator.name} — ${operator.rarity}★ ${operator.class} · ${operator.element} · ${operator.weaponType}${operator.upcoming ? ' · NOT RELEASED YET' : ''}`);
  const actions = actionsFor(operator).map((action) => action.token);
  lines.push(
    `Write \`${operator.name}\`${aliases.length > 0 ? ` (also: ${aliases.slice(0, 4).join(', ')})` : ''}. ` +
      (actions.length > 0 ? `Actions: ${actions.join(' ')}` : 'No skills in the data yet: do not write steps for this operator.'),
  );

  const seen = new Set<string>();
  for (const skill of operator.skills) {
    const short = SHORT[skill.type];
    // Arcane's second stance repeats the skills: name it once, and say so.
    const label = `${short}${skill.variant ? ` [${skill.variant}]` : ''}`;
    if (skill.type === 'Basic Attack') {
      if (seen.has(short)) continue;
      seen.add(short);
      const basic = bundle.sp?.basicAttack?.[key];
      const chain = new Set(skill.stats.filter((row) => row.hit?.part === 'chain').map((row) => row.hit!.sequence)).size;
      const fsSp = basic?.finalStrikeSp ?? bundle.sp?.finalStrike.known[key] ?? bundle.sp?.finalStrike.default;
      const facts = [
        chain > 0 ? `${chain}-sequence chain${basic?.sequenceSeconds ? ` ${num(basic.sequenceSeconds)} s` : ''}` : null,
        fsSp != null ? `FS +${num(fsSp)} SP` : null,
        skill.finalStrikeStagger ? `FS ${skill.finalStrikeStagger} Stagger` : null,
      ].filter((fact): fact is string => fact !== null);
      lines.push(`- **BA** ${skill.name}: ${facts.join(', ')}.`);
      continue;
    }
    const facts = skillFacts(skill);
    const effects = skillEffects(bundle, key, skill);
    const head = [facts.join(', '), effects.join('; ')].filter((part) => part !== '').join('; ');
    // A second stance repeats the description: its numbers are what differ.
    const repeat = seen.has(`${short}:${skill.name}`);
    seen.add(`${short}:${skill.name}`);
    const text = repeat ? '' : clip(description(skill), 105);
    lines.push(`- **${label}** ${skill.name}: ${head}${head && text ? '. ' : ''}${text}`.trimEnd());
    if (skill.type === 'Combo Skill') {
      const trigger = bundle.synergy?.comboTriggers?.[key];
      if (trigger && trigger.skill === skill.name && !seen.has(`trigger:${trigger.skill}`)) {
        seen.add(`trigger:${trigger.skill}`);
        lines.push(`  - Trigger: ${trigger.text}`);
        // The sentence says the rest; these are the readings it leaves open.
        if (trigger.consumed) lines.push('  - Opens at the moment those stacks are CONSUMED: their presence alone does not open it.');
        if (trigger.orConsumed) lines.push('  - Opens when it is applied, and again when it is consumed.');
        if (trigger.own) lines.push(`  - Waits on the operator's own ${trigger.own} count, which the engine does not track: the site does not check this trigger.`);
        const sources = triggerSources(bundle, key, trigger);
        if (sources.length > 0) lines.push(`  - From: ${sources.map((source) => sourceLine(bundle, key, source, 12)).join(' | ')}`);
      }
    }
  }
  for (const note of new Set(operatorNotes(bundle, operator))) lines.push(`- ${note}`);
  for (const talent of notableTalents(operator)) lines.push(`- Talent ${talent}`);
  return lines.join('\n');
}

/** Operators a person would look up: released, one Endministrator record; unreleased last, marked. */
export function skillOperators(bundle: Bundle): Operator[] {
  const all = Object.values(bundle.operators).filter((operator) => isListed(operator.key));
  const byName = (a: Operator, b: Operator): number => a.name.localeCompare(b.name);
  return [...all.filter((operator) => !operator.upcoming).sort(byName), ...all.filter((operator) => operator.upcoming).sort(byName)];
}

export function operatorsReference(data: Data): string {
  const bundle = data.bundle;
  const operators = skillOperators(bundle);
  const released = operators.filter((operator) => !operator.upcoming);
  const upcoming = operators.filter((operator) => operator.upcoming);
  const head = [
    '# Arknights: Endfield operators — kits for writing `.rot`',
    '',
    GENERATED,
    attribution(bundle),
    '',
    `${released.length} released operators, A to Z${upcoming.length > 0 ? `, then ${upcoming.length} not released yet (data may change)` : ''}: ` +
      released.map((operator) => operator.name).join(', ') +
      (upcoming.length > 0 ? `; not released: ${upcoming.map((operator) => operator.name).join(', ')}` : '') +
      '.',
    '',
    'How to read an entry:',
    '- `Write` — the name to put in `.rot`; the names after "also" are accepted too. `Actions` — the tokens this operator has;',
    '  `BS1 BS2 BS3` means a battle skill of three presses.',
    '- `a/b` — the value at skill level 9 / at level 12, one number when they agree. SP — battle skill cost;',
    '  energy — ultimate cost; CD — combo cooldown; `+10 energy` — ultimate energy the caster gains; hits — hits per cast.',
    '- `applies X (→ Y)` — X on the enemy, and Y follows from X (Lift → Vulnerable). `consumes` — spends those stacks.',
    '  `forces X` — applies the reaction X without consuming Infliction, at Status Level I. `takes control` — the caster',
    '  becomes the controlled operator.',
    '- `Trigger` — the wiki\'s condition for the combo: it cannot be pressed until something puts that on the enemy.',
    "  `From` — who in the data provides each term; the operator's own skills count (the engine checks the enemy's",
    '  state, not who put it there). A combo cannot open itself.',
    '- `Talent` — only talents that change how the operator is played; the highest level is shown.',
    '',
  ];
  return `${head.join('\n')}\n${operators.map((operator) => operatorEntry(data, operator)).join('\n\n')}\n`;
}

export function mechanicsReference(data: Data): string {
  const bundle = data.bundle;
  const glossary = (term: string): string => (bundle.glossary[term]?.description ?? '').replace(/\s+/g, ' ').trim();
  const comboReady = bundle.timings?.comboReady;
  const dodge = bundle.sp?.perfectDodge;
  const finisherSp = bundle.sp?.finisher?.default;
  const fs = Object.values(bundle.sp?.finalStrike.known ?? {});
  const breach = Object.entries(BREACH_DEBUFF)
    .map(([level, entry]) => `${level}: +${Math.round(entry.dmgTaken * 100)} % for ${entry.duration} s`)
    .join('; ');
  const lines = [
    '# Arknights: Endfield mechanics for rotations',
    '',
    GENERATED,
    attribution(bundle),
    'Each line is the wiki glossary, a constant of the Andre\'s Bench engine (tested against in-game measurements, published at',
    'https://github.com/andresbench/calculator/blob/main/docs/measurements.md), or marked ASSUMPTION.',
    '',
    '## SP (skill points)',
    `- The team shares one SP pool, capped at ${SP_CAP}: three bars of 100. It regenerates ${SP_REGEN_PER_SECOND} SP per second. The site starts a rotation with the pool full.`,
    '- A battle skill (BS) costs SP, usually 100 (see each operator\'s `SP`). Without enough SP the press waits for it.',
    `- The controlled operator's Final Strike (the last hit of the basic attack chain, \`FS\`) recovers SP: ${fs.length > 0 ? `${num(Math.min(...fs))}–${num(Math.max(...fs))}` : '?'} by operator (each entry's \`FS +N SP\`). \`BA\` alone stops before it and gives no Final Strike SP.`,
    `- A Finisher on a staggered enemy recovers ${finisherSp ?? '?'} SP. A perfect dodge recovers ${dodge?.sp ?? '?'} SP and pauses natural regen for ${dodge?.regenPause ?? '?'} s.`,
    `- ${glossary('SP Return')}`,
    '',
    '## Ultimate energy',
    `- A battle skill gives the WHOLE team ${ENERGY_PER_100_SP} energy per 100 SP spent (returned SP gives none).`,
    `- A combo skill gives only its caster energy: its \`+N energy\` row, ${COMBO_ENERGY} when the skill has none.`,
    '- `ULT` needs a full bar: the operator\'s `energy` value. `ultimates: charged` in `.rot` starts the fight with every bar full.',
    '- Ultimate Gain Efficiency (a stat) multiplies every gain.',
    '',
    '## Combo skills',
    '- A combo is pressed only after its trigger happened (each operator\'s `Trigger`), and only when it is off cooldown.',
    `- A trigger opens the combo for ${comboReady != null ? `${num(comboReady)} s (measured)` : 'a limited time'}; pressed later, the combo is gone. A trigger that comes while the combo is on cooldown opens nothing: put the trigger after the cooldown ends.`,
    '- Combos opened by the same event fire in the in-game Combo Skill Priority (`priority:` in `.rot`, else squad order). A combo opened by the hit of another combo is a chain, not simultaneous.',
    '- An operator\'s own battle skill or ultimate can open their own combo when it puts the trigger on the enemy (the engine checks the enemy\'s state).',
    '',
    '## Physical: Vulnerable, Lift, Knock Down, Crush, Breach',
    `- Vulnerable: ${glossary('Vulnerable')}`,
    `- Lift: ${glossary('Lift')}`,
    `- Knock Down: ${glossary('Knock Down')}`,
    `- Crush: ${glossary('Crush')}`,
    `- Breach: ${glossary('Breach')} Physical DMG taken by Status Level (stacks consumed) — ${breach}.`,
    `- Status Level: ${glossary('Status Level')}`,
    `- So a physical team stacks Vulnerable (Lift, Knock Down; up to ${MAX_STACKS}) before it spends them (Crush, Breach). A combo that needs Vulnerable opens on the first stack unless its trigger names a count.`,
    '',
    '## Arts: Infliction, Burst, Reaction',
    `- Arts Infliction: ${glossary('Arts Infliction')} It lasts ${INFLICTION_SECONDS} s; a new stack of the same element resets the timer.`,
    `- Arts Burst: ${glossary('Arts Burst')}`,
    `- Arts Reaction: ${glossary('Arts Reaction')} The element applied SECOND names the reaction; the standing stacks are consumed and give its Status Level.`,
    ...['Combustion', 'Electrification', 'Solidification', 'Corrosion', 'Shatter'].map((term) => `- ${term}: ${glossary(term)}`),
    '- A trigger asking for "Arts Infliction" is met by any element\'s Infliction. A "forced" reaction (see `forces` in an entry) consumes no Infliction and comes at Status Level I.',
    '- Inference, not data: two operators who need different reactions spend the same stacks, so decide which reaction the team builds.',
    '',
    '## Buffs and debuffs',
    `- Susceptible: ${glossary('Susceptible')}`,
    `- Amp: ${glossary('Amp')}`,
    `- Link: ${glossary('Link')} Bonus by Link stacks spent at once — BS ${LINK_BONUS.BS.map((value) => `+${Math.round(value * 100)} %`).join(' / ')}, ULT ${LINK_BONUS.ULT.map((value) => `+${Math.round(value * 100)} %`).join(' / ')}.`,
    `- Weaken: ${glossary('Weaken')}`,
    '',
    '## Stagger and control',
    `- Final Strike: ${glossary('Final Strike')}`,
    `- Stagger Node: ${glossary('Stagger Node')}`,
    '- A staggered enemy takes a Finisher (`FIN`). The site\'s dummy without a stagger meter is never staggered; "dummy: Boss" is.',
    '- `BA`, `FS`, `FIN`, `DIVE`, `DODGE` and `WAIT` are done by the controlled operator: another operator\'s basic attack is a switch. Skills of the others run alongside without a switch.',
    '',
    '## Timing in `.rot`',
    '- Steps are the order of presses, not times: each is pressed at the earliest moment the game allows (cooldown, SP, energy, the operator free).',
    '- Action durations and hit times come from the game client\'s frames. ASSUMPTION where frames are missing: a nominal 1 s, and the site lists verdicts that flip when it is halved or doubled.',
  ];
  return `${lines.join('\n')}\n`;
}

/** The reference files, by path inside the skill folder. */
export function referenceFiles(data: Data): Record<(typeof REFERENCE_FILES)[number], string> {
  return {
    'reference/operators.md': operatorsReference(data),
    'reference/mechanics.md': mechanicsReference(data),
  };
}

// ------------------------------------------------------------------ zip

/**
 * A ZIP archive: DEFLATE files, stored folder entries (names ending in
 * `/`), fixed timestamps (1980-01-01) so the same files give the same bytes.
 */
export function zip(files: Record<string, string | Uint8Array>): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  const DOS_TIME = 0;
  const DOS_DATE = (0 << 9) | (1 << 5) | 1;
  for (const [name, content] of Object.entries(files)) {
    // A name ending in "/" is a folder: stored, empty, with the directory attribute.
    const folder = name.endsWith('/');
    const raw = folder ? Buffer.alloc(0) : typeof content === 'string' ? Buffer.from(content, 'utf8') : Buffer.from(content);
    const method = folder ? 0 : 8;
    const packed = folder ? raw : deflateRawSync(raw, { level: 9 });
    const fileName = Buffer.from(name, 'utf8');
    const crc = crc32(raw) >>> 0;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version needed
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(method, 8); // 8 deflate, 0 stored
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(fileName.length, 26);
    local.writeUInt16LE(0, 28);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(0x031e, 4); // made by: Unix, 3.0
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(DOS_TIME, 12);
    central.writeUInt16LE(DOS_DATE, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(packed.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(fileName.length, 28);
    central.writeUInt16LE(0, 30); // extra
    central.writeUInt16LE(0, 32); // comment
    central.writeUInt16LE(0, 34); // disk
    central.writeUInt16LE(0, 36); // internal attributes
    central.writeUInt32LE(folder ? ((0o40755 << 16) | 0x10) >>> 0 : (0o100644 << 16) >>> 0, 38); // drwxr-xr-x / -rw-r--r--
    central.writeUInt32LE(offset, 42);
    locals.push(local, fileName, packed);
    centrals.push(central, fileName);
    offset += local.length + fileName.length + packed.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(Object.keys(files).length, 8);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);
  return Buffer.concat([...locals, directory, end]);
}

/**
 * The two archives the site serves, from SKILL.md and the current bundle.
 *
 * * `flat` — SKILL.md at the root, `reference/` beside it: what the Gemini
 *   app asks for ("a .zip file with SKILL.md in its main folder").
 * * `folder` — everything under `andresbench/`: claude.ai looks for
 *   `<skill-name>/SKILL.md` and does not recognise a SKILL.md at the root;
 *   unzipped into `~/.claude/skills/` it is also Claude Code's layout.
 */
export function skillArchives(data: Data, skillMd: string): { flat: Buffer; folder: Buffer } {
  const files: Record<string, string> = { 'SKILL.md': skillMd, 'reference/': '', ...referenceFiles(data) };
  const inFolder = { [`${SKILL_NAME}/`]: '', ...Object.fromEntries(Object.entries(files).map(([path, text]) => [`${SKILL_NAME}/${path}`, text])) };
  return { flat: zip(files), folder: zip(inFolder) };
}

