/** Every tool on the real bundle. */

import { describe, expect, it, vi } from 'vitest';

import {
  buildAliases,
  parseRot,
  reactionBonusFor,
  rosterPotential,
  showcaseBuild,
  simModifiersFor,
  simulateVariant,
  splitVariants,
  targetFor,
  teamFromRoster,
  trackDamage,
} from '../../engine/src/index.js';
import { en } from '../../app/src/i18n/en.js';
import { readShowcaseFor } from '../src/builds.js';
import { Enka } from '../src/enka.js';
import { execute } from '../src/runner.js';
import { buildFor, contextFor, damageTool, operatorTool, searchTool, simulateTool } from '../src/tools.js';
import { InputError } from '../src/names.js';

import { describeWithData, ENDMIN_CORE, showcasePayload } from './support.js';

const fmt = (value: number): string => Math.round(value).toLocaleString('en-US');

describeWithData('simulate', ({ data, names }) => {
  const context = { data, names };

  it('gives endmin-core the total of the path sim.ts uses (no roster: starter builds)', () => {
    const bundle = data.bundle;
    expect(bundle.roster).toBeUndefined();
    // The walk engine/sim.ts took before it moved into playRotation, spelled out.
    const rotation = parseRot(ENDMIN_CORE, buildAliases(bundle));
    const target = targetFor(bundle, null, null);
    const [part] = splitVariants(rotation.steps);
    const team = teamFromRoster(bundle, rotation.team, part!.steps);
    const { result } = simulateVariant(bundle, part!.steps, team, {
      target,
      priority: rotation.priority,
      controlled: rotation.controlled ?? null,
      ultimatesCharged: rotation.ultimatesCharged ?? false,
      unlimitedSp: rotation.unlimitedSp ?? false,
      reactionBonus: reactionBonusFor(bundle, team, rosterPotential(bundle)),
      modifiers: simModifiersFor(bundle, team, rosterPotential(bundle), (key) => showcaseBuild(key, bundle)),
    });
    const damage = trackDamage(bundle, { frames: result.frames, length: result.real, team: [...team.keys()], target }, (key) => showcaseBuild(key, bundle), null);
    expect(damage.total).toBeGreaterThan(0);

    const text = simulateTool(context, { rot: ENDMIN_CORE }, null);
    expect(text).toContain(`Damage ${fmt(damage.total)} · DPS ${fmt(damage.dps)}`);
    expect(text).toContain(`${part!.steps.length} steps · ${result.real.toFixed(1)} s`);
    expect(text).toContain('PROBLEMS: 0');
    expect(text).toContain('STARTER BUILD');
    expect(text).toContain(`Not counted in the damage (${damage.notCounted.length})`);
    expect(text).toMatch(/https:\/\/andresbench\.moe\/#track\?rot=[A-Za-z0-9_-]+\n/);
    expect(text).toContain('https://andresbench.moe/#track?text=title:+Endmin+core|team:+Lifeng,');
  });

  it('reads Russian names and aliases in the rotation and in builds', () => {
    // Chen, Lifeng and the Endministrator written as Russian players write them.
    const rot = 'team: Чэнь, Лифэн, Эндмин\nЭндмин: BA > FS\nЧэнь: CS\n';
    const text = simulateTool(context, { rot, builds: { 'Чэнь': { potential: 2 } } }, null);
    expect(text).not.toContain('Parse warnings');
    expect(text).toMatch(/slot 01 Chen Qianyu: given: potential/);
    expect(text).toContain('Endministrator');
  });

  it('flags a problem and suggests a name for a typo', () => {
    const text = simulateTool(context, { rot: 'team: Chen Qianyu, Lifeng\nChen Qianyu: CS\nLifng: BS\n' }, null);
    expect(text).toMatch(/PROBLEMS: [1-9]/);
    expect(text).toContain('— PROBLEM: trigger needs');
    expect(text).toMatch(/Lifng.*did you mean "Lifeng"/);
  });

  it('skips an optional step the game would not let be pressed, and does not count it as a problem', () => {
    const rot = 'team: Chen Qianyu, Lifeng\nLifeng: BS\nChen Qianyu: ULT~\nChen Qianyu: CS\n';
    const text = simulateTool(context, { rot }, null);
    expect(text).toContain('PROBLEMS: 0 · SKIPPED OPTIONAL: 1');
    expect(text).toMatch(/\n2\. [\d.]+ s · Chen Qianyu · ULT~ · SP \d+ — skipped \(optional\): ultimate not charged: needs \d+, has [\d.]+ \(line 3\)/);
    // Without `~` the same ultimate is played with its problem, and its own damage is named.
    const plain = simulateTool(context, { rot: rot.replace('ULT~', 'ULT') }, null);
    expect(plain).toMatch(/PROBLEMS: 1$/m);
    expect(plain).not.toContain('SKIPPED OPTIONAL');
    expect(plain).not.toContain('NOT PLAYED');
    expect(plain).toMatch(/\n2\. [\d.]+ s · Chen Qianyu · ULT · SP \d+ — PROBLEM: ultimate not charged: needs \d+, has [\d.]+/);
    expect(plain).toMatch(/\nof which [\d,]+ \(\d+ %\) directly from 1 step\(s\) with problems the game would refuse; strict: true plays/);
    // `strict`: not played, still a problem; the same as the file's `refused: skip`.
    const strict = simulateTool(context, { rot: rot.replace('ULT~', 'ULT'), strict: true }, null);
    expect(strict).toContain('PROBLEMS: 1 (1 NOT PLAYED)');
    expect(strict).toContain('Settings: strict: presses the game would refuse are not played');
    expect(strict).not.toContain('directly from');
    expect(strict).toMatch(/\n2\. [\d.]+ s · Chen Qianyu · ULT · SP \d+ — NOT PLAYED — PROBLEM: ultimate not charged: needs \d+, has [\d.]+ \(line 3\)/);
    const inFile = simulateTool(context, { rot: `refused: skip\n${rot.replace('ULT~', 'ULT')}` }, null);
    expect(inFile).toContain('PROBLEMS: 1 (1 NOT PLAYED)');
    expect(simulateTool(context, { rot: `refused: skip\n${rot.replace('ULT~', 'ULT')}`, strict: false }, null)).not.toContain('NOT PLAYED');
  });

  it('warns about a misspelled team member, and about the operator who takes the slot', () => {
    // `Endminister` resolves to nothing and keeps slot 04, so the Endministrator
    // who presses a step used to be played in a fifth slot with no warning at all.
    const rot = 'team: Rossi, Arclight, Ember, Endminister\nRossi: CS1 > CS2!\nEndministrator: ULT\n';
    const text = simulateTool(context, { rot }, null);
    const section = text.slice(text.indexOf('## Parse warnings'), text.indexOf('## Variant'));
    expect(section).toContain('line 1: unknown operator «Endminister» in the «team:» line — did you mean "Endministrator"');
    expect(section).toContain('acts but is not in the «team:» line');
    expect(section).toContain('5 operators on the team and in the steps, and a team holds four');
  });

  it('says nothing about the team when the rotation agrees with itself', () => {
    const rot = 'team: Rossi, Arclight, Ember, Endministrator\nRossi: CS1 > CS2!\nEndministrator: ULT\n';
    expect(simulateTool(context, { rot }, null)).not.toContain('Parse warnings');
    expect(simulateTool(context, { rot: 'Rossi: BS\nEndministrator: ULT\n' }, null)).not.toContain('Parse warnings');
  });

  it('plays an enemy and the dummy with a class meter', () => {
    const enemy = simulateTool(context, { rot: ENDMIN_CORE, enemy: 'Rhodagn' }, null);
    expect(enemy).toContain('Target: Rhodagn the Bonekrushing Fist (Boss)');
    const dummy = simulateTool(context, { rot: ENDMIN_CORE, dummy: 'Boss' }, null);
    expect(dummy).toMatch(/Target: dummy \(Boss\): DEF 100, no RES, Stagger HP \d+/);
  });

  it('says the link does not carry the target, and names what to pick on the site', () => {
    const enemy = simulateTool(context, { rot: ENDMIN_CORE, enemy: 'Rhodagn' }, null);
    expect(enemy).toContain('The link does not carry the target');
    expect(enemy).toContain('pick "[Boss] Rhodagn the Bonekrushing Fist" in the target list');
    const dummy = simulateTool(context, { rot: ENDMIN_CORE, dummy: 'Boss' }, null);
    const meter = Number(/Stagger HP (\d+)/.exec(dummy)![1]);
    // The option's label is the site's own string (app/src/i18n/en.ts).
    expect(dummy).toContain(`pick "${en.track.dummyMeter('Boss', meter)}" in the target list`);
    expect(simulateTool(context, { rot: ENDMIN_CORE }, null)).not.toContain('does not carry the target');
  });

  it('flags operators that are not released yet', () => {
    const lifeng = data.bundle.operators.Lifeng!;
    const patched = contextFor({ ...data, bundle: { ...data.bundle, operators: { ...data.bundle.operators, Lifeng: { ...lifeng, upcoming: true } } } });
    const text = simulateTool(patched, { rot: ENDMIN_CORE }, null);
    expect(text).toContain('WARNING: not released yet: Lifeng.');
    expect(text).toMatch(/- slot 01 Lifeng \(NOT RELEASED YET\): STARTER BUILD/);
    expect(simulateTool(context, { rot: ENDMIN_CORE }, null)).not.toContain('NOT RELEASED YET');
  });

  it('prints a fragile verdict as a step and what it is about, not as a raw key', () => {
    const rot = [
      'team: Argent Flow, Pogranichnik, Rossi, Endministrator',
      'priority: Endministrator',
      'ultimates: charged',
      'Argent Flow: BS',
      'Argent Flow: CS',
      'Argent Flow: BS',
      'Endministrator: CS',
      'Endministrator: ULT',
      'Rossi: CS1 > CS2',
    ].join('\n');
    const text = simulateTool(context, { rot }, null);
    const section = text.slice(text.indexOf('### Verdicts that depend'), text.indexOf('### Not counted'));
    expect(section).toMatch(/^- step \d+ \([^)]+ [A-Z]+\d*\): [a-zA-Z ]+/m);
    expect(section).not.toMatch(/^- \d+:/m);
  });

  it('says what it assumed for a given weapon and given gear', () => {
    const guess = simulateTool(context, { rot: ENDMIN_CORE, builds: { Chen: { weapon: 'Forgeborn Scathe', gear: ['AIC Fieldwork CQB Gloves'] } } }, null);
    expect(guess).toContain("weapon_rank not given: the weapon's component skill levels are assumed 9/9");
    expect(guess).toContain('gear upgrade tiers are not given: every piece is assumed at the top tier');
    const said = simulateTool(context, { rot: ENDMIN_CORE, builds: { Chen: { weapon: 'Forgeborn Scathe', weapon_rank: 5 } } }, null);
    expect(said).not.toContain('weapon_rank not given');
    expect(said).not.toContain('top tier');
  });

  it('an override on a showcase build keeps its assumed fields apart from the facts', () => {
    const showcase = readShowcaseFor(data.bundle, '123456789', showcasePayload(['Chen Qianyu', 'Lifeng']));
    const text = simulateTool(context, { rot: ENDMIN_CORE, builds: { Chen: { skills: 12 } } }, showcase);
    const line = text.split('\n').find((item) => item.startsWith('- slot 02 Chen Qianyu'))!;
    expect(line).toContain('given: skills');
    // Whatever the showcase did not report is named as assumed, never as "from the showcase".
    const [facts, assumed] = line.split('assumed, not in the showcase:');
    expect(assumed).toBeDefined();
    const fromShowcase = /the rest \(([^)]*)\) from the Enka showcase/.exec(facts!)?.[1] ?? '';
    for (const field of assumed!.split('.')[0]!.split(',').map((item) => item.trim())) expect(fromShowcase).not.toContain(field);
  });

  it('uses given builds and says so; a given build changes the damage', () => {
    const base = simulateTool(context, { rot: ENDMIN_CORE }, null);
    const given = simulateTool(context, { rot: ENDMIN_CORE, builds: { Chen: { skills: 12, potential: 5, weapon_rank: 9 } } }, null);
    expect(given).toMatch(/slot 02 Chen Qianyu: given: potential, skills, weapon; the rest \(.*\) from the starter build/);
    expect(given.match(/Damage ([\d,]+)/)![1]).not.toBe(base.match(/Damage ([\d,]+)/)![1]);
  });

  it('reads a showcase: displayed operators are facts, the rest starters, and it says the showcase lists only displayed ones', () => {
    const payload = showcasePayload(['Chen Qianyu', 'Lifeng']);
    const showcase = readShowcaseFor(data.bundle, '123456789', payload);
    const text = simulateTool(context, { rot: ENDMIN_CORE }, showcase);
    expect(text).toMatch(/slot 01 Lifeng: from the Enka showcase of UID 123456789/);
    expect(text).toMatch(/slot 03 Pogranichnik: STARTER BUILD/);
    expect(text).toContain('an Enka showcase lists ONLY the operators on display');
    expect(text).toContain('not on the showcase: Pogranichnik, Endministrator');
  });

  it('refuses oversized input and an empty rotation with a helpful message', () => {
    expect(() => simulateTool(context, { rot: `Chen: BS\n${'#'.repeat(25_000)}` }, null)).toThrow(/over 20 KB/);
    expect(() => simulateTool(context, { rot: `team: Chen\n${'Chen: BA\n'.repeat(301)}` }, null)).toThrow(/limit is 300/);
    expect(() => simulateTool(context, { rot: 'Chen does a battle skill' }, null)).toThrow(/No steps in the rotation/);
    expect(() => simulateTool(context, { rot: ENDMIN_CORE, enemy: 'Rhodagnn the Fist' }, null)).toThrow(/Unknown enemy .*Did you mean: "Rhodagn the Bonekrushing Fist"/);
    expect(() => simulateTool(context, { rot: ENDMIN_CORE, dummy: 'Huge' }, null)).toThrow(/Unknown dummy class/);
  });

  it('turns input errors into tool errors, not crashes', () => {
    const outcome = execute(data, { tool: 'simulate', args: { rot: ENDMIN_CORE, builds: { Chen: { weapon: 'Prominant Edge' } } }, showcase: null });
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) {
      expect(outcome.input).toBe(true);
      expect(outcome.error).toMatch(/Unknown weapon "Prominant Edge". Did you mean: "Prominent Edge"/);
    }
  });
});

