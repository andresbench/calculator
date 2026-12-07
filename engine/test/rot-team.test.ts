/**
 * What `parseRot` says about the team: names that resolve to nothing, an
 * operator who acts without being in `team:`, and a squad over four.
 *
 * The misspelled `Endminister` in `team:` used to pass without a word, and the
 * Endministrator who pressed a step was appended as a fifth slot: the CLI,
 * `playRotation` and the MCP server reported no problems for a rotation that
 * cannot be played. The parser is the one place every caller goes through, so
 * it is the one place that says it.
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  buildAliases,
  draftsFromText,
  formatMessage,
  parseRot,
  playRotation,
  type Message,
} from '../src/index.js';

import { describeWithBundle } from './support/bundle.js';

/** A hand-made alias map: the parser needs only names → keys, not a bundle. */
const NAMES = new Map(
  ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot'].map((name) => [name.toLowerCase(), name]),
);

const codes = (messages: Message[]): string[] => messages.map((message) => message.code);
const teamCodes = new Set(['rotUnknownTeamMember', 'rotActorNotInTeam', 'rotTeamSize']);
const teamWarnings = (messages: Message[]): Message[] => messages.filter((message) => teamCodes.has(message.code));

describe('an unknown name in a header line', () => {
  it('team: names the line, the list and the name as written', () => {
    const { warnings, team } = parseRot('title: x\nteam: Alpha, Bravoo, Charlie\nAlpha: BS\n', NAMES);
    expect(warnings).toEqual([{ code: 'rotUnknownTeamMember', line: 2, list: 'team', name: 'Bravoo' }]);
    // The name stays where it was, so the slots after it keep their numbers.
    expect(team).toEqual(['Alpha', 'Bravoo', 'Charlie']);
  });

  it('priority: and controlled: are read the same way', () => {
    const { warnings } = parseRot('team: Alpha, Bravo\npriority: Bravo, Nobody\ncontrolled: Somebody\nAlpha: BS\n', NAMES);
    expect(warnings).toEqual([
      { code: 'rotUnknownTeamMember', line: 2, list: 'priority', name: 'Nobody' },
      { code: 'rotUnknownTeamMember', line: 3, list: 'controlled', name: 'Somebody' },
    ]);
  });

  it('every unknown name in the line is reported, not the first one only', () => {
    const { warnings } = parseRot('team: Alpha, Bravoo, Charlee\nAlpha: BS\n', NAMES);
    expect(warnings.map((warning) => (warning.code === 'rotUnknownTeamMember' ? warning.name : null))).toEqual([
      'Bravoo',
      'Charlee',
    ]);
  });

  it('an empty slot is not a name', () => {
    expect(parseRot('team: Alpha, -, -, Delta\nAlpha: BS\nDelta: BS\n', NAMES).warnings).toEqual([]);
  });

  it('is said in words, with the line it is on', () => {
    const [warning] = parseRot('team: Alpha, Bravoo\nAlpha: BS\n', NAMES).warnings;
    expect(formatMessage(warning!)).toBe('line 1: unknown operator «Bravoo» in the «team:» line');
  });
});

describe('an operator who acts without being in team:', () => {
  it('is reported once, at the first step they press', () => {
    const { warnings } = parseRot('team: Alpha, Bravo, Charlie\nAlpha: BS\nDelta: BS > CS\nDelta: BS\n', NAMES);
    expect(warnings).toEqual([{ code: 'rotActorNotInTeam', step: 2, actor: 'Delta' }]);
    expect(formatMessage(warnings[0]!)).toBe('step 2: «Delta» acts but is not in the «team:» line');
  });

  it('a hole in the line takes them in, and it is still reported: the file disagrees with itself', () => {
    const { warnings } = parseRot('team: Alpha, -, -, Delta\nBravo: BS\nCharlie: BS\n', NAMES);
    expect(warnings).toEqual([
      { code: 'rotActorNotInTeam', step: 1, actor: 'Bravo' },
      { code: 'rotActorNotInTeam', step: 2, actor: 'Charlie' },
    ]);
  });

  it('a file with no team: line has nothing to disagree with', () => {
    expect(parseRot('Alpha: BS\nBravo: BS\nCharlie: BS\nDelta: BS\n', NAMES).warnings).toEqual([]);
    // A line with nothing in it is no line.
    expect(parseRot('team: -, -\nAlpha: BS\n', NAMES).warnings).toEqual([]);
  });

  it('an actor who resolves to nothing has one warning, not two', () => {
    const { warnings } = parseRot('team: Alpha\nNobody: BS\n', NAMES);
    expect(codes(warnings)).toEqual(['rotUnknownOperator']);
  });
});

