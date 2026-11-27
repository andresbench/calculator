/**
 * Ultimate Gain Efficiency in the rotation simulation.
 *
 * The wiki's `Ultimate Energy`: «The stat "Ultimate Gain Efficiency" can
 * increase the amount of Ultimate Energy gained.» The in-game stat screen
 * shows it as 100 % + the bonus (measurements, stat screen 2026-11-05: 116 %
 * with 16 % from gear), so a gain is multiplied by `1 + bonus`.
 *
 * The same rotation is played with and without `modifiers[key].ultGain`:
 * what the holder gets is the plain gain × (1 + bonus), the others' bars do
 * not move, and no bar goes above the ultimate's cost. The bonus itself —
 * gear, set and weapon rows — comes from `simModifiersFor`.
 *
 * The numbers are the bundle's: SP cost, combo rows, gear stats, effect
 * rows. The only literal is the wiki's rule «6.5 per 100 non-returned SP».
 */

import { expect, it } from 'vitest';

import {
  analyse,
  buildAliases,
  emptyBuild,
  FALLBACK_SP,
  FALLBACK_TIMINGS,
  parseRot,
  simModifiersFor,
  simulate,
  statAt,
  ultimateCost,
  type Build,
  type Bundle,
  type Frame,
  type SimModifiers,
} from '../src/index.js';
import { describeWithBundle, teamOf } from './support/bundle.js';
import { text } from './support/messages.js';

/** The wiki's rule: a battle skill gives the team 6.5 per 100 non-returned SP spent. */
const ENERGY_PER_100_SP = 6.5;
const LEVEL = 12;
const STAT = 'Ultimate Gain Efficiency';

const HOLDER = 'Chen Qianyu';
const CASTER = 'Akekuri';

/** The tertiary stat of a piece at a tier, 0 if it has none. */
function pieceUge(bundle: Bundle, name: string, tier: number): number {
  const stat = bundle.gear.pieces[name]!.stats.find((item) => item.stat === STAT);
  return stat?.values[tier] ?? 0;
}

/** The last tier the piece has: `values.length - 1`, the way `grizzled-boost.test.ts` builds gear. */
function topTier(bundle: Bundle, name: string): number {
  return bundle.gear.pieces[name]!.stats[0]!.values.length - 1;
}

function gearOf(bundle: Bundle, names: string[]): Build['gear'] {
  return names.map((name) => ({ key: name, tier: topTier(bundle, name) }));
}

