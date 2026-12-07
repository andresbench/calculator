/**
 * Optional steps (`~`): «press if ready»; and written steps the game refuses.
 *
 * An optional step the game would not let be pressed when the sequence gets
 * there — an ultimate not charged, a combo without its trigger or on
 * cooldown, a battle skill short of SP — is skipped: no frame, no damage, no
 * SP, energy or time, and a `stepSkippedOptional` verdict instead of a
 * problem. It does not wait.
 *
 * The same step without `~` is played as written, with its problem, and the
 * damage it deals directly is counted apart (`PlayedVariant.refused`). In
 * strict mode (`refused: skip`, `PlayOptions.strict`) it is not played either
 * when the game refuses the press (`UNPRESSABLE`), but it is a problem
 * (`notPlayed`). SP and cooldowns only delay it: it waits for them, as it
 * always did.
 *
 * Teams play explicit starter builds: tests do not read the roster.
 */

import { expect, it } from 'vitest';

import {
  buildAliases,
  formatMessage,
  formatRot,
  parseRot,
  playRotation,
  starterBuild,
  UNPRESSABLE,
  type Build,
  type Bundle,
  type PlayedVariant,
} from '../src/index.js';
import { describeWithBundle } from './support/bundle.js';

const TEAM = ['Chen Qianyu', 'Rossi', 'Akekuri', 'Lifeng'];

function play(bundle: Bundle, lines: string[], head: string[] = []): PlayedVariant {
  const builds: Record<string, Build> = Object.fromEntries(TEAM.map((key) => [key, starterBuild(key, bundle)]));
  const played = playRotation(bundle, [`team: ${TEAM.join(', ')}`, ...head, ...lines].join('\n'), { builds });
  return played.variants[0]!;
}

const playedIndices = (part: PlayedVariant): number[] => part.run.result.frames.map((frame) => frame.step.index);