describe('a squad over four', () => {
  it('a fifth operator in the steps is reported with the count', () => {
    const { warnings } = parseRot('team: Alpha, Bravo, Charlie, Delta\nEcho: BS\n', NAMES);
    expect(warnings).toEqual([
      { code: 'rotActorNotInTeam', step: 1, actor: 'Echo' },
      { code: 'rotTeamSize', count: 5 },
    ]);
    expect(formatMessage(warnings[1]!)).toBe('5 operators on the team and in the steps, and a team holds four');
  });

  it('five operators and no team: line is the same squad', () => {
    const { warnings } = parseRot('Alpha: BS\nBravo: BS\nCharlie: BS\nDelta: BS\nEcho: BS\n', NAMES);
    expect(warnings).toEqual([{ code: 'rotTeamSize', count: 5 }]);
  });

  it('a team: line of five is reported without any steps', () => {
    expect(parseRot('team: Alpha, Bravo, Charlie, Delta, Echo\n', NAMES).warnings).toEqual([
      { code: 'rotTeamSize', count: 5 },
    ]);
  });

  it('an unresolved name still holds its slot, as in the builder', () => {
    // The misspelled member keeps slot 04 and the real one lands in slot 05.
    const { warnings } = parseRot('team: Alpha, Bravo, Charlie, Dalta\nDelta: BS\n', NAMES);
    expect(codes(warnings)).toEqual(['rotUnknownTeamMember', 'rotActorNotInTeam', 'rotTeamSize']);
  });

  it('holes are filled before a slot is added', () => {
    const { warnings } = parseRot('team: Alpha, -, -, Delta\nBravo: BS\nCharlie: BS\nEcho: BS\n', NAMES);
    expect(warnings.at(-1)).toEqual({ code: 'rotTeamSize', count: 5 });
    // Two outsiders fit the two holes: four slots.
    const fits = parseRot('team: Alpha, -, -, Delta\nBravo: BS\nCharlie: BS\n', NAMES).warnings;
    expect(codes(fits)).toEqual(['rotActorNotInTeam', 'rotActorNotInTeam']);
  });

  it('variants are played one by one: four in each is a squad of four', () => {
    // The variants never share a fight, so Echo in one and Foxtrot in the
    // other do not make six; each is a squad of four with a hole filled.
    const text = [
      'team: Alpha, Bravo, Charlie, -',
      'variant: first',
      'Alpha: BS',
      'Echo: BS',
      'variant: second',
      'Alpha: BS',
      'Foxtrot: BS',
    ].join('\n');
    expect(codes(parseRot(text, NAMES).warnings)).toEqual(['rotActorNotInTeam', 'rotActorNotInTeam']);
  });

  it('a variant that overfills the squad is reported', () => {
    const text = ['team: Alpha, Bravo, Charlie, Delta', 'variant: first', 'Alpha: BS', 'variant: second', 'Echo: BS'].join('\n');
    expect(parseRot(text, NAMES).warnings.at(-1)).toEqual({ code: 'rotTeamSize', count: 5 });
  });
});