describeWithData('builds', ({ data, names }) => {
  const context = { data, names };

  it('lays a given build over the starter and validates it', () => {
    const build = buildFor(context, 'Chen', { level: 80, skills: { combo: 12 }, gear: ['AIC Fieldwork CQB Gloves', 'AIC Fieldwork Ember', 'AIC Fieldwork CQB Hacksaw'] }, null);
    expect(build.level).toBe(80);
    expect(build.skills).toEqual({ basic: 9, battle: 9, combo: 12, ultimate: 9 });
    expect(build.gear.map((slot) => slot?.key ?? null)).toEqual(['AIC Fieldwork CQB Gloves', null, 'AIC Fieldwork Ember', 'AIC Fieldwork CQB Hacksaw']);
    expect(build.provenance.level).toBe('manual');
    expect(build.provenance.weapon).toBe('default');
    expect(() => buildFor(context, 'Chen', { skills: 13 }, null)).toThrow(InputError);
    expect(() => buildFor(context, 'Chen', { weapon: 'Fluorescent Roc' }, null)).toThrow(/uses a Sword/);
    expect(() => buildFor(context, 'Chen', { gear: ['AIC Fieldwork CQB Gloves', 'AIC Fieldwork Gloves'] }, null)).toThrow(/no free Gloves slot/);
  });

  it('a UID must look like one', () => {
    expect(Enka.uid('https://enka.network/ef/123456789/')).toBe('123456789');
    expect(() => Enka.uid('hello')).toThrow(/not an Endfield UID/);
    expect(() => Enka.uid('https://enka.network/u/someone/')).toThrow(/account link/);
  });

  it('fetches a showcase through the proxy once a minute per UID', async () => {
    let calls = 0;
    const enka = new Enka('https://proxy.test/uid/', (async (url: string) => {
      calls += 1;
      expect(url).toBe('https://proxy.test/uid/123456789');
      return new Response(JSON.stringify(showcasePayload(['Chen Qianyu'])), { status: 200 });
    }) as typeof fetch);
    await enka.fetch('123456789');
    await enka.fetch('123456789');
    expect(calls).toBe(1);
    const failing = new Enka('https://proxy.test/uid/', (async () => new Response('', { status: 404 })) as typeof fetch);
    await expect(failing.fetch('111111111')).rejects.toThrow(/no such UID/);
  });
});

