/**
 * "Copy for AI": what the site pastes into a chat is what the tools read back.
 *
 * The block is written by the engine (`forAiTeamText`) from the builds the
 * track plays; here an assistant's side is played: the JSON in the block goes
 * through the server's schema and into `simulate` / `damage`, and the numbers
 * and labels come out as the site's.
 */

import { expect, it } from 'vitest';
import { z } from 'zod';

import {
  analyse,
  buildToSpec,
  forAiBuildText,
  forAiTeamText,
  gearTierCount,
  playRotation,
  showcaseBuild,
  starterBuild,
  type Build,
  type BuildSpec,
} from '../../engine/src/index.js';
import { readShowcaseFor, withShowcase } from '../src/builds.js';
import { execute } from '../src/runner.js';
import { buildSpec } from '../src/server.js';
import { damageTool, simulateTool } from '../src/tools.js';

import { describeWithData, ENDMIN_CORE, showcasePayload } from './support.js';

const fmt = (value: number): string => Math.round(value).toLocaleString('en-US');

/** The JSON object of a pasted block, as an assistant would lift it out. */
function buildsOf(block: string): Record<string, unknown> {
  return JSON.parse(/```json\n([\s\S]*?)\n```/.exec(block)![1]!) as Record<string, unknown>;
}

describeWithData('Copy for AI', ({ data, names }) => {
  const context = { data, names };
  const bundle = data.bundle;
  const TEAM = ['Lifeng', 'Chen Qianyu', 'Pogranichnik', 'Endministrator (female)'];

  /** What the site plays: a roster from a showcase, and one operator edited on top of it. */
  function site() {
    const showcase = readShowcaseFor(bundle, '123456789', showcasePayload(['Chen Qianyu', 'Lifeng']));
    const played = withShowcase(bundle, showcase);
    const chen = showcaseBuild('Chen Qianyu', played);
    const tiered = chen.gear.findIndex((slot) => slot && gearTierCount(bundle.gear.pieces[slot.key]!) > 1);
    expect(tiered, 'a piece with upgrade tiers on the showcase').toBeGreaterThanOrEqual(0);
    // A variant the player edited: potential and skills by hand, a gear piece one tier down.
    const edited: Build = {
      ...chen,
      potential: 5,
      skills: { basic: 12, battle: 12, combo: 12, ultimate: 12 },
      gear: chen.gear.map((slot, at) => (at === tiered && slot ? { ...slot, tier: slot.tier - 1 } : slot)),
      provenance: { ...chen.provenance, potential: 'manual', skills: 'manual' },
    };
    const builds: Build[] = TEAM.map((key) => (key === 'Chen Qianyu' ? edited : showcaseBuild(key, played)));
    return { played, builds };
  }

  it('the pasted builds pass the server schema, for every operator the site can write', () => {
    const schema = z.record(z.string(), buildSpec);
    for (const operator of Object.values(bundle.operators)) {
      const spec = buildToSpec(starterBuild(operator.key, bundle), bundle);
      const parsed = schema.safeParse(JSON.parse(JSON.stringify({ [operator.key]: spec })));
      expect(parsed.success, `${operator.key}: ${parsed.success ? '' : parsed.error.message}`).toBe(true);
      // The key the site writes is one the tools resolve to the same operator.
      expect(names.resolve('operator', operator.key)).toBe(operator.key);
    }
  });

  it('every gear and weapon name the site writes resolves, fuzzy index included, to its own piece', () => {
    for (const piece of Object.values(bundle.gear.pieces)) expect(names.resolve('gear', piece.name), piece.name).toBe(piece.key);
    for (const weapon of Object.values(bundle.weapons)) expect(names.resolve('weapon', weapon.name), weapon.name).toBe(weapon.key);
  });

  it('simulate on the pasted block gives the numbers the track gives, and calls them copied from the site', () => {
    const { played, builds } = site();
    const block = forAiTeamText({ rot: ENDMIN_CORE, link: 'https://andresbench.moe/#track?rot=x', builds, bundle: played });
    const pasted = buildsOf(block);
    expect(Object.keys(pasted)).toEqual(TEAM);

    // What the site's track plays: the roster bundle, these builds.
    const track = playRotation(played, ENDMIN_CORE, { builds: Object.fromEntries(builds.map((build) => [build.operatorKey, build])) });
    const total = track.variants[0]!.damage.total;
    expect(total).toBeGreaterThan(0);

    const parsed = z.record(z.string(), buildSpec).parse(pasted);
    const text = simulateTool(context, { rot: ENDMIN_CORE, builds: parsed as Record<string, BuildSpec> }, null);
    expect(text).toContain(`Damage ${fmt(total)} · `);
    for (const key of TEAM) expect(text).toMatch(new RegExp(`slot \\d\\d ${bundle.operators[key]!.name.replace(/[()]/g, '\\$&')}: given \\(copied from the site\\)`));
    // Nothing is called a stand-in, and nothing is assumed that the site gave.
    expect(text).not.toContain('STARTER BUILD');
    expect(text).not.toContain('the rest (');
    expect(text).not.toContain('assumed: weapon_rank');
    expect(text).not.toContain('assumed: gear upgrade tier');
    // Pogranichnik is not on the showcase: all of his build is the site's starter, and the label says so.
    const line = text.split('\n').find((item) => item.includes('Pogranichnik: given'))!;
    expect(line).toContain("nothing the player set, only the site's own defaults");
    // Chen is: what the showcase reported is given, the elite it does not report stays a default.
    expect(text.split('\n').find((item) => item.includes('Chen Qianyu: given'))!).toContain('defaults on the site, not facts: elite');
    // The edited armor tier is said where it is below the top.
    const chenLine = text.split('\n').find((item) => item.includes('Chen Qianyu: given'))!;
    expect(chenLine).toMatch(/\(tier \d\/4\)/);
    expect(chenLine).toContain(`lv ${builds.find((build) => build.operatorKey === 'Chen Qianyu')!.level} · E4 · P5`);
    expect(text).not.toContain('Builds used (damage depends on them)\n- starter');
  });

  it('the same block through the runner: schema-valid JSON in, text out', () => {
    const { played, builds } = site();
    const pasted = buildsOf(forAiTeamText({ rot: ENDMIN_CORE, link: 'l', builds, bundle: played }));
    const outcome = execute(data, { tool: 'simulate', args: { rot: ENDMIN_CORE, builds: pasted }, showcase: null });
    expect(outcome.ok).toBe(true);
  });

  it('over a UID the whole spec still wins: the showcase leaves nothing behind in the build', () => {
    const { played, builds } = site();
    const showcase = readShowcaseFor(bundle, '123456789', showcasePayload(['Chen Qianyu', 'Lifeng']));
    const pasted = buildsOf(forAiTeamText({ rot: ENDMIN_CORE, link: 'l', builds, bundle: played })) as Record<string, BuildSpec>;
    const withUid = simulateTool(context, { rot: ENDMIN_CORE, builds: pasted }, showcase);
    const without = simulateTool(context, { rot: ENDMIN_CORE, builds: pasted }, null);
    // The damage line is the same: the showcase's talent nodes and weapon levels did not leak into a copied build.
    expect(withUid.match(/Damage ([\d,]+)/)![1]).toBe(without.match(/Damage ([\d,]+)/)![1]);
  });

  it('a spec missing something is still labelled by what it gave, with the rest from the starter', () => {
    const { played, builds } = site();
    const pasted = buildsOf(forAiTeamText({ rot: ENDMIN_CORE, link: 'l', builds, bundle: played })) as Record<string, BuildSpec>;
    const { weapon_columns: _columns, ...partial } = pasted['Chen Qianyu']!;
    const text = simulateTool(context, { rot: ENDMIN_CORE, builds: { 'Chen Qianyu': partial } }, null);
    expect(text).toMatch(/Chen Qianyu: given: .*; the rest \(.*\) from the starter build/);
    expect(text).not.toMatch(/Chen Qianyu: given \(copied from the site\)/);
  });

  it('a component whose skill level the site did not know is named, not filled in', () => {
    const chen = starterBuild('Chen Qianyu', bundle);
    const weapon = bundle.weapons[chen.weaponKey!]!;
    const component = weapon.components.find((item) => item.valuesByRank[0]?.length)!.key;
    // Columns the site has no Essence for: one level unknown.
    const unknown: Build = { ...chen, weaponColumns: { ...chen.weaponColumns, [component]: null } };
    const spec = buildToSpec(unknown, bundle);
    expect(spec.weapon_columns![component]).toBeNull();
    const text = damageTool(context, { operator: 'Chen', build: JSON.parse(JSON.stringify(spec)) as BuildSpec }, null);
    expect(text).toContain('given (copied from the site)');
    expect(text).toContain(`not known: ${weapon.name}: skill level of ${component} not known`);
  });

  it('one operator: damage on the pasted entry equals the editor\'s table', () => {
    const { played, builds } = site();
    const chen = builds.find((build) => build.operatorKey === 'Chen Qianyu')!;
    const pasted = buildsOf(forAiBuildText({ build: chen, bundle: played })) as Record<string, BuildSpec>;
    expect(Object.keys(pasted)).toEqual(['Chen Qianyu']);
    const text = damageTool(context, { operator: 'Chen Qianyu', build: pasted['Chen Qianyu']! }, null);
    // The sheet line is the editor's: the same ATK, from the same build.
    const sheet = analyse(chen, played, { enemyKey: null, tier: 5, staggered: false, crit: false, assume: {} })!.sheet;
    expect(text).toContain(`Sheet: ATK ${fmt(sheet.attack)} · crit rate ${(sheet.critRate * 100).toFixed(1)} %`);
    expect(text).toContain('given (copied from the site)');
  });

  it('the tools say where to get builds: starters point at "Copy for AI"', () => {
    const text = simulateTool(context, { rot: ENDMIN_CORE }, null);
    expect(text).toContain('press "Copy for AI" next to "copy link" on its track');
    const damage = damageTool(context, { operator: 'Chen' }, null);
    expect(damage).toContain('"Copy build for AI"');
  });
});
