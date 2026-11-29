/**
 * The last weapon records of `data/endfield/effects/weapons.yaml` on the
 * track: what each puts up, from which step, and on which hit.
 *
 * None of them is measured (`confidence: inferred`), so these tests pin the
 * model's reading, not the game's numbers. Where a record changes damage, the
 * same simulated run is compared under the real bundle and under a clone with
 * the record's rows taken out: what differs is exactly what the record gives.
 * The numbers are the bundle's; the only literals are rotation scripts and
 * the column (the top one, 9).
 *
 * | record | reading |
 * |---|---|
 * | Eminent Repute | Brutality goes to the statuses of the cast that consumed the stacks (the Crush included), not to its own hit (#30, #61; for this sword #76) |
 * | Prominent Edge | an on-hit buff: neither the battle skill's hit nor its statuses, the next step on (#60) |
 * | Twelve Questions | «consumes an Arts Reaction»: any of the four reactions fires it |
 * | Farsight | Dream Striving is a 20 s timer, stretched by combo slowdowns (#70) |
 * | Rapid Ascent | «battle skills and ultimates»: Physical only on the first row, the stagger row for any element; not combos, not statuses |
 * | White Night Nova | after the wielder applies Combustion or Electrification, for 15 s |
 * | Clannibal | the same «Arts Reaction» trigger as Twelve Questions, putting a debuff on the enemy |
 * | Wild Wanderer | Perlica's combo forces Electrification, and the whole team gets Physical and Electric DMG for 15 s |
 */

import { expect, it } from 'vitest';

import {
  analyse,
  ARTS_REACTIONS,
  buildAliases,
  emptyBuild,
  FALLBACK_SP,
  FALLBACK_TIMINGS,
  parseRot,
  simulate,
  statusDamage,
  termMatches,
  timerEnd,
  trackDamage,
  type ActiveBuff,
  type Build,
  type Bundle,
  type EffectApplyEntry,
  type Frame,
  type SimulateOptions,
  type StatusHit,
  type StepDamage,
} from '../src/index.js';
import { describeWithBundle, MAXED, teamOf } from './support/bundle.js';

const EM = 'Endministrator (female)';
/** The column every weapon is played at: the top one. */
const COLUMN = 9;

/** A build wielding `weapon`, every component at the top column. */
function wielding(bundle: Bundle, operator: string, weapon: string): Build {
  const columns = Object.fromEntries(bundle.weapons[weapon]!.components.map((component) => [component.key, COLUMN]));
  return { ...emptyBuild(operator), skills: { ...MAXED.skills }, weaponKey: weapon, weaponColumns: columns };
}

/** The bundle with some rows of one weapon record taken out: `keep` says which stay. */
function without(bundle: Bundle, id: string, keep: (apply: EffectApplyEntry) => boolean = () => false): Bundle {
  const entry = bundle.effects.entries.find((item) => item.id === id);
  expect(entry, `effect ${id}`).toBeDefined();
  const entries = bundle.effects.entries.flatMap((item) => {
    if (item.id !== id) return [item];
    const apply = item.apply.filter(keep);
    return apply.length > 0 ? [{ ...item, apply }] : [];
  });
  return { ...bundle, effects: { ...bundle.effects, entries } };
}

/** The value of a row at the top column. */
function valueOf(apply: EffectApplyEntry): number {
  return apply.values![COLUMN - 1]!;
}

interface Played {
  frames: Frame[];
  dilations: ReturnType<typeof simulate>['dilations'];
  /** What each step deals under `data`, builds as given. */
  damage: (data: Bundle) => StepDamage[];
}

function play(bundle: Bundle, script: string, builds: Build[], options: SimulateOptions = {}): Played {
  const rotation = parseRot(script, buildAliases(bundle));
  const team = teamOf(bundle, rotation.team, rotation.steps);
  const sim = simulate(rotation.steps, team, bundle.timings ?? FALLBACK_TIMINGS, {
    sp: bundle.sp ?? FALLBACK_SP,
    synergy: bundle.synergy,
    unlimitedSp: true,
    ...options,
  });
  const buildOf = (key: string): Build => builds.find((build) => build.operatorKey === key) ?? { ...emptyBuild(key), skills: { ...MAXED.skills } };
  return {
    frames: sim.frames,
    dilations: sim.dilations,
    damage: (data) => trackDamage(data, { frames: sim.frames, length: sim.real, team: [...team.keys()] }, buildOf, null).steps,
  };
}

