/**
 * The MCP server: five tools over the engine.
 *
 * Descriptions are written for the model that calls them: what the tool is
 * for, what to pass, what comes back. Outputs are compact text, not JSON
 * dumps. Input is validated by the schemas here; names are resolved by the
 * tools themselves, with "did you mean" on a miss.
 *
 * Logging is the tool name, duration and ok/error. Never arguments: a
 * rotation and a UID are the user's, and the site promises a rotation in a
 * link never reaches a server.
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';

import { ENEMY_CLASSES } from '../../engine/src/index.js';

import { Enka } from './enka.js';
import { InputError, KINDS } from './names.js';
import { BusyError, TimeoutError, type Limiter, type Runner, type ToolName } from './runner.js';
import { LIMITS } from './tools.js';

export const VERSION = '0.1.0';

export interface ServerDeps {
  runner: Runner;
  limiter: Limiter;
  enka: Enka;
  log: (line: string) => void;
}

const level = (low: number, high: number, what: string) => z.number().int().min(low).max(high).describe(what);

const buildSpec = z
  .object({
    potential: level(0, 5, 'Potential 0-5').optional(),
    level: level(1, 90, 'Operator level 1-90 (elite follows it unless given)').optional(),
    elite: level(0, 4, 'Elite (promotion) 0-4').optional(),
    skills: z
      .union([
        level(1, 12, 'All four skill levels at once'),
        z
          .object({
            basic: level(1, 12, 'Basic attack level').optional(),
            battle: level(1, 12, 'Battle skill level').optional(),
            combo: level(1, 12, 'Combo skill level').optional(),
            ultimate: level(1, 12, 'Ultimate level').optional(),
          })
          .strict(),
      ])
      .describe('Skill levels 1-12 (9 = level 9, 10-12 = mastery M1-M3): one number for all, or per skill')
      .optional(),
    weapon: z.string().max(80).describe('Weapon name (EN/RU); must match the operator\'s weapon type').optional(),
    weapon_rank: level(1, 9, 'Skill level of every weapon component, the "n/9" the game shows (1-9); default 9').optional(),
    weapon_level: level(1, 90, 'Weapon level 1-90').optional(),
    gear: z
      .array(z.string().max(80))
      .max(4)
      .describe('Up to 4 gear piece names: one gloves, one armor, two kits. Three pieces of a set turn its bonus on')
      .optional(),
  })
  .strict()
  .describe('A build, laid over the operator\'s showcase build when a uid is given and the operator is on display, else over the starter build');

const uid = z
  .string()
  .max(200)
  .describe(
    "The player's Enka.Network Endfield showcase: a UID (6-12 digits) or a link https://enka.network/ef/<UID>/. " +
      'Only operators on display are read; the rest use starter builds.',
  );

const enemy = z.string().max(120).describe('Enemy name (EN/RU; search kind "enemy"). Omit for the dummy (DEF 100, no RES)');

export function createServer(deps: ServerDeps): McpServer {
  const server = new McpServer(
    { name: 'andresbench', title: "Andre's Bench — Arknights: Endfield rotation engine", version: VERSION },
    {
      instructions:
        "Andre's Bench simulates Arknights: Endfield rotations: order of presses in, timing, problems, damage and a link to the site's track out. " +
        'Start with `notation` once per conversation: it explains the .rot format and the loop. Then: `search`/`operator` to plan, ' +
        '`simulate` to check and score, fix problems, and give the user the link `simulate` returns. Say which builds were facts and which were starter stand-ins.',
    },
  );

  const call = async (tool: ToolName, args: Record<string, unknown>, uidSource?: string): Promise<CallToolResult> => {
    const started = performance.now();
    let status = 'error';
    try {
      let showcase = null;
      if (uidSource) {
        const id = Enka.uid(uidSource);
        showcase = { uid: id, payload: await deps.enka.fetch(id) };
      }
      const outcome = await deps.limiter.run(() => deps.runner.run({ tool, args, showcase }));
      if (outcome.ok) {
        status = 'ok';
        return { content: [{ type: 'text', text: outcome.text }] };
      }
      status = outcome.input ? 'input-error' : 'error';
      return { content: [{ type: 'text', text: outcome.error }], isError: true };
    } catch (error) {
      if (error instanceof InputError || error instanceof BusyError || error instanceof TimeoutError) {
        status = error instanceof InputError ? 'input-error' : error instanceof BusyError ? 'busy' : 'timeout';
        return { content: [{ type: 'text', text: error.message }], isError: true };
      }
      return { content: [{ type: 'text', text: `internal error: ${(error as Error).message}` }], isError: true };
    } finally {
      deps.log(`tool=${tool} ms=${Math.round(performance.now() - started)} ${status}`);
    }
  };

  server.registerTool(
    'notation',
    {
      title: 'Rotation notation and workflow',
      description:
        'Read this first. The .rot rotation notation (team order, actions BA/FS/FIN/DIVE/BS/CS/ULT/DODGE/WAIT, stages, modifiers, ' +
        'variants and cycles), how the engine places presses (order, not time: each at the earliest allowed moment), how to read its ' +
        'numbers (fact / assumption / not counted), and the loop: write -> simulate -> fix problems -> give the user the link.',
      inputSchema: {},
      annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
    },
    async () => call('notation', {}),
  );

  server.registerTool(
    'search',
    {
      title: 'Find operators, weapons, gear, sets, enemies',
      description:
        'Look up names in the game data by English name, Russian name, key or alias (case and spaces ignored; partial names work). ' +
        'Returns kind, display name, the key to use, and one line of facts each. Use it to check spelling before writing a rotation or a build.',
      inputSchema: {
        query: z.string().max(120).describe('Part of a name, any language; empty lists everything of the kind'),
        kind: z.enum(KINDS).describe('Limit to one kind: operator, weapon, gear (a piece), set (a gear set), enemy').optional(),
      },
      annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
    },
    async (args) => call('search', args),
  );

  server.registerTool(
    'operator',
    {
      title: "An operator's kit for rotation planning",
      description:
        "Everything needed to plan an operator's part of a rotation: rarity, class, element, weapon type; per skill (BA, BS, CS, ULT) its name, " +
        'SP cost, ultimate energy cost and gain, cooldown, hit count, durations, what it applies or consumes, the COMBO TRIGGER with the ' +
        'operators who can provide it, the skill text; whose combos this operator helps open; talents and potentials in one line each.',
      inputSchema: { name: z.string().max(120).describe('Operator name (EN/RU/alias)') },
      annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
    },
    async (args) => call('operator', args),
  );

  server.registerTool(
    'simulate',
    {
      title: 'Simulate a rotation',
      description:
        'Play a .rot rotation in the engine the site uses. Returns per variant: duration and waiting share; PROBLEMS per step (combo ' +
        'without its trigger, short of SP or energy, on cooldown, expired); damage, DPS and per-operator shares (expected, crit averaged); ' +
        'the timeline with what opened each combo and what each step applied; waits with reasons; verdicts that depend on unmeasured ' +
        'durations; the full not-counted list; which build each operator used and whether it is a fact (showcase, given) or a starter ' +
        'stand-in; and a link that opens the rotation on https://andresbench.moe/ track. ' +
        `Limits: ${LIMITS.rotBytes / 1024} KB of text, ${LIMITS.steps} steps.`,
      inputSchema: {
        rot: z.string().max(LIMITS.rotBytes).describe('The rotation in .rot notation (see the notation tool)'),
        enemy: enemy.optional(),
        dummy: z
          .enum(ENEMY_CLASSES)
          .describe('With no enemy: give the dummy the stagger meter typical of this class, so it can be staggered and Finishers played')
          .optional(),
        uid: uid.optional(),
        builds: z
          .record(z.string().max(120), buildSpec)
          .describe('Builds by operator name, e.g. {"Chen Qianyu": {"potential": 2, "skills": 10, "weapon": "Forgeborn Scathe"}}')
          .optional(),
      },
      annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true },
    },
    async ({ uid: source, ...args }) => call('simulate', args, source),
  );

  server.registerTool(
    'damage',
    {
      title: "One build's damage per hit",
      description:
        "Per-hit damage of one operator's build, as the site's build editor shows it: every damage row of BA/BS/CS/ULT with multiplier, hit " +
        'count, non-crit, crit and expected damage, per-cast sums, the stat sheet, triggered effects left out of the bare numbers, and what ' +
        'is not counted. No team buffs: use simulate for a rotation.',
      inputSchema: {
        operator: z.string().max(120).describe('Operator name (EN/RU/alias)'),
        enemy: enemy.optional(),
        uid: uid.optional(),
        build: buildSpec.optional(),
        staggered: z.boolean().describe('Compute against a staggered target (+30 %, finisher rows at full)').optional(),
      },
      annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true },
    },
    async ({ uid: source, ...args }) => call('damage', args, source),
  );

  return server;
}
