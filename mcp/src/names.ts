/**
 * Names in, keys out: operators, weapons, gear pieces, gear sets and enemies,
 * by English name, key, Russian name or alias.
 *
 * Operators resolve through the same alias map the `.rot` parser uses
 * (`buildAliases`), so a name `search` accepts is a name a rotation accepts.
 * A name that resolves to nothing is an error with the closest candidates,
 * never a silent guess.
 */

import { isListed, type Bundle } from '../../engine/src/index.js';

import { normaliseName, type Data } from './data.js';

export const KINDS = ['operator', 'weapon', 'gear', 'set', 'enemy'] as const;
export type Kind = (typeof KINDS)[number];

export interface Entry {
  kind: Kind;
  key: string;
  name: string;
  ru: string | null;
  /** Every spelling that resolves to it, normalised. */
  spellings: string[];
  /** Hidden from lists (the second Endministrator record), still resolvable. */
  hidden: boolean;
}

/** A problem with the caller's input: shown to them as is. */
export class InputError extends Error {}

export class NameError extends InputError {}

/** All names of one bundle, built once per `Data`. */
export class NameIndex {
  readonly entries: Entry[];

  constructor(private readonly data: Data) {
    this.entries = buildEntries(data);
  }

  /** The key for a name, or a `NameError` listing the closest candidates. */
  resolve(kind: Kind, query: string): string {
    const needle = normaliseName(query);
    if (kind === 'operator') {
      const key = this.data.aliases.get(needle);
      if (key) return key;
    }
    const pool = this.entries.filter((entry) => entry.kind === kind);
    const exact = pool.filter((entry) => entry.spellings.includes(needle));
    if (exact.length === 1) return exact[0]!.key;
    if (exact.length > 1) {
      const visible = exact.filter((entry) => !entry.hidden);
      if (visible.length === 1) return visible[0]!.key;
    }
    // A unique substring is still unambiguous: "Fieldwork Ember", "Rhodagn".
    const partial = needle.length >= 3 ? pool.filter((entry) => entry.spellings.some((spelling) => spelling.includes(needle))) : [];
    const visible = partial.filter((entry) => !entry.hidden);
    if (visible.length === 1) return visible[0]!.key;
    const candidates = this.closest(query, kind, 6).map((entry) => entry.key);
    const label = kind === 'set' ? 'gear set' : kind === 'gear' ? 'gear piece' : kind;
    throw new NameError(
      `Unknown ${label} "${query}".` +
        (candidates.length > 0 ? ` Did you mean: ${candidates.map((key) => `"${key}"`).join(', ')}?` : '') +
        ` Use the search tool with kind "${kind}" to list them.`,
    );
  }

  /** Ranked matches: exact, then prefix, then substring, then near spellings. */
  search(query: string, kind?: Kind, limit = 20): Entry[] {
    const needle = normaliseName(query);
    const pool = this.entries.filter((entry) => (!kind || entry.kind === kind) && !entry.hidden);
    if (needle === '') return pool.slice(0, limit);
    const scored: Array<{ entry: Entry; score: number }> = [];
    for (const entry of pool) {
      let best = Infinity;
      for (const spelling of entry.spellings) {
        let score: number;
        if (spelling === needle) score = 0;
        else if (spelling.startsWith(needle)) score = 1;
        else if (spelling.includes(needle)) score = 2;
        else {
          const distance = editDistance(needle, spelling.slice(0, needle.length + 2));
          score = distance <= Math.max(1, Math.floor(needle.length / 4)) ? 3 + distance : Infinity;
        }
        best = Math.min(best, score);
      }
      if (best < Infinity) scored.push({ entry, score: best });
    }
    scored.sort((a, b) => a.score - b.score || a.entry.name.localeCompare(b.entry.name));
    return scored.slice(0, limit).map((item) => item.entry);
  }

  /** Nearest names, for "did you mean": shared words first, then edit distance. */
  closest(query: string, kind: Kind, limit: number): Entry[] {
    const found = this.search(query, kind, limit);
    if (found.length > 0) return found;
    const needle = normaliseName(query);
    // A word matches by its stem, so one typo at the end still counts: "Rhodagnn" finds "Rhodagn".
    const stems = query
      .split(/[\s,.]+/)
      .map(normaliseName)
      .filter((word) => word.length >= 3)
      .map((word) => word.slice(0, Math.max(3, word.length - 2)));
    return this.entries
      .filter((entry) => entry.kind === kind && !entry.hidden)
      .map((entry) => ({
        entry,
        words: stems.filter((stem) => entry.spellings.some((spelling) => spelling.includes(stem))).length,
        distance: Math.min(...entry.spellings.map((spelling) => editDistance(needle, spelling))),
      }))
      .filter((item) => item.words > 0 || item.distance <= Math.max(3, needle.length / 2))
      .sort((a, b) => b.words - a.words || a.distance - b.distance)
      .slice(0, limit)
      .map((item) => item.entry);
  }
}

function buildEntries(data: Data): Entry[] {
  const { bundle, ru } = data;
  const entries: Entry[] = [];
  const add = (kind: Kind, key: string, name: string, ruName: string | null | undefined, extra: string[] = [], hidden = false): void => {
    const spellings = [...new Set([key, name, ...(ruName ? [ruName] : []), ...extra].map(normaliseName))];
    entries.push({ kind, key, name, ru: ruName ?? null, spellings, hidden });
  };

  const operatorAliases = new Map<string, string[]>();
  for (const [alias, key] of data.aliases) {
    const list = operatorAliases.get(key) ?? [];
    list.push(alias);
    operatorAliases.set(key, list);
  }
  for (const operator of sorted(bundle.operators)) {
    add('operator', operator.key, operator.name, ru?.operators[operator.key], operatorAliases.get(operator.key) ?? [], !isListed(operator.key));
  }
  for (const weapon of sorted(bundle.weapons)) add('weapon', weapon.key, weapon.name, ru?.weapons[weapon.key]);
  for (const piece of sorted(bundle.gear.pieces)) add('gear', piece.key, piece.name, ru?.gear[piece.key]);
  for (const set of sorted(bundle.gear.sets)) add('set', set.key, set.name, ru?.sets[set.key]);
  for (const enemy of sorted(bundle.enemies)) add('enemy', enemy.key, enemy.name, ru?.enemies[enemy.key]);
  return entries;
}

function sorted<T extends { key: string }>(record: Record<string, T>): T[] {
  return Object.values(record).sort((a, b) => a.key.localeCompare(b.key));
}

/** Levenshtein distance; names are short, so the plain table is fine. */
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      current[j] = Math.min(previous[j]! + 1, current[j - 1]! + 1, previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previous = current;
  }
  return previous[b.length]!;
}

/** The shown name of an operator: the bundle's English one. */
export function operatorName(bundle: Bundle, key: string): string {
  return bundle.operators[key]?.name ?? key;
}
