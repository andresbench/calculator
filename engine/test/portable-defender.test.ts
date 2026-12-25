/**
 * Mimino's Portable Defender (`Synergy.devices`).
 *
 * «MOVE 1 - Zone Marking: Costs 100 SP. … Casting this skill returns 50 SP
 * and temporarily changes the battle skill to MOVE 2 - Zone Purging», «MOVE 2
 * … detonates the Portable Defender», and «casting the combo skill … can
 * enhance and set off the Portable Defender. The enhanced Portable Defender
 * then explodes after a 1.5s delay». How long the device holds and that the
 * two zones are one aura come from the client.
 */

import { expect, it } from 'vitest';

import {
  actionsFor,
  buildAliases,
  dummyTarget,
  emptyBuild,
  FALLBACK_SP,
  FALLBACK_TIMINGS,
  parseRot,
  simulate,
  statAt,
  trackDamage,
  type Build,
} from '../src/index.js';
import { describeWithBundle, teamOf } from './support/bundle.js';

const MAXED = { basic: 12, battle: 12, combo: 12, ultimate: 12 };
const TEAM = 'Mimino, Chen Qianyu, Endministrator';

describeWithBundle("Mimino's Portable Defender", (bundle) => {
  const device = bundle.synergy.devices!.Mimino!;
  const battle = bundle.operators.Mimino!.skills.find((skill) => skill.type === 'Battle Skill')!;
  const at12 = (label: string) => statAt(battle, label, 12)!;
  const build = (key: string): Build => ({ ...emptyBuild(key), skills: MAXED });
  const run = (script: string, regen = 1000, team = TEAM, enemy?: { staggerMeter: number }, buildOf = build) => {
    const rotation = parseRot(`team: ${team}\n${script}`, buildAliases(bundle));
    const sim = simulate(rotation.steps, teamOf(bundle, rotation.team, rotation.steps), FALLBACK_TIMINGS, {
      synergy: bundle.synergy,
      sp: { ...FALLBACK_SP, ...bundle.sp, passiveRegen: regen },
      ultimatesCharged: true,
      ...(enemy ? { target: { ...dummyTarget(bundle, 'Boss'), ...enemy } } : {}),
    });
    return { sim, damage: trackDamage(bundle, { frames: sim.frames, length: sim.real, team: rotation.team }, buildOf, null) };
  };
  const amp = (frame: { target: { debuffs: Array<{ term: string; skill?: string; appliedAt: number; expiresAt: number | null }> } }) =>
    frame.target.debuffs.find((debuff) => debuff.term === 'Physical Amp');
  const codes = (frame: { problems: Array<{ code: string }> }) => frame.problems.map((problem) => problem.code);

  it('a plain BS throws the device, the next one sets it off', () => {
    const { sim, damage } = run('Mimino: BS\nMimino: BS\nMimino: BS');
    expect(sim.frames.map((frame) => frame.step.sequence)).toEqual([1, 2, 1]);
    // The throw deals nothing and applies nothing.
    expect(damage.steps[0]!.parts).toEqual([]);
    expect(sim.frames[0]!.applied).toEqual([]);
    expect(damage.steps[1]!.parts.map((part) => part.label)).toEqual([`${device.name} DMG Multiplier`]);
    expect(sim.frames[1]!.target.vulnerable).toBe(1);
    expect(sim.frames.flatMap(codes)).toEqual([]);
  });

  it('costs 100 SP with 50 back, then 50; energy only for what was spent', () => {
    const { sim } = run('Mimino: BS\nMimino: BS', 0);
    const start = 300;
    expect(sim.frames[0]!.sp).toBeCloseTo(start - 50, 6);
    expect(sim.frames[1]!.sp).toBeCloseTo(start - 100, 6);
    // 6.5 per 100 non-returned SP, to everyone.
    const chen = sim.frames.map((frame) => frame.energy['Chen Qianyu']!);
    expect(chen[1]! - chen[0]!).toBeLessThanOrEqual(3.25 + 1e-9);
  });

  it('the combo sets it off instead: the enhanced explosion lands after its delay', () => {
    const { sim, damage } = run('Mimino: BS\nChen Qianyu: BS\nMimino: CS\nMimino: WAIT 5s');
    const press = sim.frames[2]!;
    expect(codes(press)).toEqual([]);
    expect(press.device).toMatchObject({ skill: device.skill, move: device.enhanced });
    expect(press.device!.landed!.at - press.world).toBeCloseTo(device.delay, 2);
    const zone = amp(sim.frames[3]!) ?? amp(press)!;
    expect(zone.skill).toBe(device.enhanced);
    expect(zone.appliedAt - press.world).toBeCloseTo(device.delay, 2);
    // Chen's Lift became one Vulnerable on the clean target; the explosion adds one.
    expect(sim.frames[3]!.target.vulnerable).toBe(2);
    const blast = damage.steps[2]!.parts.find((part) => part.label.startsWith(`${device.enhanced} DMG Multiplier`));
    expect(blast).toBeDefined();
    expect(damage.steps.flatMap((step) => step.parts).filter((part) => part.label.startsWith(device.name))).toEqual([]);
  });

  it('after the combo the battle skill throws again', () => {
    const { sim } = run('Mimino: BS\nChen Qianyu: BS\nMimino: CS\nMimino: BS');
    expect(sim.frames[3]!.step.sequence).toBe(1);
    expect(codes(sim.frames[3]!)).toEqual([]);
  });

  it('the combo needs the device, and a Lift that lands after it was stuck', () => {
    expect(codes(run('Chen Qianyu: BS\nMimino: CS').sim.frames[1]!)).toEqual(['deviceMissing']);
    const early = run('Chen Qianyu: BS\nMimino: WAIT 2s\nMimino: BS\nMimino: CS').sim.frames[3]!;
    expect(codes(early)).toEqual(['triggerMissing']);
    const late = run('Chen Qianyu: BS\nMimino: WAIT 2s\nMimino: BS\nChen Qianyu: BS\nMimino: CS').sim.frames[4]!;
    expect(codes(late)).toEqual([]);
  });

  it('a stage written against the state of the device is a problem', () => {
    expect(codes(run('Mimino: BS2').sim.frames[0]!)).toEqual(['deviceMissing']);
    expect(codes(run('Mimino: BS1\nMimino: BS1').sim.frames[1]!)).toEqual(['deviceStanding']);
  });

  it('the device falls off on its own', () => {
    const { sim } = run(`Mimino: BS\nMimino: WAIT ${device.seconds! + 1}s\nMimino: BS`);
    expect(sim.frames[2]!.step.sequence).toBe(1);
  });

  it("each zone gives its own Amp for its own time, and a plain one does not replace the enhanced", () => {
    const plain = amp(run('Mimino: BS\nMimino: BS\nMimino: WAIT 1s').sim.frames[2]!)!;
    expect(plain.skill).toBe(device.skill);
    expect(plain.expiresAt! - plain.appliedAt).toBeCloseTo(at12('TEMP DEF-Zone Duration (s)'), 6);
    const both = amp(run('Mimino: BS\nChen Qianyu: BS\nMimino: CS\nMimino: WAIT 2s\nMimino: BS\nMimino: BS\nMimino: WAIT 1s').sim.frames[6]!)!;
    expect(both.skill).toBe(device.enhanced);
    expect(both.expiresAt! - both.appliedAt).toBeCloseTo(at12('Armed DEF-Zone Duration (s)'), 6);
  });

  it("the zone's Physical Amp multiplies a teammate's Physical hit", () => {
    const hit = (script: string) => run(script).damage.steps.at(-1)!.parts.reduce((sum, part) => sum + part.nonCrit, 0);
    // Vulnerable stacks do not touch a basic attack: the Amp is all the difference.
    const bare = hit('Mimino: WAIT 1s\nEndministrator: FIN');
    const under = hit('Mimino: BS\nMimino: BS\nMimino: WAIT 1s\nEndministrator: FIN');
    expect(under / bare).toBeCloseTo(1 + at12('Base Physical Amp'), 6);
  });

  it("the ultimate's Susceptibility from Will stops at its cap", () => {
    const grant = bundle.operators.Mimino!.skills.find((skill) => skill.type === 'Ultimate')!.grants![0]!;
    expect(grant.rows.find((row) => row.per === 'WIL')!.max).toBe('Max Susceptibility from Will');
  });

  const blastOf = (damage: ReturnType<typeof run>['damage']) =>
    damage.steps.flatMap((step) => step.parts).find((part) => part.label.startsWith(`${device.enhanced} DMG Multiplier`))!.nonCrit;
  const SET_OFF = 'Mimino: BS\nChen Qianyu: BS\nEndministrator: WAIT 1.1s\nMimino: CS';

  it('the explosion takes neither its own zone nor a Breach that lands after it', () => {
    const team = 'Mimino, Chen Qianyu, Pogranichnik, Endministrator';
    const alone = blastOf(run(`${SET_OFF}\nEndministrator: WAIT 5s`, 1000, team).damage);
    const later = blastOf(run(`${SET_OFF}\nPogranichnik: BS\nEndministrator: BA`, 1000, team).damage);
    expect(later).toBeCloseTo(alone, 6);
  });

  it('a buff her combo switched on reaches the explosion, whatever comes next', () => {
    const set = bundle.gear.sets['Bonekrusha'] ? 'Bonekrusha' : null;
    expect(set).not.toBeNull();
    const pieces = Object.values(bundle.gear.pieces).filter((piece) => piece.set === set);
    const slot = (type: string) => pieces.find((piece) => piece.type === type)!;
    const worn = (key: string): Build =>
      key === 'Mimino'
        ? { ...build(key), gear: [slot('Gloves'), slot('Armor'), slot('Kit'), null].map((piece) => (piece ? { key: piece.key, tier: 3 } : null)) as Build['gear'] }
        : build(key);
    const last = blastOf(run('Mimino: BS\nChen Qianyu: BS\nMimino: CS', 1000, TEAM, undefined, worn).damage);
    const followed = blastOf(run('Mimino: BS\nChen Qianyu: BS\nMimino: CS\nEndministrator: BA', 1000, TEAM, undefined, worn).damage);
    expect(last).toBeCloseTo(followed, 6);
  });

  it('the explosion that fills the meter goes without the Staggered bonus', () => {
    const script = `${SET_OFF}\nEndministrator: WAIT 5s`;
    const plain = blastOf(run(script).damage);
    const broke = run(script, 1000, TEAM, { staggerMeter: 24 });
    expect(broke.sim.frames.some((frame) => frame.target.staggered)).toBe(true);
    expect(broke.sim.frames.find((frame) => frame.device)!.device!.landed!.staggered).toBe(false);
    expect(blastOf(broke.damage)).toBeCloseTo(plain, 6);
  });

  it('Protection stands as long as the Amp of the same zone', () => {
    const { sim } = run('Mimino: BS\nMimino: BS\nMimino: WAIT 1s');
    const debuffs = sim.frames[2]!.target.debuffs;
    const until = amp(sim.frames[2]!)!.expiresAt;
    expect(debuffs.find((debuff) => debuff.term === 'Protect')!.expiresAt).toBe(until);
    expect(debuffs.filter((debuff) => debuff.source === 'Mimino' && debuff.expiresAt == null)).toEqual([]);
  });

  it('a device that falls off while the press waits for SP is gone', () => {
    const waiting = (last: string) =>
      run(`Mimino: BS\nMimino: WAIT 17s\nChen Qianyu: BS\nChen Qianyu: BS\nChen Qianyu: BS\nMimino: ${last}`, 8).sim.frames.at(-1)!;
    const plain = waiting('BS');
    expect(plain.world).toBeGreaterThan(device.seconds!);
    expect(plain.step.sequence).toBe(1);
    expect(codes(plain)).toEqual([]);
    expect(codes(waiting('BS2'))).toEqual(['deviceMissing']);
  });

  it('an optional throw skipped over a standing device leaves the second press alone', () => {
    const { sim } = run('Mimino: BS1\nMimino: BS1~\nMimino: BS2');
    expect(sim.frames.map((frame) => frame.step.sequence)).toEqual([1, 2]);
    expect(sim.skipped.map((item) => item.reason.code)).toEqual(['deviceStanding']);
  });

  it('the palette names the presses, not the explosions', () => {
    const names = actionsFor(bundle.operators.Mimino!).filter((action) => action.kind === 'BS').map((action) => action.name);
    expect(names).toEqual([`${battle.name}: Zone Marking`, `${battle.name}: Zone Purging`]);
  });
});
