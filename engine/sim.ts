#!/usr/bin/env -S npx tsx
/**
 * Checks a rotation with the engine: `npm run sim -- rotations/breach-core.rot`
 *
 * Prints per variant: duration, what it is made of, waits, problems, the
 * damage and DPS the app's track shows, and the list of verdicts that depend
 * on unmeasured action durations. `--caveats` lists what the damage sum
 * leaves out; `--dummy Boss` plays the dummy with a typical boss's stagger
 * meter instead of none; `--strict` leaves out written presses the game
 * would refuse instead of playing them with their problem (`refused: skip`).
 *
 * The waits here are not a stub but derived time. The `.rot` notation
 * records the order of significant actions, not every button press, so
 * there is unrecorded idle time between steps. Cooldowns and SP regen are
 * wiki data, and the engine computes from them how long it had to wait. The
 * larger the waiting share, the less the result depends on the nominal
 * second.
 */

import { readFileSync } from 'node:fs';

import {
  buildAliases,
  ENEMY_CLASSES,
  formatMessage,
  parseRot,
  playRotation,
  targetFor,
  teamFromRoster,
} from './src/index.js';

import { loadBundle } from './load.js';


function main(): void {
  const args = process.argv.slice(2);
  const file = args.find((arg) => !arg.startsWith('--'));
  const enemyIndex = args.indexOf('--enemy');
  const enemyName = enemyIndex >= 0 ? args[enemyIndex + 1] : undefined;
  const caveats = args.includes('--caveats');
  const dummyIndex = args.indexOf('--dummy');
  const dummyClass = dummyIndex >= 0 ? (args[dummyIndex + 1] ?? null) : null;
  const strict = args.includes('--strict');
  if (!file) {
    console.error('Give a file: npm run sim -- rotations/breach-core.rot [--enemy "Name" | --dummy Boss] [--caveats] [--strict]');
    process.exit(1);
  }

  const bundle = loadBundle();
  if (enemyName && !bundle.enemies[enemyName]) {
    console.error(`No enemy "${enemyName}" in the database.`);
    process.exit(1);
  }
  if (dummyClass && !(ENEMY_CLASSES as readonly string[]).includes(dummyClass)) {
    console.error(`No enemy class "${dummyClass}": ${ENEMY_CLASSES.join(', ')}.`);
    process.exit(1);
  }
  const target = targetFor(bundle, enemyName, dummyClass);
  const context = { name: (key: string) => bundle.operators[key]?.name ?? key };
  const say = (message: Parameters<typeof formatMessage>[0] | undefined): string =>
    message ? formatMessage(message, context) : 'undefined';
  const rotation = parseRot(readFileSync(file, 'utf8'), buildAliases(bundle));

  // The order of `team:` is squad position: the game reads it (see TeamMember).
  const team = teamFromRoster(bundle, rotation.team, rotation.steps);

  console.log(rotation.title ?? file);
  console.log(`${rotation.steps.length} steps, team of ${team.size}`);
  console.log(
    target.staggerMeter == null
      ? 'target: dummy, no stagger meter (a finisher cannot be evaluated)'
      : `target: ${target.name}, Stagger HP ${target.staggerMeter}, ` +
          `finisher x${target.finisherMultiplier} and +${target.finisherSp} SP`,
  );
  const basics = Object.values(bundle.sp?.basicAttack ?? {});
  const uncertain = basics.filter((row) => row.uncertain).length;
  console.log(
    basics.length > 0
      ? `timing: chains, skill windows and hits from the client (${basics.length} operators, ${uncertain} ` +
          'uncertain chains); a press comes as soon as it is allowed, other operators in parallel'
      : 'action durations are not measured: see data/endfield/timings.yaml',
  );
  for (const warning of rotation.warnings) console.log(`  ! ${say(warning)}`);

  // The same walk the app's track and the MCP server take (`playRotation`).
  const played = playRotation(bundle, rotation, { enemyKey: enemyName ?? null, dummyClass, ...(strict ? { strict } : {}) });
  for (const part of played.variants) {
    const { result: base } = part.run;
    const damage = part.damage;
    const share = (100 * base.waited) / Math.max(base.real, 0.001);
    console.log(`\n-- variant: ${part.variant ?? 'none'} --`);
    console.log(
      `   ${part.steps.length} steps, ${base.real.toFixed(1)} s, ` +
        `of which ${base.waited.toFixed(1)} s waiting (${share.toFixed(0)} %)` +
        (part.skipped.length > 0 ? `, ${part.skipped.length} optional skipped` : '') +
        (base.notPlayed.length > 0 ? `, ${base.notPlayed.length} NOT PLAYED (problems)` : ''),
    );
    const shares = damage.byOperator
      .filter((row) => row.damage > 0)
      .map((row) => `${context.name(row.key)} ${((100 * row.damage) / Math.max(damage.total, 1)).toFixed(0)} %`);
    console.log(
      `   damage ${Math.round(damage.total).toLocaleString('en-US')}, ` +
        `DPS ${Math.round(damage.dps).toLocaleString('en-US')} (crit averaged; ` +
        `${bundle.roster ? 'builds from the roster' : 'no roster: starter builds — skills 9, a 4★ weapon, AIC Fieldwork'})`,
    );
    if (shares.length > 0) console.log(`   by operator: ${shares.join(', ')}`);
    if (part.refused.steps > 0) {
      console.log(
        `   of which ${Math.round(part.refused.damage).toLocaleString('en-US')} ` +
          `(${((100 * part.refused.damage) / Math.max(damage.total, 1)).toFixed(0)} %) directly from ` +
          `${part.refused.steps} step(s) the game would refuse; --strict plays the rotation without them`,
      );
    }
    if (caveats) {
      console.log(`   not counted (${damage.notCounted.length}):`);
      for (const item of damage.notCounted) {
        console.log(`     ${item.operator ? `${context.name(item.operator)}: ` : ''}${say(item.message)}`);
      }
    } else {
      console.log(`   not counted: ${damage.notCounted.length} caveats (--caveats lists them)`);
    }

    for (const row of part.timeline) {
      const actor = row.step.actor ?? row.step.actorRaw;
      const action = `${row.step.kind}${row.step.sequence ?? ''}`;
      const line =
        `   ${row.at.toFixed(1).padStart(5)} s  ${actor.padEnd(16)} ${action.padEnd(5)}` +
        `  SP ${String(Math.floor(row.sp)).padStart(3)}`;
      const tail = row.skipped
        ? `   skipped (optional): ${say(row.skipped)}`
        : row.problems.length > 0
          ? `   ← ${row.problems.map(say).join('; ')}`
          : row.openedBy
            ? `   opened by: ${say(row.openedBy)}`
            : row.applies
              ? `   applies: ${say(row.applies)}`
              : '';
      console.log(line + tail);
    }

    if (base.waits.length > 0) {
      console.log('   waiting:');
      for (const wait of base.waits) {
        console.log(`     step ${wait.step}: +${wait.seconds.toFixed(1)} s — ${wait.reason}`);
      }
    }

    if (part.fragile.length > 0) {
      console.log(`   depend on the unmeasured action duration (${part.fragile.length}):`);
      for (const { key, passes } of part.fragile) {
        const detail = passes.map((pass) => `×${pass.scale}→${say(pass.verdict)}`).join(', ');
        console.log(`     ${key}: ${detail}`);
      }
    } else {
      console.log('   every verdict survives scaling the action durations');
    }
  }
}

main();