describeWithBundle('Ultimate Gain Efficiency: the simulation', (bundle) => {
  /** Chen's holder bonus: the Frontiers LITE Gloves' stat, as `simModifiersFor` reads it. */
  const UGE = pieceUge(bundle, 'Frontiers LITE Gloves', topTier(bundle, 'Frontiers LITE Gloves'));

  function play(script: string, modifiers?: Record<string, SimModifiers>) {
    const rotation = parseRot(script, buildAliases(bundle));
    const members = teamOf(bundle, rotation.team, rotation.steps);
    const result = simulate(rotation.steps, members, bundle.timings ?? FALLBACK_TIMINGS, {
      synergy: bundle.synergy,
      sp: bundle.sp ?? FALLBACK_SP,
      unlimitedSp: true,
      ...(modifiers ? { modifiers } : {}),
    });
    return { frames: result.frames, members };
  }

  const skillOf = (operator: string, type: string) => bundle.operators[operator]!.skills.find((skill) => skill.type === type)!;

  /** The energy one of the caster's battle skills gives the team, without UGE. */
  const perBattleSkill = (): number => {
    const skill = skillOf(CASTER, 'Battle Skill');
    // Nothing returned, so the whole cost counts (the wiki says «non-returned»).
    expect(skill.stats.filter((row) => row.sp?.kind === 'return')).toEqual([]);
    return (statAt(skill, 'SP Cost', LEVEL)! / 100) * ENERGY_PER_100_SP;
  };

  const last = (frames: Frame[], who: string): number => frames.at(-1)!.energy[who]!;

  it('the rule is a real bonus to scale by', () => {
    expect(UGE).toBeGreaterThan(0);
    expect(perBattleSkill()).toBeGreaterThan(0);
  });

  it('a teammate\'s battle skill: the holder gets 6.5 × (1 + UGE) per 100 SP, the others 6.5', () => {
    const script = `team: ${HOLDER}, ${CASTER}\n${CASTER}: BS`;
    const plain = play(script).frames;
    const scaled = play(script, { [HOLDER]: { ultGain: UGE } }).frames;
    const gain = perBattleSkill();
    expect([last(plain, HOLDER), last(plain, CASTER)]).toEqual([gain, gain]);
    expect(last(scaled, HOLDER)).toBeCloseTo(gain * (1 + UGE), 10);
    expect(last(scaled, CASTER)).toBe(gain);
  });

  it('the caster\'s own battle skill is scaled by his own bonus too: it goes to the whole team, him included', () => {
    const script = `team: ${HOLDER}, ${CASTER}\n${CASTER}: BS`;
    const frames = play(script, { [CASTER]: { ultGain: UGE } }).frames;
    const gain = perBattleSkill();
    expect(last(frames, CASTER)).toBeCloseTo(gain * (1 + UGE), 10);
    expect(last(frames, HOLDER)).toBe(gain);
  });

  it('every battle skill is scaled, the gains add up', () => {
    const script = [`team: ${HOLDER}, ${CASTER}`, ...Array<string>(3).fill(`${CASTER}: BS`)].join('\n');
    const frames = play(script, { [HOLDER]: { ultGain: UGE } }).frames;
    const gain = perBattleSkill() * (1 + UGE);
    expect(frames.map((frame) => frame.energy[HOLDER]!)).toEqual([1, 2, 3].map((n) => expect.closeTo(gain * n, 10)));
  });

  it('a combo gives its caster the row × (1 + UGE), and nobody else anything', () => {
    const row = statAt(skillOf(HOLDER, 'Combo Skill'), 'Ultimate Energy Gain', LEVEL)!;
    expect(row).toBeGreaterThan(0);
    const script = `team: ${HOLDER}, ${CASTER}\n${HOLDER}: CS`;
    const plain = play(script).frames;
    const scaled = play(script, { [HOLDER]: { ultGain: UGE } }).frames;
    expect(last(plain, HOLDER)).toBe(row);
    expect(last(scaled, HOLDER)).toBeCloseTo(row * (1 + UGE), 10);
    expect(last(scaled, CASTER)).toBe(0);
    // A bonus on someone else changes nothing for the caster.
    expect(last(play(script, { [CASTER]: { ultGain: UGE } }).frames, HOLDER)).toBe(row);
  });

  it('a battle skill and a combo in a row: each gain is scaled once, not twice', () => {
    const row = statAt(skillOf(HOLDER, 'Combo Skill'), 'Ultimate Energy Gain', LEVEL)!;
    const script = `team: ${HOLDER}, ${CASTER}\n${CASTER}: BS\n${HOLDER}: CS`;
    const frames = play(script, { [HOLDER]: { ultGain: UGE } }).frames;
    expect(last(frames, HOLDER)).toBeCloseTo((perBattleSkill() + row) * (1 + UGE), 10);
  });

  it('a zero bonus is the plain simulation', () => {
    const script = `team: ${HOLDER}, ${CASTER}\n${CASTER}: BS\n${HOLDER}: CS`;
    const plain = play(script).frames.map((frame) => frame.energy);
    expect(play(script, { [HOLDER]: { ultGain: 0 } }).frames.map((frame) => frame.energy)).toEqual(plain);
    expect(play(script, { [HOLDER]: {} }).frames.map((frame) => frame.energy)).toEqual(plain);
  });

  it('the bar never goes above the ultimate\'s cost: the gain that overshoots is cut', () => {
    const script = [`team: ${HOLDER}, ${CASTER}`, ...Array<string>(14).fill(`${CASTER}: BS`)].join('\n');
    const { frames, members } = play(script, { [HOLDER]: { ultGain: UGE } });
    const cost = ultimateCost(members.get(HOLDER)!);
    const gain = perBattleSkill() * (1 + UGE);
    // The test is only worth something if the plain bar would overshoot and not hit the cost exactly.
    const overshoot = Math.ceil(cost / gain);
    expect(overshoot * gain).toBeGreaterThan(cost);
    expect(overshoot).toBeLessThan(frames.length);
    const bar = frames.map((frame) => frame.energy[HOLDER]!);
    expect(bar).toEqual(bar.map((_, index) => expect.closeTo(Math.min(cost, gain * (index + 1)), 10)));
    expect(Math.max(...bar)).toBe(cost);
    // Those who have no bonus are cut the same way, at their own cost.
    const other = frames.map((frame) => frame.energy[CASTER]!);
    expect(Math.max(...other)).toBeLessThanOrEqual(ultimateCost(members.get(CASTER)!));
  });

  it('a combo cut by the bar too: the last gain does not spill over the cost', () => {
    const script = [`team: ${HOLDER}`, ...Array<string>(12).fill(`${HOLDER}: CS`)].join('\n');
    const { frames, members } = play(script, { [HOLDER]: { ultGain: UGE } });
    const cost = ultimateCost(members.get(HOLDER)!);
    expect(Math.max(...frames.map((frame) => frame.energy[HOLDER]!))).toBe(cost);
    expect(last(frames, HOLDER)).toBe(cost);
  });

  it('Laevatain: the extra attack\'s energy from spent Melting Flame is scaled with the rest of the cast', () => {
    // Battle skill, combo, Final Strike — three stacks; the fourth battle skill is short, the fifth spends them.
    const script = ['team: Laevatain', 'Laevatain: BS', 'Laevatain: CS', 'Laevatain: FS', 'Laevatain: BS', 'Laevatain: BS'].join('\n');
    const plain = play(script).frames;
    const scaled = play(script, { Laevatain: { ultGain: UGE } }).frames;
    const spender = plain[4]!;
    expect(spender.verdicts.get('5:ownStacks')).toMatchObject({ code: 'ownStacksSpent', spent: 4 });
    const extra = statAt(skillOf('Laevatain', 'Battle Skill'), 'Additional ATK Ultimate Energy Gain', LEVEL)!;
    expect(extra).toBeGreaterThan(0);
    const before = (frames: Frame[]) => frames[3]!.energy.Laevatain!;
    const after = (frames: Frame[]) => frames[4]!.energy.Laevatain!;
    const gainPlain = after(plain) - before(plain);
    // The cast's own SP gain and the extra attack's energy.
    expect(gainPlain).toBeCloseTo(ENERGY_PER_100_SP + extra, 10);
    expect(after(scaled) - before(scaled)).toBeCloseTo(gainPlain * (1 + UGE), 10);
  });

  /** The verdict of the step that spent Melting Flame, if it did. */
  const spent = (frame: Frame) => [...frame.verdicts.values()].find((verdict) => verdict.code === 'ownStacksSpent');
  /** Battle skill, combo, Final Strike — three stacks; a short battle skill; the spender; `fill` battle skills of Akekuri in between. */
  const spending = (fill: number): string =>
    [
      'team: Laevatain, Akekuri',
      'Laevatain: BS',
      'Laevatain: CS',
      'Laevatain: FS',
      'Laevatain: BS',
      ...Array<string>(fill).fill(`${CASTER}: BS`),
      'Laevatain: BS',
    ].join('\n');

  it("the extra attack's verdict: the row × (1 + UGE), not the plain row", () => {
    const extra = statAt(skillOf('Laevatain', 'Battle Skill'), 'Additional ATK Ultimate Energy Gain', LEVEL)!;
    expect(extra).toBeGreaterThan(0);
    const plain = spent(play(spending(0)).frames.at(-1)!);
    const scaled = spent(play(spending(0), { Laevatain: { ultGain: UGE } }).frames.at(-1)!);
    expect(plain).toMatchObject({ code: 'ownStacksSpent', energy: extra });
    expect(scaled).toMatchObject({ code: 'ownStacksSpent' });
    expect((scaled as { energy: number }).energy).toBeCloseTo(extra * (1 + UGE), 10);
  });

  it("the verdict is the gain before the bar's cap: a full bar takes nothing and the step still says what it gave", () => {
    const extra = statAt(skillOf('Laevatain', 'Battle Skill'), 'Additional ATK Ultimate Energy Gain', LEVEL)!;
    const members = teamOf(bundle, ['Laevatain', CASTER]);
    const cost = ultimateCost(members.get('Laevatain')!);
    const gain = perBattleSkill() * (1 + UGE);
    // Enough of Akekuri's battle skills to fill the bar on their own, with some to spare.
    const { frames } = play(spending(Math.ceil(cost / gain) + 2), { Laevatain: { ultGain: UGE } });
    const frame = frames.at(-1)!;
    expect(frames.at(-2)!.energy.Laevatain).toBe(cost);
    expect(frame.energy.Laevatain).toBe(cost);
    expect((spent(frame) as { energy: number }).energy).toBeCloseTo(extra * (1 + UGE), 10);
  });

  it('a bar filled exactly by fractional gains: the ultimate is charged, though the float sum may fall a hair short', () => {
    const members = teamOf(bundle, [HOLDER, CASTER]);
    const cost = ultimateCost(members.get(HOLDER)!);
    const row = statAt(skillOf(HOLDER, 'Combo Skill'), 'Ultimate Energy Gain', LEVEL)!;
    const battle = perBattleSkill();
    // The bonus that makes n battle skills and m combos fill the bar exactly, in real numbers;
    // the bar adds them as the simulation does, one scaled gain at a time. Take a case where the sum falls short.
    const found: Array<{ n: number; m: number; uge: number; bar: number }> = [];
    for (let n = 1; n <= 9; n += 1) {
      for (let m = 1; m <= 6; m += 1) {
        const uge = cost / (n * battle + m * row) - 1;
        if (uge <= 0) continue;
        let bar = 0;
        for (const gain of [...Array<number>(n).fill(battle), ...Array<number>(m).fill(row)]) bar = Math.min(cost, bar + gain * (1 + uge));
        if (bar < cost) found.push({ n, m, uge, bar });
      }
    }
    expect(found.length, 'no combination of the bundle numbers sums short of the cost: nothing to test').toBeGreaterThan(0);
    const { n, m, uge, bar } = found[0]!;
    const script = [`team: ${HOLDER}, ${CASTER}`, ...Array<string>(n).fill(`${CASTER}: BS`), ...Array<string>(m).fill(`${HOLDER}: CS`), `${HOLDER}: ULT`].join('\n');
    const { frames } = play(script, { [HOLDER]: { ultGain: uge } });
    const ult = frames.at(-1)!;
    // The bar is a hair under the cost, and the ultimate does not mind.
    expect(frames.at(-2)!.energy[HOLDER]).toBe(bar);
    expect(frames.at(-2)!.energy[HOLDER]).toBeLessThan(cost);
    expect(frames.at(-2)!.energy[HOLDER]).toBeCloseTo(cost, 9);
    expect(ult.problems.map((problem) => problem.code)).not.toContain('ultimateNotCharged');
    expect([...ult.verdicts.values()].map((verdict) => verdict.code)).toContain('energyCharged');
    expect(ult.energy[HOLDER]).toBe(0);
  });

  it('a real shortfall is still one: the ultimate one gain short is not charged, and the message does not round up', () => {
    const members = teamOf(bundle, [HOLDER, CASTER]);
    const cost = ultimateCost(members.get(HOLDER)!);
    const gain = perBattleSkill() * (1 + UGE);
    const casts = Math.ceil(cost / gain) - 1;
    expect(casts).toBeGreaterThan(0);
    const script = [`team: ${HOLDER}, ${CASTER}`, ...Array<string>(casts).fill(`${CASTER}: BS`), `${HOLDER}: ULT`].join('\n');
    const ult = play(script, { [HOLDER]: { ultGain: UGE } }).frames.at(-1)!;
    const problem = ult.problems.find((item) => item.code === 'ultimateNotCharged');
    expect(problem).toMatchObject({ code: 'ultimateNotCharged', needs: cost });
    expect((problem as { has: number }).has).toBeCloseTo(casts * gain, 10);
    // The text floors what the bar has: 69.96 does not read «has 70.0» next to «needs 70».
    expect(text(problem)).toBe(`ultimate not charged: needs ${cost}, has ${(Math.floor(casts * gain * 10) / 10).toFixed(1)}`);
  });

  it('UGE and a cheaper ultimate together: the bar fills to the reduced cost, each gain scaled once; either alone is not enough', () => {
    const members = teamOf(bundle, [HOLDER, CASTER]);
    const cut = simModifiersFor(bundle, members, (key) => (key === HOLDER ? 5 : 0))[HOLDER]!.ultCostPct!;
    expect(cut).toBeLessThan(0);
    const both: SimModifiers = { ultGain: UGE, ultCostPct: cut };
    const full = ultimateCost(members.get(HOLDER)!);
    const reduced = ultimateCost(members.get(HOLDER)!, both);
    expect(reduced).toBeCloseTo(full * (1 + cut), 10);
    const gain = perBattleSkill();
    const needed = (price: number, per: number) => Math.ceil(price / per - 1e-9);
    const n = needed(reduced, gain * (1 + UGE));
    // The case is only worth something if neither alone gets there in as many casts.
    expect(n).toBeGreaterThan(1);
    expect(n).toBeLessThan(needed(full, gain * (1 + UGE)));
    expect(n).toBeLessThan(needed(reduced, gain));
    const ultAfter = (casts: number, modifiers: SimModifiers) => {
      const script = [`team: ${HOLDER}, ${CASTER}`, ...Array<string>(casts).fill(`${CASTER}: BS`), `${HOLDER}: ULT`].join('\n');
      const { frames } = play(script, { [HOLDER]: modifiers });
      return { before: frames.at(-2)!.energy[HOLDER]!, ult: frames.at(-1)! };
    };
    const codes = (frame: Frame) => frame.problems.map((problem) => problem.code);
    // One cast short: the bar has what the scaled gains give and the reduced cost is not there yet.
    const short = ultAfter(n - 1, both);
    expect(short.before).toBeCloseTo((n - 1) * gain * (1 + UGE), 10);
    expect(short.before).toBeLessThan(reduced);
    expect(codes(short.ult)).toContain('ultimateNotCharged');
    expect(short.ult.problems.find((problem) => problem.code === 'ultimateNotCharged')).toMatchObject({ needs: reduced });
    // Enough: the bar is cut at the reduced cost, not at the full one.
    const enough = ultAfter(n, both);
    expect(n * gain * (1 + UGE)).toBeGreaterThan(reduced);
    expect(enough.before).toBe(reduced);
    expect(codes(enough.ult)).not.toContain('ultimateNotCharged');
    // The same casts with only one of the two do not charge it.
    expect(codes(ultAfter(n, { ultGain: UGE }).ult)).toContain('ultimateNotCharged');
    expect(codes(ultAfter(n, { ultCostPct: cut }).ult)).toContain('ultimateNotCharged');
  });
});