describe('Enka showcase fetch', () => {
  const payload = JSON.stringify({ uid: '123456789', playerInfo: { businessCard: { name: 'Tester' }, charData: [] } });
  const later = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

  it('ten parallel calls for one UID make one upstream request', async () => {
    let calls = 0;
    const enka = new Enka('https://proxy.test/uid/', (async () => {
      calls += 1;
      await later(30);
      return new Response(payload, { status: 200 });
    }) as typeof fetch);
    const answers = await Promise.all(Array.from({ length: 10 }, () => enka.fetch('123456789')));
    expect(calls).toBe(1);
    expect(new Set(answers).size).toBe(1);
    await enka.fetch('123456789');
    expect(calls).toBe(1);
  });

  it('runs at most two upstream requests at once', async () => {
    let running = 0;
    let peak = 0;
    const enka = new Enka('https://proxy.test/uid/', (async () => {
      running += 1;
      peak = Math.max(peak, running);
      await later(20);
      running -= 1;
      return new Response(payload, { status: 200 });
    }) as typeof fetch);
    await Promise.all(Array.from({ length: 8 }, (_, index) => enka.fetch(`10000000${index}`)));
    expect(peak).toBe(2);
  });

  it('refuses as busy past its waiting room, and does not remember that against the UID', async () => {
    const enka = new Enka('https://proxy.test/uid/', (async () => {
      await later(30);
      return new Response(payload, { status: 200 });
    }) as typeof fetch);
    // 2 running + 16 waiting; the next ones are turned away.
    const results = await Promise.allSettled(Array.from({ length: 22 }, (_, index) => enka.fetch(`2000000${String(index).padStart(2, '0')}`)));
    const refused = results.filter((result) => result.status === 'rejected');
    expect(refused.length).toBe(4);
    expect(String((refused[0] as PromiseRejectedResult).reason.message)).toMatch(/busy/);
    await expect(enka.fetch('200000021')).resolves.toBeDefined();
  });

  it('remembers a failure for about ten seconds', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      let calls = 0;
      const enka = new Enka('https://proxy.test/uid/', (async () => {
        calls += 1;
        return new Response('', { status: 404 });
      }) as typeof fetch);
      await expect(enka.fetch('111111111')).rejects.toThrow(/no such UID/);
      await expect(enka.fetch('111111111')).rejects.toThrow(/no such UID/);
      expect(calls).toBe(1);
      vi.setSystemTime(Date.now() + 11_000);
      await expect(enka.fetch('111111111')).rejects.toThrow(/no such UID/);
      expect(calls).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });
});