describeWithBundle('against the real names', (bundle) => {
  const aliases = buildAliases(bundle);
  const FEMALE = 'Endministrator (female)';
  const MALE = 'Endministrator (male)';

  it('the misspelled Endminister is caught by every caller of the parser', () => {
    const text = 'team: Rossi, Arclight, Ember, Endminister\nRossi: CS1 > CS2!\nEndministrator: ULT\n';
    const expected = [
      { code: 'rotUnknownTeamMember', line: 1, list: 'team', name: 'Endminister' },
      { code: 'rotActorNotInTeam', step: 3, actor: FEMALE },
      { code: 'rotTeamSize', count: 5 },
    ];
    expect(parseRot(text, aliases).warnings).toEqual(expected);
    // `playRotation` hands the same warnings back: the CLI prints them from there.
    expect(playRotation(bundle, text).rotation.warnings).toEqual(expected);
  });

  it('the same rotation with the name spelled right says nothing', () => {
    const text = 'team: Rossi, Arclight, Ember, Endministrator\nRossi: CS1 > CS2!\nEndministrator: ULT\n';
    expect(parseRot(text, aliases).warnings).toEqual([]);
  });

  it('aliases, Russian names, the name and the key are one operator', () => {
    for (const [team, actor] of [
      ['Эндмин', 'Endministrator'],
      ['Endmin', 'Эндминистратор'],
      ['Endministrator', FEMALE],
      [FEMALE, 'endministrator'],
      ['Endie', 'Endministrator (Female)'],
    ] as const) {
      const text = `team: Rossi, ${team}\nRossi: BS\n${actor}: BS\n`;
      expect(parseRot(text, aliases).warnings, `${team} / ${actor}`).toEqual([]);
    }
    const russian = parseRot('team: Чэнь Цяньюй, Эндмин, -, -\nЧэнь Цяньюй: BS\nЭндмин: BS\n', aliases);
    expect(russian.warnings).toEqual([]);
  });

  it('empty slots around the Endministrator are no warning', () => {
    expect(parseRot('team: -, -, -, Endministrator\nEndministrator: BS\n', aliases).warnings).toEqual([]);
    expect(parseRot('team: Lifeng, -, -, Endministrator\npriority: Endministrator\nLifeng: BS\n', aliases).warnings).toEqual([]);
  });

  it('a rotation with no team: line stays quiet', () => {
    expect(parseRot('Lifeng: BS\nChen Qianyu: BS\nEndministrator: BS\n', aliases).warnings).toEqual([]);
  });

  it('the two Endministrator records are two operators to the engine, and a mix is reported', () => {
    // `Endministrator` resolves to the first record by key, the female one.
    // A team that names the male record and a step that names the character
    // give the engine two members: it plays five, and `sim` printed "team of
    // 5" for it without a word.
    const text = `team: Rossi, Arclight, Ember, ${MALE}\nRossi: BS\nEndministrator: ULT\n`;
    expect(parseRot(text, aliases).warnings).toEqual([
      { code: 'rotActorNotInTeam', step: 2, actor: FEMALE },
      { code: 'rotTeamSize', count: 5 },
    ]);
    // Naming him in both places is a squad of four.
    expect(parseRot(`team: Rossi, Arclight, Ember, ${MALE}\nRossi: BS\n${MALE}: ULT\n`, aliases).warnings).toEqual([]);
  });

  it('every rotation in rotations/ and rotations/archive/ is a squad that agrees with itself', () => {
    const root = fileURLToPath(new URL('../../rotations/', import.meta.url));
    const files = ['', 'archive/'].flatMap((folder) =>
      existsSync(root + folder)
        ? readdirSync(root + folder)
            .filter((name) => name.endsWith('.rot'))
            .map((name) => [folder + name, readFileSync(root + folder + name, 'utf8')] as const)
        : [],
    );
    expect(files.length).toBeGreaterThan(0);
    for (const [name, text] of files) {
      expect(teamWarnings(parseRot(text, aliases).warnings), name).toEqual([]);
    }
  });
});

describeWithBundle('the site\'s import does not say it twice', (bundle) => {
  it('an unknown name in team: stops the import with one report', () => {
    const { drafts, problems } = draftsFromText(bundle, 'team: Lifeng, Nobody\nLifeng: BS\nNobody: CS\n', 'x');
    expect(drafts).toEqual([]);
    expect(problems.filter((problem) => problem.code === 'importUnknownOperator')).toHaveLength(1);
    expect(codes(problems)).not.toContain('rotUnknownTeamMember');
  });

  it('a crowded squad is the import\'s message, not the parser\'s as well', () => {
    const { drafts, problems } = draftsFromText(
      bundle,
      'team: Lifeng, Chen Qianyu, Pogranichnik, Mi Fu\nRossi: CS\n',
      'x',
    );
    expect(drafts).toEqual([]);
    expect(codes(problems)).toContain('importTeamSize');
    expect(codes(problems)).not.toContain('rotTeamSize');
  });

  it('an unknown name in priority: is reported, and the rest still imports', () => {
    const { drafts, problems } = draftsFromText(bundle, 'team: Lifeng, Chen Qianyu\npriority: Nobody\nLifeng: BS\n', 'x');
    expect(drafts).toHaveLength(1);
    expect(problems).toEqual([{ code: 'rotUnknownTeamMember', line: 2, list: 'priority', name: 'Nobody' }]);
  });

  it('an operator missing from team: still takes the hole, and the report says so', () => {
    const { drafts, problems } = draftsFromText(bundle, 'team: Lifeng, -, -, Chen Qianyu\nPogranichnik: BS\n', 'x');
    expect(drafts[0]!.team).toEqual(['Lifeng', 'Pogranichnik', '', 'Chen Qianyu']);
    expect(problems).toEqual([{ code: 'rotActorNotInTeam', step: 1, actor: 'Pogranichnik' }]);
  });

  it('a rotation that agrees with itself imports without a word', () => {
    const text = 'team: Lifeng, Chen Qianyu, Pogranichnik, Эндмин\nLifeng: BS\nEndministrator: BS\n';
    const { drafts, problems } = draftsFromText(bundle, text, 'x');
    expect(drafts).toHaveLength(1);
    expect(problems).toEqual([]);
  });
});
