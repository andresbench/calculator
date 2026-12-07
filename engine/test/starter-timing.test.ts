/**
 * An operator without a build or a roster entry plays the starter build, and
 * the timing reads the same skill levels the damage does. Timing used to
 * read skills 1/1/1/1 while damage and the label said 9: Arclight's,
 * Camille's and Kay's SP recovery and Camille's combo cooldown are among the
 * rows that differ between level 1 and 9, so the same rotation came out
 * longer and weaker than the starter build plays it.
 */

import { expect, it } from 'vitest';

import { playRotation, starterBuild, teamFromRoster, teamWithBuilds, type Build } from '../src/index.js';
import { describeWithBundle } from './support/bundle.js';

const TEAM = ['Arclight', 'Camille', 'Kay', 'Akekuri'];
const ROT = [
  `team: ${TEAM.join(', ')}`,
  ...['BS', 'CS', 'BS', 'CS', 'ULT', 'BS'].flatMap((action) => TEAM.map((key) => `${key}: ${action}`)),
].join('\n');

describeWithBundle('starter builds are timed at their own skill levels', (bundle) => {
  it('a member with no roster entry and no build takes the starter skills', () => {
    for (const member of teamFromRoster(bundle, TEAM, []).values()) {
      expect(member.skills, member.key).toEqual(starterBuild(member.key, bundle).skills);
    }
    for (const member of teamWithBuilds(bundle, TEAM, []).values()) {
      expect(member.skills, member.key).toEqual(starterBuild(member.key, bundle).skills);
    }
  });

  it('the rows the starter levels change are on this team', () => {
    // Guards the test's point: were these rows flat, it would prove nothing.
    const row = (key: string, type: string, label: string): number[] =>
      bundle.operators[key]!.skills.find((skill) => skill.type === type)!.stats.find((stat) => stat.label === label)!.values;
    const camille = row('Camille', 'Combo Skill', 'Cooldown');
    expect(camille[0]).not.toBe(camille[8]);
    const arclight = row('Arclight', 'Battle Skill', 'SP Recovery');
    expect(arclight[0]).not.toBe(arclight[8]);
  });

  it('no builds plays exactly as the starter builds given explicitly', () => {
    const implicit = playRotation(bundle, ROT);
    const builds: Record<string, Build> = Object.fromEntries(TEAM.map((key) => [key, starterBuild(key, bundle)]));
    const explicit = playRotation(bundle, ROT, { builds });
    const [a] = implicit.variants;
    const [b] = explicit.variants;
    expect(a!.run.result.real).toBe(b!.run.result.real);
    expect(a!.damage.total).toBe(b!.damage.total);
    expect(a!.timeline.map((row) => row.at)).toEqual(b!.timeline.map((row) => row.at));
  });
});
