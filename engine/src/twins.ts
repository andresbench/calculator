/**
 * Operators that are one character in the game.
 *
 * The player's character comes as two operator records that differ only in
 * gender (and a frame in the client's combo window). In a list for a person
 * they are one entry. Rotations and drafts may still name either key: this
 * module decides what a list shows, not what the engine can play, and which
 * roster entry an operator's build is read from.
 */

import type { Bundle, RosterEntry } from './bundle.js';

/**
 * Each group is one character. The first key is the one shown when the
 * account owns none of the group: the measurements were made on her.
 */
export const TWINS: ReadonlyArray<readonly string[]> = [['Endministrator (female)', 'Endministrator (male)']];

/**
 * Whether a list for a person shows this operator.
 *
 * A key outside every group always is. A twin is shown when the account owns
 * it; with none of the group owned, only the group's default is. Owning
 * several (one account cannot, but the stored roster accumulates) shows each
 * of them: hiding one of two records the player has would be a lie too.
 */
export function isListed(key: string, owned: ReadonlySet<string> = new Set()): boolean {
  const group = TWINS.find((keys) => keys.includes(key));
  if (!group) return true;
  const mine = group.filter((member) => owned.has(member));
  return mine.length > 0 ? mine.includes(key) : key === group[0];
}

/**
 * The entry for `key`, else the entry of a twin of it.
 *
 * Rotations name the character (`Endministrator` resolves to the group's
 * default), while a showcase holds the record the account has: an account
 * with the male one would otherwise play a starter build in every rotation.
 * The twins share skills and stats, so the other record's build is this
 * character's build. Own entry first; among twins, group order.
 */
export function twinEntry<T>(entries: Readonly<Record<string, T>> | null | undefined, key: string): T | undefined {
  if (!entries) return undefined;
  const own = entries[key];
  if (own !== undefined) return own;
  const group = TWINS.find((keys) => keys.includes(key));
  for (const member of group ?? []) {
    if (member !== key && entries[member] !== undefined) return entries[member];
  }
  return undefined;
}

/** The roster's entry for an operator, through its twin when the account owns the other record. */
export function rosterEntry(bundle: Bundle, key: string): RosterEntry | undefined {
  return twinEntry(bundle.roster?.operators, key);
}