const indexOf = (frames: Frame[], actor: string, kind: string, nth = 0): number => {
  const index = frames.map((frame, at) => (frame.step.actor === actor && frame.step.kind === kind ? at : -1)).filter((at) => at >= 0)[nth] ?? -1;
  expect(index, `${actor} ${kind} #${nth}`).toBeGreaterThanOrEqual(0);
  return index;
};

const hitOf = (step: StepDamage) => step.parts.find((part) => !part.status)!;
const crushOf = (step: StepDamage) => step.parts.find((part) => part.status && part.label.startsWith('Crush'))!;
const standing = (step: StepDamage, name: string, receiver: string): ActiveBuff[] =>
  step.buffs.filter((buff) => buff.apply.name === name && buff.receiver === receiver);

describeWithBundle('Eminent Repute: Brutality on the track', (bundle) => {
  const id = 'weapon.eminent-repute.brutality-disciplinarian';
  const build = wielding(bundle, EM, 'Eminent Repute');
  const bare = without(bundle, id, (apply) => apply.name !== 'Brutality');
  // Chen's Lift and combo build two Vulnerable stacks; the Endministrator's battle skill eats them with its Crush.
  const run = play(bundle, 'team: Chen Qianyu, Endministrator\nChen Qianyu: BS > CS\nEndministrator: BS > BA', [build]);
  const withRows = run.damage(bundle);
  const withoutRows = run.damage(bare);
  const cast = indexOf(run.frames, EM, 'BS');
  const consumed = run.frames[cast]!.status.find((event) => event.kind === 'consumesVulnerable')?.consumed ?? 0;

  it('the case eats the stacks: the cast consumes more than one', () => {
    expect(consumed).toBeGreaterThan(1);
  });

  it("the Crush of the cast that consumed the stacks carries Brutality; the cast's own hit does not", () => {
    expect(hitOf(withRows[cast]!).nonCrit).toBeCloseTo(hitOf(withoutRows[cast]!).nonCrit, 6);
    expect(crushOf(withRows[cast]!).nonCrit).toBeGreaterThan(crushOf(withoutRows[cast]!).nonCrit * 1.01);
  });

  it('what stands on the cast: the flat part once, the other per stack consumed', () => {
    const rows = standing(withRows[cast]!, 'Brutality', EM);
    const perStack = rows.filter((buff) => buff.apply.stacks?.from === 'consumed');
    const flat = rows.filter((buff) => buff.apply.stacks?.from !== 'consumed');
    expect(flat.map((buff) => buff.stacks)).toEqual([1]);
    expect(perStack.map((buff) => buff.stacks)).toEqual([consumed]);
  });

  it('from the next step on, everything it deals is stronger', () => {
    const next = indexOf(run.frames, EM, 'BA');
    const parts = withRows[next]!.parts;
    expect(parts.length).toBeGreaterThan(0);
    parts.forEach((part, at) => expect(part.nonCrit).toBeGreaterThan(withoutRows[next]!.parts[at]!.nonCrit));
  });
});

describeWithBundle('Prominent Edge: an on-hit buff on the track', (bundle) => {
  const id = 'weapon.prominent-edge.suppression-emergency-boost';
  const build = wielding(bundle, EM, 'Prominent Edge');
  const bare = without(bundle, id);

  it('the entry reads «skill_hit:Battle Skill»', () => {
    const entry = bundle.effects.entries.find((item) => item.id === id)!;
    expect(entry.apply.map((apply) => apply.trigger)).toEqual(['skill_hit:Battle Skill']);
  });

  it("neither the battle skill's own hit nor its Crush gets the ATK buff; the next step's hit does", () => {
    const run = play(bundle, 'team: Chen Qianyu, Endministrator\nChen Qianyu: BS > CS\nEndministrator: BS > BA', [build]);
    const withRows = run.damage(bundle);
    const withoutRows = run.damage(bare);
    const cast = indexOf(run.frames, EM, 'BS');
    // The case has a Crush to look at.
    expect(crushOf(withRows[cast]!)).toBeDefined();
    expect(withRows[cast]!.parts.length).toBe(withoutRows[cast]!.parts.length);
    withRows[cast]!.parts.forEach((part, at) => expect(part.nonCrit, part.label).toBeCloseTo(withoutRows[cast]!.parts[at]!.nonCrit, 6));
    const next = indexOf(run.frames, EM, 'BA');
    withRows[next]!.parts.forEach((part, at) => expect(part.nonCrit, part.label).toBeGreaterThan(withoutRows[next]!.parts[at]!.nonCrit));
  });

  it("the wielder's combo is not a battle skill: the next step is the same as without", () => {
    const run = play(bundle, 'team: Chen Qianyu, Endministrator\nChen Qianyu: BS > CS\nEndministrator: CS > BA', [build]);
    const withRows = run.damage(bundle);
    const withoutRows = run.damage(bare);
    const combo = indexOf(run.frames, EM, 'CS');
    expect(run.frames[combo]!.problems.map((problem) => problem.code)).not.toContain('triggerMissing');
    const next = indexOf(run.frames, EM, 'BA');
    withRows[next]!.parts.forEach((part, at) => expect(part.nonCrit, part.label).toBeCloseTo(withoutRows[next]!.parts[at]!.nonCrit, 6));
  });
});

