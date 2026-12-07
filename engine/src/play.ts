/**
 * A whole rotation, played: parse, split into variants, simulate each with
 * its sensitivity passes, and add up the track's damage.
 *
 * `run.ts` turns bundle data into simulation options; this file is the walk
 * the callers used to write themselves around it. The CLI (`sim.ts`) and the
 * MCP server (`mcp/`) both print what this returns, so they cannot drift on
 * which team, which builds or which verdicts a rotation gets. The app's
 * track (`app/src/track.ts`) wires the same calls in the same order:
 * `teamWithBuilds` is its `teamFor`, and `potentialOf` its `potentialFor`.
 */

import { showcaseBuild, type Build } from './build.js';
import type { Bundle } from './bundle.js';
import { openedBy, type Message } from './messages.js';
import { buildAliases, parseRot, type Rotation, type RotStep } from './rot.js';
import { reactionBonusFor, rosterPotential, simModifiersFor, simulateVariant, targetFor, type VariantRun } from './run.js';
import { spAt, splitVariants, teamFromRoster, type Frame, type Target, type TeamMember } from './simulate.js';
import { refusedDamage, trackDamage, type TrackDamage } from './trackDamage.js';

/** What a build overrides in a team member: the app's edited build, as the track reads it. */
export type MemberBuild = Pick<Build, 'level' | 'elite' | 'skills'> & { potential?: number };

/**
 * The squad in team-position order (`teamFromRoster`), with level, elite and
 * skill levels taken from `builds` where one is given. Operators without a
 * build keep what the roster says, or the starter build's skills without
 * one: the levels `showcaseBuild` computes their damage at.
 */
export function teamWithBuilds(
  bundle: Bundle,
  order: string[],
  steps: RotStep[],
  builds: Record<string, MemberBuild | undefined> = {},
): Map<string, TeamMember> {
  const team = teamFromRoster(bundle, order, steps);
  for (const member of team.values()) {
    const build = builds[member.key];
    if (!build) continue;
    member.level = build.level;
    member.elite = build.elite;
    member.skills = build.skills;
  }
  return team;
}

/** Potential for the effects layer: the given build first, then the roster, else 0. */
export function potentialOf(bundle: Bundle, builds: Record<string, MemberBuild | undefined> = {}): (key: string) => number {
  const roster = rosterPotential(bundle);
  return (key) => builds[key]?.potential ?? roster(key);
}

export interface PlayOptions {
  /** An enemy key; unknown or null plays the dummy. */
  enemyKey?: string | null;
  /** With no enemy: the dummy takes this class's typical stagger meter (`dummyTarget`). */
  dummyClass?: string | null;
  /**
   * Whole builds that override the roster, as the app's edited builds do.
   * Everyone else plays `showcaseBuild`: the roster's entry, or the starter.
   */
  builds?: Record<string, Build>;
  /**
   * Strict mode (`SimulateOptions.strict`): a written press the game would
   * refuse is not played. Overrides the rotation's `refused: skip` line.
   */
  strict?: boolean;
}

/** One step of the timeline, with what the CLI and the server print next to it. */
export interface TimelineRow {
  /**
   * `null` — the step was not played: an optional one skipped (`skipped`),
   * or a written one the game refuses (its problem is `notPlayed`).
   */
  frame: Frame | null;
  step: RotStep;
  /** World time the press came; for a skipped step, when it would have. */
  at: number;
  /** SP right after the step resolved; for a skipped step, SP at that moment. */
  sp: number;
  problems: Message[];
  /** An optional step the game would not let be pressed, and why: not played, and not a problem. */
  skipped?: Message;
  /** The trigger verdict, when it names what opened the combo. */
  openedBy?: Message;
  /** What the step put on the target. */
  applies?: Message;
}

/** A verdict that changes when the unmeasured action durations are scaled. */
export interface FragileVerdict {
  key: string;
  passes: Array<{ scale: number; verdict: Message | undefined }>;
}

