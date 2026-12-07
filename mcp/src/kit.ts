/**
 * What an operator's kit means for a rotation, read from the bundle's
 * `synergy`: who applies a term, who can open a combo, what the event words
 * stand for. Shared by the `operator` tool and the skill's reference
 * (`skill.ts`), so the two cannot tell a model different things.
 *
 * Nothing here parses wiki text: the terms, triggers and implications are
 * the pipeline's output (`synergy.py`, `export.py`), as the engine reads them.
 */

import type { Bundle, ComboTrigger, Operator, SkillType } from '../../engine/src/index.js';

import { operatorName } from './names.js';

export const SHORT: Record<SkillType, string> = { 'Basic Attack': 'BA', 'Battle Skill': 'BS', 'Combo Skill': 'CS', Ultimate: 'ULT' };

/** A trigger's event (`ComboTrigger.on`) in words. */
export const EVENTS: Record<string, string> = {
  FS: 'a Final Strike',
  'FS|FIN': 'a Final Strike or Finisher',
  CS: "another operator's combo skill dealing damage",
  STG: 'the enemy becoming Staggered or hitting a Stagger Node',
};

/** What the bundle says each term implies (Lift → Vulnerable), transitively. */
export function implied(bundle: Bundle, term: string): Set<string> {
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

/** Names of `key`'s skills that put `term` (or something implying it) on the target. */
export function skillsApplying(bundle: Bundle, key: string, term: string): string[] {
  const out = new Set<string>();
  for (const [applied, skills] of Object.entries(bundle.synergy?.applies?.[key] ?? {})) {
    if (implied(bundle, applied).has(term)) for (const skill of skills) out.add(skill);
  }
  return [...out];
}

/** Operators whose skills put `term` (or something implying it) on the target. */
export function providers(bundle: Bundle, term: string): string[] {
  return Object.keys(bundle.synergy?.applies ?? {}).filter((key) => skillsApplying(bundle, key, term).length > 0);
}

/** `BS`, `CS`, … for one of the operator's skills by name; `talent <name>`, `P<rank> <name>` for a talent or a potential; else the name (a move such as Bolt Rush). */
export function shortOf(operator: Operator, skillName: string): string {
  const skill = operator.skills.find((item) => item.name === skillName);
  if (skill) return SHORT[skill.type];
  if (operator.talents.some((talent) => talent.name === skillName)) return `talent ${skillName}`;
  const potential = operator.potentials.find((item) => item.title === skillName);
  return potential ? `P${potential.rank} ${skillName}` : skillName;
}

/**
 * Who can put each of a combo's trigger terms on the target.
 *
 * The operator's own skills count: the engine checks the target's state,
 * not who put it there, so Pogranichnik's battle skill (Breach consuming
 * Vulnerable) opens his own combo. The combo itself is left out: it cannot
 * open itself. Twins (the two Endministrator records) are one name.
 */
export function triggerSources(bundle: Bundle, key: string, trigger: ComboTrigger): Array<{ term: string; own: string[]; others: string[] }> {
  const operator = bundle.operators[key];
  return [...new Set(trigger.groups.flat())].map((term) => {
    const own = operator
      ? skillsApplying(bundle, key, term)
          .filter((skill) => skill !== trigger.skill)
          .map((skill) => shortOf(operator, skill))
      : [];
    const others = [
      ...new Set(
        providers(bundle, term)
          .filter((other) => other !== key)
          .map((other) => `${operatorName(bundle, other)}${bundle.operators[other]?.upcoming ? ' (not released)' : ''}`),
      ),
    ];
    return { term, own: [...new Set(own)], others };
  });
}

/** One term's sources in words: "Breach ← Pogranichnik's own BS; …". Past `many` others, their count instead of names. */
export function sourceLine(bundle: Bundle, key: string, source: { term: string; own: string[]; others: string[] }, many = Infinity): string {
  const parts: string[] = [];
  if (source.own.length > 0) parts.push(`${operatorName(bundle, key)}'s own ${source.own.join('/')}`);
  if (source.others.length > many) parts.push(`${source.others.length} other operators (see "applies" in their entries)`);
  else if (source.others.length > 0) parts.push(source.others.join(', '));
  return `${source.term} ← ${parts.length > 0 ? parts.join('; ') : 'no operator in the data applies it directly'}`;
}

/** The conditions of a trigger beyond its wiki sentence, in words. */
export function triggerNeeds(trigger: ComboTrigger): string[] {
  const needs: string[] = [];
  if (trigger.on) needs.push(`event: ${EVENTS[trigger.on] ?? trigger.on}`);
  for (const group of trigger.groups) {
    const terms = group.map((term) => `${term}${trigger.min?.[term] ? ` ×${trigger.min[term]}+` : ''}`);
    needs.push(group.length > 1 ? `one of ${terms.join(' / ')}` : terms[0]!);
  }
  if (trigger.consumed) needs.push('the moment those stacks are CONSUMED (presence alone does not open it)');
  if (trigger.orConsumed) needs.push('presence, or the moment it is consumed');
  if (trigger.absent?.length) needs.push(`target must NOT have ${trigger.absent.join(' or ')}`);
  if (trigger.while) needs.push(`only while ${trigger.while} is active`);
  if (trigger.own) needs.push(`own counter "${trigger.own}" (not tracked by the engine: the trigger is not checked)`);
  return needs;
}

/** Other operators' combos this operator's skills can open. */
export function opens(bundle: Bundle, key: string): string[] {
  const mine = new Set(Object.keys(bundle.synergy?.applies?.[key] ?? {}).flatMap((term) => [...implied(bundle, term)]));
  const out: string[] = [];
  for (const [other, trigger] of Object.entries(bundle.synergy?.comboTriggers ?? {})) {
    if (other === key || bundle.operators[other]?.upcoming) continue;
    const helps = trigger.groups.flat().filter((term) => mine.has(term));
    if (helps.length > 0) out.push(`${operatorName(bundle, other)} (${[...new Set(helps)].join(', ')})`);
  }
  return [...new Set(out)].sort();
}