describeWithBundle('Twelve Questions: an Arts Reaction consumed', (bundle) => {
  const id = 'weapon.twelve-questions.infliction-sincere-interrogation';
  const build = wielding(bundle, 'Arclight', 'Twelve Questions');
  const bare = without(bundle, id, (apply) => apply.trigger == null);
  // Her ultimate puts Electrification on, her next battle skill eats it.
  const run = play(
    bundle,
    ['team: Arclight', 'Arclight: BS', 'Arclight: BS', 'Arclight: CS', 'Arclight: BS', 'Arclight: ULT', 'Arclight: BS', 'Arclight: BA'].join('\n'),
    [build],
    { ultimatesCharged: true },
  );
  const withRows = run.damage(bundle);
  const withoutRows = run.damage(bare);
  const eats = indexOf(run.frames, 'Arclight', 'BS', 3);

  it('«Arts Reaction» is any of the four reactions, and nothing else', () => {
    for (const term of ARTS_REACTIONS) expect(termMatches(term, 'Arts Reaction'), term).toBe(true);
    expect(termMatches('Arts Reaction', 'Arts Reaction')).toBe(true);
    for (const term of ['Electric Infliction', 'Lift', 'Crush', 'Vulnerable', 'Physical Susceptibility']) {
      expect(termMatches(term, 'Arts Reaction'), term).toBe(false);
    }
  });

  it("the battle skill after the ultimate consumes the reaction: that is the case's trigger", () => {
    const events = run.frames[eats]!.status.filter((event) => event.kind === 'reactionConsumed');
    expect(events.map((event) => event.term)).toEqual(['Electrification']);
  });

  it('the ATK buff is not up until the wielder consumes the reaction, and is up from that cast on', () => {
    const upIn = (step: StepDamage) => step.buffs.filter((buff) => buff.effect.id === id && buff.apply.trigger != null && buff.receiver === 'Arclight');
    const ups = withRows.map((step) => upIn(step).length);
    expect(ups.slice(0, eats)).toEqual(Array<number>(eats).fill(0));
    expect(ups[eats]).toBeGreaterThan(0);
    expect(ups.at(-1)).toBeGreaterThan(0);
    // One consumption: one stack of the two it holds (`StepDamage.buffs` lists repeats).
    expect([...new Set(upIn(withRows.at(-1)!).map((buff) => buff.stacks))]).toEqual([1]);
  });

  it('and it shows in the damage after: the last step is stronger than without the record', () => {
    const last = run.frames.length - 1;
    expect(withRows[last]!.parts.length).toBeGreaterThan(0);
    withRows[last]!.parts.forEach((part, at) => expect(part.nonCrit, part.label).toBeGreaterThan(withoutRows[last]!.parts[at]!.nonCrit));
    // Before the consumption nothing differs.
    withRows[eats - 1]!.parts.forEach((part, at) => expect(part.nonCrit, part.label).toBeCloseTo(withoutRows[eats - 1]!.parts[at]!.nonCrit, 6));
  });
});