describeWithBundle('Ultimate Gain Efficiency: what the build gives', (bundle) => {
  const GLOVES = 'Frontiers LITE Gloves';

  function modifiersOf(build: Build | null | undefined) {
    const team = teamOf(bundle, [HOLDER, CASTER]);
    return simModifiersFor(bundle, team, () => 0, build === undefined ? undefined : (key) => (key === HOLDER ? build : null));
  }

  const holderIn = (build: Build): Build => ({ ...build, skills: { basic: 12, battle: 12, combo: 12, ultimate: 12 } });

  it('Frontiers LITE Gloves: the piece\'s stat, as the sheet reads it', () => {
    const tier = topTier(bundle, GLOVES);
    const build = holderIn({ ...emptyBuild(HOLDER), gear: gearOf(bundle, [GLOVES]) });
    const stat = pieceUge(bundle, GLOVES, tier);
    expect(stat).toBeGreaterThan(0);
    expect(modifiersOf(build)[HOLDER]!.ultGain).toBeCloseTo(stat, 10);
    // The wearer's own sheet says the same: simModifiersFor takes it from there.
    expect(analyse(build, bundle, { enemyKey: null, tier: 5, staggered: false, crit: false, assume: {} })!.sheet.ultGainEfficiency).toBeCloseTo(stat, 10);
    // Only the wearer: the teammate has no build.
    expect(modifiersOf(build)[CASTER]!.ultGain).toBeUndefined();
  });

  it('without a build there is no bonus', () => {
    for (const mods of Object.values(modifiersOf(undefined))) expect(mods.ultGain).toBeUndefined();
    for (const mods of Object.values(modifiersOf(null))) expect(mods.ultGain).toBeUndefined();
  });

  it('a build with no gear and no weapon has none either: a zero is not written down', () => {
    expect(modifiersOf(emptyBuild(HOLDER))[HOLDER]!.ultGain).toBeUndefined();
  });

  const sets: Array<{ set: string; pieces: string[] }> = [
    { set: 'AIC Fieldwork', pieces: ['AIC Fieldwork Ember', 'AIC Fieldwork Armor', 'AIC Fieldwork Gloves'] },
    { set: 'Catastrophe', pieces: ['Catastrophe Heavy Armor T1', 'Catastrophe Gloves', 'Catastrophe Filter'] },
  ];

  it.each(sets)('$set: three pieces add the set\'s Ultimate Gain Efficiency to the pieces\' own, two do not', ({ set, pieces }) => {
    const entry = bundle.effects.entries.find((item) => item.source.kind === 'gear-set' && item.source.name === set)!;
    const apply = entry.apply.find((item) => item.stat === 'ult_gain_eff')!;
    const bonus = apply.value!;
    expect(bonus).toBeGreaterThan(0);
    for (const name of pieces) expect(bundle.gear.pieces[name]!.set, name).toBe(set);

    const own = (names: string[]) => names.reduce((sum, name) => sum + pieceUge(bundle, name, topTier(bundle, name)), 0);
    const two = holderIn({ ...emptyBuild(HOLDER), gear: gearOf(bundle, pieces.slice(0, 2)) });
    const three = holderIn({ ...emptyBuild(HOLDER), gear: gearOf(bundle, pieces) });

    const withTwo = modifiersOf(two)[HOLDER]!.ultGain ?? 0;
    expect(withTwo).toBeCloseTo(own(pieces.slice(0, 2)), 10);
    expect(modifiersOf(three)[HOLDER]!.ultGain).toBeCloseTo(own(pieces) + bonus, 10);
  });

  it('a weapon\'s ULT Efficiency component counts at its column', () => {
    const entry = bundle.effects.entries.find((item) => item.id === 'weapon.fortmaker.ult-efficiency-m')!;
    const apply = entry.apply[0]!;
    expect(apply.stat).toBe('ult_gain_eff');
    const column = 5;
    const build = holderIn({
      ...emptyBuild(HOLDER),
      weaponKey: 'Fortmaker',
      weaponColumns: { 'ULT Efficiency [M]': column },
    });
    expect(modifiersOf(build)[HOLDER]!.ultGain).toBeCloseTo(apply.values![column - 1]!, 10);
  });

  it('the build\'s bonus reaches the bar: Chen in the gloves against Chen bare, same rotation', () => {
    const script = `team: ${HOLDER}, ${CASTER}\n${CASTER}: BS\n${HOLDER}: CS`;
    const rotation = parseRot(script, buildAliases(bundle));
    const members = teamOf(bundle, rotation.team, rotation.steps);
    const run = (build: Build) =>
      simulate(rotation.steps, members, bundle.timings ?? FALLBACK_TIMINGS, {
        synergy: bundle.synergy,
        sp: bundle.sp ?? FALLBACK_SP,
        unlimitedSp: true,
        modifiers: simModifiersFor(bundle, members, () => 0, (key) => (key === HOLDER ? build : null)),
      }).frames.at(-1)!.energy[HOLDER]!;
    const bare = run(emptyBuild(HOLDER));
    const dressed = run(holderIn({ ...emptyBuild(HOLDER), gear: gearOf(bundle, [GLOVES]) }));
    expect(dressed / bare).toBeCloseTo(1 + pieceUge(bundle, GLOVES, topTier(bundle, GLOVES)), 10);
  });
});