export interface PlayedVariant {
  variant: string | null;
  steps: RotStep[];
  team: Map<string, TeamMember>;
  run: VariantRun;
  damage: TrackDamage;
  /** Every step in order, skipped optional steps included. */
  timeline: TimelineRow[];
  /** Optional steps that were skipped (`SimulationResult.skipped`), as `stepSkippedOptional` messages. */
  skipped: Message[];
  /** Damage directly from steps played with a problem the game would refuse (`refusedDamage`); 0 in strict mode. */
  refused: { damage: number; steps: number };
  fragile: FragileVerdict[];
}

export interface PlayedRotation {
  rotation: Rotation;
  target: Target;
  /** The build each operator's damage was computed with. */
  buildOf: (key: string) => Build;
  variants: PlayedVariant[];
}

/** Plays every variant of a rotation the way the app's track does. */
export function playRotation(bundle: Bundle, source: string | Rotation, options: PlayOptions = {}): PlayedRotation {
  const rotation = typeof source === 'string' ? parseRot(source, buildAliases(bundle)) : source;
  const builds = options.builds ?? {};
  const buildOf = (key: string): Build => builds[key] ?? showcaseBuild(key, bundle);
  const potential = potentialOf(bundle, builds);
  const enemyKey = options.enemyKey && bundle.enemies[options.enemyKey] ? options.enemyKey : null;
  const target = targetFor(bundle, enemyKey, options.dummyClass ?? null);

  const variants = splitVariants(rotation.steps).map((part): PlayedVariant => {
    const team = teamWithBuilds(bundle, rotation.team, part.steps, builds);
    const run = simulateVariant(bundle, part.steps, team, {
      target,
      priority: rotation.priority,
      controlled: rotation.controlled ?? null,
      // The rotation's own `ultimates:` and `sp:` lines, as the app reads them.
      ultimatesCharged: rotation.ultimatesCharged ?? false,
      unlimitedSp: rotation.unlimitedSp ?? false,
      strict: options.strict ?? rotation.strict ?? false,
      reactionBonus: reactionBonusFor(bundle, team, potential),
      modifiers: simModifiersFor(bundle, team, potential, buildOf),
    });
    const damage = trackDamage(
      bundle,
      { frames: run.result.frames, length: run.result.real, team: [...team.keys()], target },
      buildOf,
      enemyKey,
    );
    const played = run.result.frames.map((frame): TimelineRow => {
      const trigger = openedBy(frame.verdicts.get(`${frame.step.index}:trigger`));
      const applies = frame.verdicts.get(`${frame.step.index}:applies`);
      return {
        frame,
        step: frame.step,
        at: frame.world,
        sp: frame.sp,
        problems: frame.problems,
        ...(trigger ? { openedBy: trigger } : {}),
        ...(applies ? { applies } : {}),
      };
    });
    const skippedRows = run.result.skipped.map(
      (item): TimelineRow => ({
        frame: null,
        step: item.step,
        at: item.at,
        sp: spAt(run.result.spTimeline, item.at, run.result.regen),
        problems: [],
        skipped: item.reason,
      }),
    );
    // In the order of the file: a skipped step stands where it was written.
    const position = new Map(part.steps.map((step, index) => [step.index, index]));
    const refusedRows = run.result.notPlayed.map(
      (item): TimelineRow => ({
        frame: null,
        step: item.step,
        at: item.at,
        sp: spAt(run.result.spTimeline, item.at, run.result.regen),
        problems: [item.reason],
      }),
    );
    const timeline = [...played, ...skippedRows, ...refusedRows].sort(
      (a, b) => (position.get(a.step.index) ?? 0) - (position.get(b.step.index) ?? 0),
    );
    const skipped = run.result.skipped.map(
      (item): Message => ({ code: 'stepSkippedOptional', step: item.step.index, reason: item.reason }),
    );
    const fragile = run.fragile.map((key) => ({
      key,
      passes: run.passes.map((pass) => ({ scale: pass.scale, verdict: pass.verdicts.get(key) })),
    }));
    return {
      variant: part.variant,
      steps: part.steps,
      team,
      run,
      damage,
      timeline,
      skipped,
      refused: refusedDamage(run.result.frames, damage),
      fragile,
    };
  });

  return { rotation, target, buildOf, variants };
}