describeWithBundle("Clannibal: the same «Arts Reaction» trigger, on the enemy", (bundle) => {
  const id = 'weapon.clannibal.infliction-vicious-purge';
  // The engine does not check the weapon type; only the trigger path is under test, so Arclight's rotation is reused.
  const build = wielding(bundle, 'Arclight', 'Clannibal');
  const run = play(
    bundle,
    ['team: Arclight', 'Arclight: BS', 'Arclight: BS', 'Arclight: CS', 'Arclight: BS', 'Arclight: ULT', 'Arclight: BS', 'Arclight: BA'].join('\n'),
    [build],
    { ultimatesCharged: true },
  );
  const steps = run.damage(bundle);
  const eats = indexOf(run.frames, 'Arclight', 'BS', 3);
  const debuffs = (step: StepDamage) => step.buffs.filter((buff) => buff.effect.id === id && buff.apply.stat === 'dmg_taken' && buff.receiver === 'enemy');

  it('the Arts DMG Taken debuff goes on the enemy when the wielder consumes the reaction, for the record\'s 15 s', () => {
    expect(steps.slice(0, eats).map((step) => debuffs(step).length)).toEqual(Array<number>(eats).fill(0));
    for (const step of steps.slice(eats)) {
      expect(debuffs(step).length).toBeGreaterThan(0);
      for (const buff of debuffs(step)) expect(buff.until).toBeCloseTo(run.frames[eats]!.world + buff.apply.duration!, 9);
    }
  });
});

describeWithBundle('Farsight: Dream Striving under combo slowdowns', (bundle) => {
  const build = wielding(bundle, EM, 'Farsight');
  const entry = bundle.effects.entries.find((item) => item.id === 'weapon.farsight.assault-vision-for-tomorrow')!;
  const duration = entry.apply[0]!.duration!;
  const dream = (steps: StepDamage[]): ActiveBuff[] => steps.flatMap((step) => step.buffs.filter((buff) => buff.apply.name === 'Dream Striving'));
  const withCombo = (wait: number) =>
    `team: Chen Qianyu, Endministrator\nChen Qianyu: BS > CS\nEndministrator: BS > WAIT ${wait}s > BA`;
  const alone = (wait: number) => `team: Endministrator\nEndministrator: BS > WAIT ${wait}s > BA`;

  it('the timer lasts the record\'s 20 s plus what the combo slowed down: every holder, every step', () => {
    const run = play(bundle, withCombo(0), [build]);
    expect(run.dilations).toHaveLength(1);
    const stretched = timerEnd(run.dilations, 0, duration);
    // The slowdown takes real time off the timer: more than a rounding error.
    expect(stretched).toBeGreaterThan(duration + 0.3);
    const buffs = dream(run.damage(bundle));
    expect(buffs.map((buff) => buff.receiver).sort()).toContain(EM);
    expect(buffs.map((buff) => buff.receiver).sort()).toContain('Chen Qianyu');
    for (const buff of buffs) expect(buff.until, buff.receiver).toBeCloseTo(stretched, 9);
  });

  it('a step pressed after the 20 s but inside the stretch still has it; one pressed after the stretch has not', () => {
    const probe = play(bundle, withCombo(0), [build]);
    const stretched = timerEnd(probe.dilations, 0, duration);
    const start = probe.frames[indexOf(probe.frames, EM, 'BA')]!.world;
    const at = (time: number) => {
      const run = play(bundle, withCombo(Math.round((time - start) * 1000) / 1000), [build]);
      const index = indexOf(run.frames, EM, 'BA');
      return { world: run.frames[index]!.world, up: standing(run.damage(bundle)[index]!, 'Dream Striving', EM).length > 0 };
    };
    const inside = at((duration + stretched) / 2);
    expect(inside.world).toBeGreaterThan(duration);
    expect(inside.world).toBeLessThan(stretched);
    expect(inside.up).toBe(true);
    const after = at(stretched + 0.5);
    expect(after.world).toBeGreaterThan(stretched);
    expect(after.up).toBe(false);
  });

  it('without a combo it is exactly the record\'s 20 s', () => {
    const probe = play(bundle, alone(0), [build]);
    expect(probe.dilations).toHaveLength(0);
    const start = probe.frames[indexOf(probe.frames, EM, 'BA')]!.world;
    for (const buff of dream(probe.damage(bundle))) expect(buff.until).toBeCloseTo(duration, 9);
    const late = play(bundle, alone(Math.round((duration + 0.3 - start) * 1000) / 1000), [build]);
    const index = indexOf(late.frames, EM, 'BA');
    expect(late.frames[index]!.world).toBeGreaterThan(duration);
    expect(standing(late.damage(bundle)[index]!, 'Dream Striving', EM)).toHaveLength(0);
  });
});

