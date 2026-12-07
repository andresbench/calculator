/**
 * The two Endministrator records are one character in a list: the account's
 * own twin(s), else the female one. The keys are checked against the bundle,
 * so a rename on the data side fails here rather than silently showing both.
 */

import { readFileSync } from 'node:fs';

import { expect, it } from 'vitest';

import {
  TWINS,
  isListed,
  playRotation,
  readShowcase,
  rosterEntry,
  rosterPotential,
  showcaseBuild,
  teamFromRoster,
  twinEntry,
  type Bundle,
  type ShowcaseCharacter,
} from '../src/index.js';
import { describeWithBundle } from './support/bundle.js';

const FEMALE = 'Endministrator (female)';
const MALE = 'Endministrator (male)';

it('an account without a twin sees the default one, and everybody else is listed', () => {
  expect(isListed(FEMALE, new Set())).toBe(true);
  expect(isListed(MALE, new Set())).toBe(false);
  expect(isListed(FEMALE)).toBe(true);
  expect(isListed(MALE)).toBe(false);
  expect(isListed('Chen Qianyu', new Set())).toBe(true);
  // Owning somebody else changes nothing for the twins.
  expect(isListed(FEMALE, new Set(['Chen Qianyu']))).toBe(true);
  expect(isListed(MALE, new Set(['Chen Qianyu']))).toBe(false);
});

it('an account with the male sees only him; with the female, only her', () => {
  expect(isListed(MALE, new Set([MALE]))).toBe(true);
  expect(isListed(FEMALE, new Set([MALE]))).toBe(false);
  expect(isListed(FEMALE, new Set([FEMALE]))).toBe(true);
  expect(isListed(MALE, new Set([FEMALE]))).toBe(false);
});

it('a stored roster that accumulated both shows both', () => {
  expect(isListed(MALE, new Set([MALE, FEMALE]))).toBe(true);
  expect(isListed(FEMALE, new Set([MALE, FEMALE]))).toBe(true);
});

it('a roster read falls back to the twin the account owns, and only to a twin', () => {
  const male = { potential: 3 };
  const female = { potential: 1 };
  // Own entry first.
  expect(twinEntry({ [MALE]: male, [FEMALE]: female }, FEMALE)).toBe(female);
  expect(twinEntry({ [MALE]: male, [FEMALE]: female }, MALE)).toBe(male);
  // Only the other record owned: it stands in, both ways.
  expect(twinEntry({ [MALE]: male }, FEMALE)).toBe(male);
  expect(twinEntry({ [FEMALE]: female }, MALE)).toBe(female);
  // Nobody else gets a stand-in, and nothing comes from nothing.
  expect(twinEntry({ [MALE]: male }, 'Chen Qianyu')).toBeUndefined();
  expect(twinEntry({ 'Chen Qianyu': male }, FEMALE)).toBeUndefined();
  expect(twinEntry(undefined, FEMALE)).toBeUndefined();
  expect(twinEntry(null, MALE)).toBeUndefined();
});

describeWithBundle('twins in the bundle', (bundle) => {
  it('every key of a group is an operator of the bundle', () => {
    for (const group of TWINS) {
      for (const key of group) expect(bundle.operators[key], key).toBeDefined();
    }
  });

  it('the list holds each character once, whatever the account owns', () => {
    const keys = Object.keys(bundle.operators);
    const count = (owned: string[]) => keys.filter((key) => isListed(key, new Set(owned))).length;
    expect(count([])).toBe(keys.length - 1);
    expect(count([MALE])).toBe(keys.length - 1);
    expect(count([FEMALE])).toBe(keys.length - 1);
    expect(count([MALE, FEMALE])).toBe(keys.length);
  });
});

/** The male Endministrator's showcase as an Enka payload: the engine's own parity case for him. */
function maleShowcase(bundle: Bundle): Bundle {
  const fixture = JSON.parse(readFileSync(new URL('./fixtures/showcase-parity.json', import.meta.url), 'utf8')) as {
    cases: Array<{ operator: string | null; char: ShowcaseCharacter }>;
  };
  const chars = fixture.cases.filter((item) => item.operator === MALE || item.operator === 'Chen Qianyu').map((item) => item.char);
  const read = readShowcase({ uid: '100000000', playerInfo: { charData: chars } }, bundle);
  expect(Object.keys(read.entries).sort()).toEqual(['Chen Qianyu', MALE]);
  return { ...bundle, roster: { operators: read.entries, defaults: {} } };
}

describeWithBundle('an account with the male Endministrator', (bundle) => {
  const withMale = maleShowcase(bundle);
  const entry = withMale.roster!.operators[MALE]!;

  it('the roster entry of the default twin is his', () => {
    expect(rosterEntry(withMale, FEMALE)).toBe(entry);
    expect(rosterEntry(withMale, MALE)).toBe(entry);
    expect(rosterEntry(bundle, FEMALE)).toBeUndefined();
  });

  it('a rotation naming the Endministrator plays his showcase build, not a starter', () => {
    const build = showcaseBuild(FEMALE, withMale);
    // The operator the rotation names keeps playing; the build is his.
    expect(build.operatorKey).toBe(FEMALE);
    expect(build.level).toBe(entry.level);
    expect(build.skills).toEqual(entry.skills);
    expect(build.weaponKey).toBe(entry.weapon?.name ?? null);
    expect(build.provenance.skills).not.toBe('default');
    expect(rosterPotential(withMale)(FEMALE)).toBe(entry.potential);

    const team = teamFromRoster(withMale, [FEMALE], []);
    expect(team.get(FEMALE)?.skills).toEqual(entry.skills);
    expect(team.get(FEMALE)?.level).toBe(entry.level);
  });

  it('playRotation reads it through the alias, as the CLI and the MCP server do', () => {
    const played = playRotation(withMale, 'team: Chen Qianyu, Endministrator\nEndministrator: BS\nChen Qianyu: BS');
    expect(played.rotation.team).toEqual(['Chen Qianyu', FEMALE]);
    const build = played.buildOf(FEMALE);
    expect(build.operatorKey).toBe(FEMALE);
    expect(build.weaponKey).toBe(entry.weapon?.name ?? null);
    expect(build.skills).toEqual(entry.skills);
  });
});