describeWithData('search, operator, damage', ({ data, names }) => {
  const context = { data, names };

  it('search finds by Russian name and alias, and lists one Endministrator', () => {
    expect(searchTool(context, { query: 'Чэнь' })).toContain('key `Chen Qianyu`');
    expect(searchTool(context, { query: 'CQY' })).toContain('key `Chen Qianyu`');
    const endmin = searchTool(context, { query: 'Endministrator', kind: 'operator' });
    expect(endmin).toContain('key `Endministrator (female)`');
    expect(endmin).not.toContain('Endministrator (male)');
    expect(names.resolve('operator', 'Endministrator (male)')).toBe('Endministrator (male)');
    expect(searchTool(context, { query: 'Rhodagn', kind: 'enemy' })).toMatch(/\[enemy\] Rhodagn the Bonekrushing Fist .*Boss/);
    expect(searchTool(context, { query: 'Fieldwork', kind: 'set' })).toContain('[set] AIC Fieldwork');
    expect(searchTool(context, { query: 'zzzzqqq' })).toMatch(/^Nothing matches/);
  });

  it('search says how many matches it cut', () => {
    const broad = searchTool(context, { query: 'a' });
    expect(broad).toMatch(/^\d+ matches for "a", the first 25 shown \(\d+ cut\)/);
    expect(broad.split('\n').filter((line) => line.startsWith('- ')).length).toBe(25);
    expect(searchTool(context, { query: '' })).toMatch(/^\d+ matches for "", the first 300 shown/);
    expect(searchTool(context, { query: 'Chen Qianyu', kind: 'operator' })).toMatch(/^1 match for "Chen Qianyu":/);
  });

  it('operator gives the kit: costs, trigger, applies, talents', () => {
    const text = operatorTool(context, { name: 'chen' });
    expect(text).toContain('# Chen Qianyu');
    expect(text).toMatch(/### BS — Ascending Strike\nSP cost 100/);
    expect(text).toContain('COMBO TRIGGER: "When an enemy becomes Vulnerable."');
    expect(text).toMatch(/who can provide it \(the operator's own skills count\): Vulnerable ← .*Lifeng/);
    expect(text).toMatch(/applies: Lift \(→ .*Vulnerable/);
    expect(text).toMatch(/energy cost 70/);
    expect(text).toContain('## Talents');
    expect(text).toMatch(/- P5 .*cooldown -3s/);
    expect(() => operatorTool(context, { name: 'Chenn Qianyuu' })).toThrow(/Unknown operator "Chenn Qianyuu". Did you mean: "Chen Qianyu"/);
  });

  it("counts an operator's own skill among the providers of their combo trigger, as the engine does", () => {
    // Pogranichnik's battle skill applies Breach, which consumes Vulnerable and opens his own combo.
    const text = operatorTool(context, { name: 'Pogranichnik' });
    expect(text).toMatch(/Breach ← Pogranichnik's own BS/);
    expect(text).not.toContain('Breach ← no operator');
    const played = simulateTool(context, { rot: 'team: Chen Qianyu, Pogranichnik, -, -\nChen Qianyu: BS\nPogranichnik: BS\nPogranichnik: CS\n' }, null);
    expect(played).toContain('PROBLEMS: 0');
    expect(played).toMatch(/Pogranichnik · CS · .*opened by: Breach \(step 2\)/);
  });

  it('damage tables one build with its provenance', () => {
    const text = damageTool(context, { operator: 'Chen', enemy: 'Rhodagn' }, null);
    expect(text).toContain('STARTER BUILD');
    expect(text).toMatch(/ULT Blade Gale · Slash Multiplier: \d+ % ×6/);
    expect(text).toMatch(/- ULT: [\d,]+/);
    // Bonuses carry their sign: "+0.0 %", not "0.0 %".
    expect(text).toMatch(/Ultimate Gain [+-]\d+\.\d %/);
    expect(text).toMatch(/Stagger Efficiency [+-]\d+\.\d %/);
    const p5 = damageTool(context, { operator: 'Chen', build: { potential: 5 } }, null);
    expect(p5).toMatch(/×1\.10 from/);
  });
});