describeWithBundle('Rapid Ascent: where «battle skills and ultimates» reach', (bundle) => {
  const id = 'weapon.rapid-ascent.twilight-azure-clouds';
  const entry = bundle.effects.entries.find((item) => item.id === id)!;
  const rows = {
    physicalBattle: entry.apply.find((apply) => apply.skillType === 'Battle Skill' && apply.element === 'Physical' && !apply.staggered)!,
    physicalUltimate: entry.apply.find((apply) => apply.skillType === 'Ultimate' && apply.element === 'Physical' && !apply.staggered)!,
    staggeredBattle: entry.apply.find((apply) => apply.skillType === 'Battle Skill' && apply.staggered)!,
    staggeredUltimate: entry.apply.find((apply) => apply.skillType === 'Ultimate' && apply.staggered)!,
  };
  const bare = without(bundle, id);

  /** What the record adds to the row's DMG Bonus: the sheet with it against the sheet without. */
  function added(operator: string, type: string, label: string, staggered: boolean): number {
    const build = wielding(bundle, operator, 'Rapid Ascent');
    const state = { enemyKey: null, tier: 5, staggered, crit: false, assume: {} };
    const bonus = (data: Bundle): number => {
      const row = analyse(build, data, state)!.skills.find((item) => item.type === type && item.label === label);
      expect(row, `${operator} ${type} ${label}`).toBeDefined();
      return (row!.result.factors.find((factor) => factor.id === 'dmgBonus')?.value ?? 1) - 1;
    };
    return bonus(bundle) - bonus(bare);
  }

  it('the record is four rows: two filters each, never one', () => {
    expect(Object.values(rows).every((apply) => apply != null)).toBe(true);
    expect(valueOf(rows.physicalBattle)).toBe(valueOf(rows.physicalUltimate));
    expect(valueOf(rows.staggeredBattle)).toBe(valueOf(rows.staggeredUltimate));
  });

  it('a Physical battle skill: the Physical part; staggered, both', () => {
    expect(added(EM, 'Battle Skill', 'DMG Multiplier', false)).toBeCloseTo(valueOf(rows.physicalBattle), 10);
    expect(added(EM, 'Battle Skill', 'DMG Multiplier', true)).toBeCloseTo(valueOf(rows.physicalBattle) + valueOf(rows.staggeredBattle), 10);
  });

  it('a Physical ultimate: the same', () => {
    expect(added(EM, 'Ultimate', 'DMG Multiplier', false)).toBeCloseTo(valueOf(rows.physicalUltimate), 10);
    expect(added(EM, 'Ultimate', 'DMG Multiplier', true)).toBeCloseTo(valueOf(rows.physicalUltimate) + valueOf(rows.staggeredUltimate), 10);
  });

  it('a Heat battle skill: nothing while the target stands, the staggered part when it is down', () => {
    expect(added('Laevatain', 'Battle Skill', 'Base Explosion DMG Multiplier', false)).toBeCloseTo(0, 10);
    expect(added('Laevatain', 'Battle Skill', 'Base Explosion DMG Multiplier', true)).toBeCloseTo(valueOf(rows.staggeredBattle), 10);
  });

  it('a combo and a basic attack: nothing, staggered or not', () => {
    for (const staggered of [false, true]) {
      expect(added(EM, 'Combo Skill', 'DMG Multiplier', staggered)).toBeCloseTo(0, 10);
      expect(added(EM, 'Basic Attack', 'BATK SEQ 1 Multiplier', staggered)).toBeCloseTo(0, 10);
    }
  });

  it('a status (Crush): nothing, staggered or not — it is not skill damage (#27)', () => {
    const build = wielding(bundle, EM, 'Rapid Ascent');
    const crush: StatusHit = { name: 'Crush', kind: 'physicalStatus', multiplier: 1, element: 'Physical', by: EM, statusLevel: 1 };
    for (const staggered of [false, true]) {
      const damage = (data: Bundle): number => {
        const analysis = analyse(build, data, { enemyKey: null, tier: 5, staggered, crit: false, assume: {} })!;
        return statusDamage(crush, {
          sheet: analysis.sheet,
          target: analysis.effects.assumed.target,
          amp: analysis.effects.assumed.self.amp,
          operatorLevel: build.level,
          def: 100,
          resistance: 1,
          staggered,
        }).damage;
      };
      expect(damage(bundle)).toBeGreaterThan(0);
      expect(damage(bundle)).toBeCloseTo(damage(bare), 6);
    }
  });
});