describeWithBundle('optional steps are pressed only when the game allows it', (bundle) => {
  it('an optional ultimate that is not charged is skipped, not played', () => {
    const part = play(bundle, ['Lifeng: BS', 'Chen Qianyu: ULT~', 'Lifeng: BA']);
    const { result } = part.run;
    expect(playedIndices(part)).toEqual([1, 3]);
    expect(result.skipped).toHaveLength(1);
    expect(result.skipped[0]!.step.index).toBe(2);
    expect(result.skipped[0]!.reason.code).toBe('ultimateNotCharged');
    // A skip is not a problem.
    expect(part.timeline.flatMap((row) => row.problems)).toEqual([]);
    // The timeline keeps it in its place, without a frame.
    const row = part.timeline[1]!;
    expect(row.step.index).toBe(2);
    expect(row.frame).toBeNull();
    expect(row.skipped?.code).toBe('ultimateNotCharged');
    expect(part.skipped).toEqual([{ code: 'stepSkippedOptional', step: 2, reason: result.skipped[0]!.reason }]);
    expect(formatMessage(part.skipped[0]!)).toMatch(/^step 2 \(optional\) skipped: ultimate not charged: needs \d+, has \d+\.\d$/);
    // No damage of Chen's at all.
    expect(part.damage.byOperator.find((item) => item.key === 'Chen Qianyu')?.damage ?? 0).toBe(0);
  });

  it('the same ultimate without ~ is played with its problem, and its own damage is counted apart', () => {
    const part = play(bundle, ['Lifeng: BS', 'Chen Qianyu: ULT', 'Lifeng: BA']);
    expect(playedIndices(part)).toEqual([1, 2, 3]);
    expect(part.run.result.notPlayed).toEqual([]);
    expect(part.timeline[1]!.problems.map((problem) => problem.code)).toEqual(['ultimateNotCharged']);
    const chen = part.damage.byOperator.find((item) => item.key === 'Chen Qianyu')!.damage;
    expect(chen).toBeGreaterThan(0);
    expect(part.refused).toEqual({ damage: part.damage.steps[1]!.total, steps: 1 });
    expect(part.refused.damage).toBe(chen);
    // Nothing refused: nothing counted apart.
    expect(play(bundle, ['Lifeng: BS', 'Lifeng: BA']).refused).toEqual({ damage: 0, steps: 0 });
  });

  it('in strict mode the same ultimate is not played, and is a problem', () => {
    const part = play(bundle, ['Lifeng: BS', 'Chen Qianyu: ULT', 'Lifeng: BA'], ['refused: skip']);
    const without = play(bundle, ['Lifeng: BS', 'Lifeng: BA'], ['refused: skip']);
    expect(part.refused).toEqual({ damage: 0, steps: 0 });
    expect(playedIndices(part)).toEqual([1, 3]);
    expect(part.run.result.skipped).toEqual([]);
    expect(part.skipped).toEqual([]);
    const [refused] = part.run.result.notPlayed;
    expect(refused?.step.index).toBe(2);
    expect(refused?.reason).toMatchObject({ code: 'notPlayed', reasons: [{ code: 'ultimateNotCharged' }] });
    // The timeline keeps it in its place, without a frame, with the problem.
    const row = part.timeline[1]!;
    expect(row.frame).toBeNull();
    expect(row.skipped).toBeUndefined();
    expect(row.problems).toEqual([refused!.reason]);
    expect(formatMessage(row.problems[0]!)).toMatch(/^not played: ultimate not charged: needs \d+, has \d+\.\d$/);
    // It adds nothing: no damage, no buff, no time.
    expect(part.damage.total).toBe(without.damage.total);
    expect(part.run.result.real).toBe(without.run.result.real);
  });

  it('strict mode: `refused: skip` in the file, kept by formatRot; the play option overrides the file', () => {
    const text = [`team: ${TEAM.join(', ')}`, 'refused: skip', 'Lifeng: BS', 'Chen Qianyu: ULT'].join('\n');
    const rotation = parseRot(text, buildAliases(bundle));
    expect(rotation.strict).toBe(true);
    expect(formatRot(rotation, (key) => key)).toContain('refused: skip');
    expect(parseRot('Lifeng: BS').strict).toBeUndefined();
    const builds: Record<string, Build> = Object.fromEntries(TEAM.map((key) => [key, starterBuild(key, bundle)]));
    expect(playRotation(bundle, text, { builds }).variants[0]!.run.result.notPlayed).toHaveLength(1);
    expect(playRotation(bundle, text, { builds, strict: false }).variants[0]!.run.result.notPlayed).toEqual([]);
    const plain = text.replace('refused: skip\n', '');
    expect(playRotation(bundle, plain, { builds, strict: true }).variants[0]!.run.result.notPlayed).toHaveLength(1);
  });

  it('a written battle skill short of SP still waits for it, in strict mode too', () => {
    const lines = ['Chen Qianyu: BS', 'Chen Qianyu: BS', 'Chen Qianyu: BS', 'Chen Qianyu: BS', 'Chen Qianyu: BA'];
    const part = play(bundle, lines, ['refused: skip']);
    expect(part.run.result.notPlayed).toEqual([]);
    expect(part.run.result.waits.some((wait) => wait.step === 4 && wait.reason === 'SP regenerating')).toBe(true);
  });

  it('strict mode: a press refused is left out whatever it would have done, and the stages of its cast go with it', () => {
    const team = ['Arcane', 'Rossi', 'Chen Qianyu', 'Lifeng'];
    const builds: Record<string, Build> = Object.fromEntries(team.map((key) => [key, starterBuild(key, bundle)]));
    const run = (lines: string[]) =>
      playRotation(bundle, [`team: ${team.join(', ')}`, ...lines].join('\n'), { builds, strict: true }).variants[0]!;
    const part = run(['Lifeng: BS', 'Arcane: ULT1 > ULT2', 'Lifeng: BA']);
    expect(playedIndices(part)).toEqual([1, 4]);
    expect(part.run.result.notPlayed.map((item) => item.reason)).toEqual([
      { code: 'notPlayed', reasons: [expect.objectContaining({ code: 'ultimateNotCharged' })] },
      { code: 'notPlayed', reasons: [{ code: 'skippedWithCast', step: 2 }] },
    ]);
    expect(part.damage.total).toBe(run(['Lifeng: BS', 'Lifeng: BA']).damage.total);
  });

  it('an optional ultimate that is charged is played as without ~', () => {
    const head = ['ultimates: charged'];
    const optional = play(bundle, ['Chen Qianyu: ULT~', 'Lifeng: BS'], head);
    const plain = play(bundle, ['Chen Qianyu: ULT', 'Lifeng: BS'], head);
    expect(optional.run.result.skipped).toEqual([]);
    expect(playedIndices(optional)).toEqual([1, 2]);
    expect(optional.run.result.real).toBe(plain.run.result.real);
    expect(optional.damage.total).toBe(plain.damage.total);
    expect(optional.timeline.map((row) => row.sp)).toEqual(plain.timeline.map((row) => row.sp));
  });

  it('a skipped step changes nothing: time, SP, energy and damage are those of the rotation without it', () => {
    const skipped = play(bundle, ['Lifeng: BS', 'Chen Qianyu: ULT~', 'Lifeng: BA', 'Lifeng: FS', 'Chen Qianyu: BS']);
    const without = play(bundle, ['Lifeng: BS', 'Lifeng: BA', 'Lifeng: FS', 'Chen Qianyu: BS']);
    const numbers = (part: PlayedVariant) =>
      part.run.result.frames.map((frame) => ({ world: frame.world, sp: frame.sp, energy: frame.energy, duration: frame.duration }));
    expect(numbers(skipped)).toEqual(numbers(without));
    expect(skipped.run.result.real).toBe(without.run.result.real);
    expect(skipped.run.result.spTimeline).toEqual(without.run.result.spTimeline);
    expect(skipped.damage.total).toBe(without.damage.total);
  });

  it('an optional combo without its trigger is skipped', () => {
    const part = play(bundle, ['Chen Qianyu: CS~', 'Lifeng: BS']);
    expect(playedIndices(part)).toEqual([2]);
    expect(part.run.result.skipped[0]!.reason.code).toBe('triggerMissing');
    // Without ~: played, with the problem; in strict mode not played, and a problem.
    const plain = play(bundle, ['Chen Qianyu: CS', 'Lifeng: BS']);
    expect(playedIndices(plain)).toEqual([1, 2]);
    expect(plain.timeline[0]!.problems.map((problem) => problem.code)).toEqual(['triggerMissing']);
    const strict = play(bundle, ['Chen Qianyu: CS', 'Lifeng: BS'], ['refused: skip']);
    expect(playedIndices(strict)).toEqual([2]);
    expect(strict.timeline[0]!.problems).toEqual([{ code: 'notPlayed', reasons: [expect.objectContaining({ code: 'triggerMissing' })] }]);
  });

  it('an optional combo whose trigger is there is played', () => {
    const part = play(bundle, ['Lifeng: BS', 'Chen Qianyu: CS~', 'Lifeng: BA']);
    expect(part.run.result.skipped).toEqual([]);
    expect(playedIndices(part)).toEqual([1, 2, 3]);
  });

  it('an optional combo on cooldown does not wait for it: skipped', () => {
    const lines = ['Lifeng: BS', 'Chen Qianyu: CS', 'Lifeng: BS', 'Chen Qianyu: CS~', 'Lifeng: BA'];
    const part = play(bundle, lines);
    const [skip] = part.run.result.skipped;
    expect(skip?.step.index).toBe(4);
    expect(skip?.reason.code).toBe('comboNotReady');
    expect(part.run.result.waits.filter((wait) => wait.reason === 'combo cooldown')).toEqual([]);
    // Without ~ the press waits out the cooldown, as it always did; in strict
    // mode it then finds its trigger came while the button was grey, and is
    // not played.
    const plain = play(bundle, lines.map((line) => line.replace('~', '')));
    expect(plain.run.result.waits.some((wait) => wait.step === 4 && wait.reason === 'combo cooldown')).toBe(true);
    const strict = play(bundle, lines.map((line) => line.replace('~', '')), ['refused: skip']);
    expect(strict.run.result.notPlayed.map((item) => item.reason)).toEqual([
      { code: 'notPlayed', reasons: [expect.objectContaining({ code: 'comboTriggerOnCooldown' })] },
    ]);
  });

  it('an optional combo whose trigger lights after the cooldown ends is pressed then (a Final Strike still in flight)', () => {
    const team = ['Perlica', 'Lifeng', 'Chen Qianyu', 'Akekuri'];
    const builds: Record<string, Build> = Object.fromEntries(team.map((key) => [key, starterBuild(key, bundle)]));
    const run = (lines: string[]) =>
      playRotation(bundle, [`team: ${team.join(', ')}`, ...lines].join('\n'), { builds }).variants[0]!;
    // The cooldown ends while Lifeng's second Final Strike swings: the combo lights on its hit.
    const late = ['Lifeng: FS', 'Perlica: CS', 'Lifeng: WAIT 17.5s', 'Lifeng: FS', 'Perlica: CS~'];
    const optional = run(late);
    const plain = run(late.map((line) => line.replace('~', '')));
    expect(optional.run.result.skipped).toEqual([]);
    expect(plain.run.result.notPlayed).toEqual([]);
    expect(optional.timeline.map((row) => row.at)).toEqual(plain.timeline.map((row) => row.at));
    expect(optional.damage.total).toBe(plain.damage.total);
    // The strike's hit lands before the cooldown ends: still grey, skipped.
    const early = run(late.map((line) => line.replace('17.5s', '10s')));
    expect(early.run.result.skipped.map((item) => item.reason.code)).toEqual(['comboNotReady']);
  });

  it('an optional battle skill short of SP does not wait for it: skipped', () => {
    const lines = ['Chen Qianyu: BS', 'Chen Qianyu: BS', 'Chen Qianyu: BS', 'Chen Qianyu: BS~', 'Chen Qianyu: BA'];
    const part = play(bundle, lines);
    const [skip] = part.run.result.skipped;
    expect(skip?.step.index).toBe(4);
    expect(skip?.reason).toMatchObject({ code: 'spShort' });
    expect(part.run.result.waited).toBe(0);
    const plain = play(bundle, lines.map((line) => line.replace('~', '')));
    expect(plain.run.result.waits.some((wait) => wait.step === 4)).toBe(true);
    expect(plain.run.result.skipped).toEqual([]);
  });

  it('the later sequences of a skipped combo go with it', () => {
    const part = play(bundle, ['Rossi: CS1~ > CS2', 'Lifeng: BS']);
    expect(playedIndices(part)).toEqual([3]);
    expect(part.run.result.skipped.map((item) => item.reason.code)).toEqual(['triggerMissing', 'skippedWithCast']);
  });

  it('so do the later stages of a skipped ultimate and battle skill (Arcane, Mi Fu)', () => {
    const arcane = ['Arcane', 'Rossi', 'Chen Qianyu', 'Lifeng'];
    const run = (team: string[], lines: string[]) => {
      const builds: Record<string, Build> = Object.fromEntries(team.map((key) => [key, starterBuild(key, bundle)]));
      return playRotation(bundle, [`team: ${team.join(', ')}`, ...lines].join('\n'), { builds }).variants[0]!;
    };
    const ult = run(arcane, ['Lifeng: BS', 'Arcane: ULT1~ > ULT2', 'Lifeng: BA']);
    expect(ult.run.result.skipped.map((item) => item.reason.code)).toEqual(['ultimateNotCharged', 'skippedWithCast']);
    expect(ult.damage.byOperator.find((item) => item.key === 'Arcane')?.damage ?? 0).toBe(0);

    const mifu = ['Mi Fu', 'Rossi', 'Chen Qianyu', 'Lifeng'];
    const cast = 'Mi Fu: BS1 > BS2 > BS3';
    const bs = run(mifu, [cast, cast, 'Mi Fu: BS1~ > BS2 > BS3', 'Mi Fu: BA']);
    expect(bs.run.result.skipped.map((item) => [item.step.index, item.reason.code])).toEqual([
      [7, 'spShort'],
      [8, 'skippedWithCast'],
      [9, 'skippedWithCast'],
    ]);
    expect(bs.run.result.waited).toBe(0);
    expect(bs.damage.total).toBe(run(mifu, [cast, cast, 'Mi Fu: BA']).damage.total);
  });

  it('a step left out decides nothing about who starts controlled', () => {
    const builds: Record<string, Build> = Object.fromEntries(TEAM.map((key) => [key, starterBuild(key, bundle)]));
    const run = (lines: string[]) =>
      playRotation(bundle, [`team: ${TEAM.join(', ')}`, ...lines].join('\n'), { builds, dummyClass: 'Boss' }).variants[0]!;
    const skipped = run(['Lifeng: FIN~', 'Chen Qianyu: BS', 'Chen Qianyu: BA', 'Chen Qianyu: FS']);
    const without = run(['Chen Qianyu: BS', 'Chen Qianyu: BA', 'Chen Qianyu: FS']);
    expect(skipped.run.result.skipped.map((item) => item.reason.code)).toEqual(['finisherNotStaggered']);
    expect(skipped.run.result.controlled).toBe('Chen Qianyu');
    expect(skipped.damage.total).toBe(without.damage.total);
  });

  it('a skip is a verdict of every sensitivity pass, and one that holds in all of them is not fragile', () => {
    const part = play(bundle, ['Lifeng: BS', 'Chen Qianyu: ULT~', 'Chen Qianyu: BS', 'Chen Qianyu: BS', 'Chen Qianyu: BS~']);
    expect(part.run.result.skipped.map((item) => item.step.index)).toEqual([2, 5]);
    for (const pass of part.run.passes) {
      expect(pass.verdicts.get('2:skipped')?.code, `×${pass.scale}`).toBe('stepSkippedOptional');
      expect(pass.verdicts.get('5:skipped')?.code, `×${pass.scale}`).toBe('stepSkippedOptional');
    }
    expect(part.fragile.map((item) => item.key)).not.toContain('2:skipped');
    expect(part.fragile.map((item) => item.key)).not.toContain('5:skipped');
  });

  it('a skip that flips with the unmeasured durations is fragile, once: not every verdict of the step', () => {
    // Seven dodges (a nominal duration, scaled ×0.5/×1/×2) regenerate the SP
    // for the fourth battle skill at ×1 and ×2, not at ×0.5.
    const dodges = Array<string>(7).fill('Chen Qianyu: DODGE');
    const part = play(bundle, ['Chen Qianyu: BS', 'Chen Qianyu: BS', 'Chen Qianyu: BS', ...dodges, 'Chen Qianyu: BS~', 'Chen Qianyu: BA']);
    expect(part.run.passes.map((pass) => pass.verdicts.get('11:skipped')?.code ?? null)).toEqual(['stepSkippedOptional', null, null]);
    expect(part.fragile.map((item) => item.key)).toEqual(['11:skipped']);
  });

  it('only presses the game refuses skip: slips in the file stay problems', () => {
    for (const code of ['notInTeam', 'noSkill', 'perfectUnused', 'comboOutOfOrder', 'finisherNoMeter', 'deferredExpired'] as const) {
      expect(UNPRESSABLE.has(code), code).toBe(false);
    }
    // `!` on a press with nothing timed is a slip, optional or not.
    const part = play(bundle, ['Lifeng: BS~!']);
    expect(part.run.result.skipped).toEqual([]);
    expect(part.timeline[0]!.problems.map((problem) => problem.code)).toEqual(['perfectUnused']);
  });
});