describeWithBundle('White Night Nova: after the wielder applies Electrification', (bundle) => {
  const id = 'weapon.white-night-nova.infliction-white-night-nova';
  const entry = bundle.effects.entries.find((item) => item.id === id);
  const build = wielding(bundle, 'Arclight', 'White Night Nova');

  it('is in the bundle with its triggered rows', () => {
    expect(entry).toBeDefined();
    expect(entry!.apply.filter((apply) => apply.trigger != null).length).toBeGreaterThan(0);
  });

  it('the buffs are up from the ultimate that applies it, for 15 s, and not before', () => {
    const triggered = entry!.apply.filter((apply) => apply.trigger != null);
    const run = play(bundle, ['team: Arclight', 'Arclight: BS', 'Arclight: BS', 'Arclight: ULT', 'Arclight: BS', 'Arclight: BA'].join('\n'), [build], {
      ultimatesCharged: true,
    });
    const steps = run.damage(bundle);
    const held = (step: StepDamage) => step.buffs.filter((buff) => buff.apply.trigger != null && buff.effect.id === id);
    const ult = indexOf(run.frames, 'Arclight', 'ULT');
    expect(steps.slice(0, ult).map((step) => held(step).length)).toEqual(Array<number>(ult).fill(0));
    for (const step of steps.slice(ult)) {
      expect(new Set(held(step).map((buff) => buff.apply.stat))).toEqual(new Set(triggered.map((apply) => apply.stat)));
      for (const buff of held(step)) expect(buff.until).toBeCloseTo(run.frames[ult]!.world + buff.apply.duration!, 9);
    }
  });
});

describeWithBundle("Wild Wanderer: the team's buff from Perlica's forced Electrification", (bundle) => {
  const id = 'weapon.wild-wanderer.infliction-wilderness-cluster';
  const entry = bundle.effects.entries.find((item) => item.id === id);
  const build = wielding(bundle, 'Perlica', 'Wild Wanderer');
  const bare = without(bundle, id, (apply) => apply.trigger == null);
  // The Endministrator's Final Strike opens Perlica's combo; her battle skill comes after it.
  const run = play(bundle, ['team: Perlica, Endministrator', 'Endministrator: BA', 'Perlica: CS', 'Endministrator: BS'].join('\n'), [build]);
  const withRows = run.damage(bundle);
  const withoutRows = run.damage(bare);
  const combo = indexOf(run.frames, 'Perlica', 'CS');
  const after = indexOf(run.frames, EM, 'BS');
  const held = (step: StepDamage) => step.buffs.filter((buff) => buff.effect.id === id && buff.apply.trigger != null && buff.receiver === EM);

  it('is in the bundle: Arts Intensity always, Physical and Electric DMG on the trigger, for the team', () => {
    expect(entry).toBeDefined();
    const triggered = entry!.apply.filter((apply) => apply.trigger != null);
    expect(triggered.map((apply) => apply.element).sort()).toEqual(['Electric', 'Physical']);
    for (const apply of triggered) {
      expect(apply).toMatchObject({ stat: 'dmg_bonus', target: 'team', trigger: 'applies:Electrification', duration: 15 });
    }
  });

  it('the combo forces Electrification', () => {
    expect(run.frames[combo]!.target.debuffs.some((item) => item.term === 'Electrification')).toBe(true);
  });

  it('before the combo nothing stands on the Endministrator, after it both rows do', () => {
    expect(held(withRows[indexOf(run.frames, EM, 'BA')]!)).toEqual([]);
    // `buffs` lists the first hit's buffs and then the later hits': a buff up for the whole cast is there twice.
    expect(new Set(held(withRows[after]!).map((buff) => buff.apply.element))).toEqual(new Set(['Electric', 'Physical']));
  });

  it("the Endministrator's battle skill after the combo hits harder, by the Physical row", () => {
    const hit = hitOf(withRows[after]!);
    const plain = hitOf(withoutRows[after]!);
    expect(hit.nonCrit).toBeGreaterThan(plain.nonCrit * 1.01);
  });
});
