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

import { ENEMY_CLASSES, SPEC_FIELDS } from '../../engine/src/index.js';

import { Enka } from './enka.js';
import { InputError, KINDS } from './names.js';
import { BusyError, TimeoutError, type Limiter, type Runner, type ToolName } from './runner.js';
import { GEAR_SLOTS } from './optimize.js';
import { LIMITS } from './tools.js';

export const VERSION = '0.1.0';

export interface ServerDeps {
  runner: Runner;
  limiter: Limiter;
  enka: Enka;
  log: (line: string) => void;
}

const level = (low: number, high: number, what: string) => z.number().int().min(low).max(high).describe(what);

/** The `builds` entry the tools accept: `engine/src/buildSpec.ts` (`BuildSpec`) is its type, and `buildToSpec` writes it. */
export const buildSpec = z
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
    weapon: z.string().max(80).nullable().describe('Weapon name (EN/RU); must match the operator\'s weapon type; null — no weapon').optional(),
    weapon_rank: level(1, 9, 'Skill level of EVERY weapon component at once, the named skill included, the "n/9" the game shows (1-9). Usually give weapon_potential instead').optional(),
    weapon_potential: level(
      0,
      5,
      'Weapon potential (duplicates) 0-5 with a perfect essence: stat components 9/9, the named weapon skill 4/9 + 1 per potential. Default for a given weapon: 0, a single copy',
    ).optional(),
    weapon_level: level(1, 90, 'Weapon level 1-90').optional(),
    weapon_columns: z
      .record(z.string().max(80), level(1, 9, 'Skill level 1-9').nullable())
      .describe('Skill level of each weapon component by its name, e.g. {"ATK [L]": 9}; null — not known (its effect is not counted). Wins over weapon_rank for the components it lists')
      .optional(),
    gear: z
      .array(
        z.union([
          z.string().max(80),
          z
            .object({
              name: z.string().max(80).describe('Gear piece name'),
              tier: level(1, 9, 'Upgrade tier as the site shows it, 1 to the piece\'s maximum (usually 4); default the top').optional(),
              slot: level(1, 4, 'Slot 1-4 (gloves, armor, kit, kit); default: the first free slot of the piece\'s type').optional(),
            })
            .strict(),
        ]),
      )
      .max(4)
      .describe(
        'Up to 4 gear pieces, each a name or {name, tier, slot}: one gloves, one armor, two kits. Three pieces of a set turn its bonus on. ' +
          'A bare name is assumed at the top upgrade tier',
      )
      .optional(),
    talent_nodes: z
      .object({
        attribute: level(0, 10, 'Open tiers of the attribute talent'),
        passive: z.array(level(0, 10, 'Open tier of this talent')).max(20),
      })
      .strict()
      .nullable()
      .describe('Unlocked talent nodes, as the site copies them; null or absent — every tier the elite allows')
      .optional(),
    site_defaults: z
      .array(z.enum(SPEC_FIELDS))
      .describe('Fields the site had only from defaults, not from the game or the player: they stay assumptions. Copied from the site, never written by hand')
      .optional(),
  })
  .strict()
  .describe(
    "A build, laid over the operator's showcase build when a uid is given and the operator is on display, else over the starter build. " +
      "The site's \"Copy for AI\" writes a whole one (every field): paste it as it is",
  );

const uid = z
  .string()
  .max(200)
  .describe(
    "The player's Enka.Network Endfield showcase: a UID (6-12 digits) or a link https://enka.network/ef/<UID>/. " +
      'Only operators on display are read; the rest use starter builds. Builds the player set on the site are not there: ask for "Copy for AI" instead.',
  );

const enemy = z.string().max(120).describe('Enemy name (EN/RU; search kind "enemy"). Omit for the dummy (DEF 100, no RES)');

export function createServer(deps: ServerDeps): McpServer {
  const server = new McpServer(
    { name: 'andresbench', title: "Andre's Bench — Arknights: Endfield rotation engine", version: VERSION },
    {
      instructions:
        "Andre's Bench simulates Arknights: Endfield rotations: order of presses in, timing, problems, damage and a link to the site's track out. " +
        'Start with `notation` once per conversation: it explains the .rot format and the loop. Then: `search`/`operator` to plan, ' +
        '`simulate` to check and score, fix problems, and give the user the link `simulate` returns. Say which builds were facts and which were starter stand-ins. ' +
        'For the best weapon and gear, `optimize` searches them in one call.',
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
        'without its trigger, short of SP or energy, on cooldown, expired; a press the game would refuse is played with its PROBLEM by default, and NOT PLAYED in strict mode); optional steps (`~`) the game would not let be pressed, as ' +
        'SKIPPED OPTIONAL (not played, not problems); damage, DPS and per-operator shares (expected, crit averaged), and, when a written step ' +
        'is one the game would refuse, a "Playable only" line with the numbers without those presses, and, when a weapon skill, set bonus ' +
        'or operator\'s talents have no effect layout, a NOTE line that the numbers leave them out; ' +
        'the timeline with what opened each combo and what each step applied; waits with reasons; verdicts that depend on unmeasured ' +
        'durations; the full not-counted list; which build each operator used and whether it is a fact (showcase, given) or a starter ' +
        'stand-in; and a link that opens the rotation on https://andresbench.moe/ track. ' +
        'Builds, three ways. (1) The user pastes the block the site\'s "Copy for AI" button writes on the track: it holds their own ' +
        'builds, exact (weapon skill levels, gear tiers), as JSON; pass that JSON as `builds` unchanged. (2) `uid`: an Enka showcase, which ' +
        'lists ONLY the operators on display. (3) The user describes them in words ("Endministrator P2, skills 10, <weapon>, <gear>"): ' +
        'put that in `builds`. When the user has builds on the site, ask them to press "Copy for AI" next to "copy link" on the track and ' +
        'paste the block, instead of asking for a UID. ' +
        `Limits: ${LIMITS.rotBytes / 1024} KB of text, ${LIMITS.steps} steps.`,
      inputSchema: {
        rot: z.string().max(LIMITS.rotBytes).describe('The rotation in .rot notation (see the notation tool)'),
        enemy: enemy.optional(),
        dummy: z
          .enum(ENEMY_CLASSES)
          .describe('With no enemy: give the dummy the stagger meter typical of this class, so it can be staggered and Finishers played')
          .optional(),
        strict: z
          .boolean()
          .describe(
            'Use it to see what the rotation does without presses the game would refuse (an ultimate not charged, a combo without its ' +
              'trigger): they are not played and add nothing. By default they are played as written, with their PROBLEM. Overrides the ' +
              "file's `refused: skip` line",
          )
          .optional(),
        uid: uid.optional(),
        builds: z
          .record(z.string().max(120), buildSpec)
          .describe(
            "Builds by operator name: the JSON the site's \"Copy for AI\" gives (paste it as it is), or what the user says in words, e.g. " +
              '{"Chen Qianyu": {"potential": 2, "skills": 10, "weapon": "Forgeborn Scathe"}}; with a uid, laid over the showcase build',
          )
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
        'is not counted. No team buffs: use simulate for a rotation. The build can come from the site\'s "Copy for AI" block (the user presses ' +
        '"Copy build for AI" in the build editor and pastes it: pass the operator\'s JSON as `build`), from a uid (an Enka showcase lists ONLY ' +
        'the operators on display), or from the user\'s words in `build` (potential, level, skill levels, weapon, gear). ' +
        'To find the best weapon or gear, call `optimize` once instead of calling this tool in a loop.',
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

  server.registerTool(
    'optimize',
    {
      title: 'Find the best weapon and gear for an operator',
      description:
        'Searches every weapon of the operator\'s type and every gear piece in the game data (4 slots: gloves, armor, two kits; ' +
        'set bonuses at 3 pieces) for the build that maximizes the TEAM\'s damage in a given rotation, in one call. Use this instead of ' +
        'calling damage or simulate in a loop. Returns the top 5 with the change against the starting build (weapon, each slot), the ' +
        'damage delta, the operator\'s own share, active set bonuses, the assumptions, a ready `builds` spec to check each with simulate, ' +
        'and the rotation\'s link. The starting build is the uid showcase or `build` (else the starter stand-in); the search is over ALL ' +
        'items, not the player\'s inventory (Enka shows only equipped items): ask what they own and pass the rest in `exclude`, or cap ' +
        'rarity. A weapon\'s named skill or a set bonus with no effect layout written is marked "Not modeled": its effect is NOT in the ' +
        'number, so it is compared on stats only. Without `rot` it optimizes a labelled proxy (one cast of each skill alone), not rotation damage.',
      inputSchema: {
        operator: z.string().max(120).describe('The operator to optimize (EN/RU/alias); must play in `rot`'),
        rot: z.string().max(LIMITS.rotBytes).describe('The rotation in .rot notation; omit for the proxy objective').optional(),
        enemy: enemy.optional(),
        dummy: z.enum(ENEMY_CLASSES).describe('With no enemy: the dummy with the stagger meter typical of this class').optional(),
        uid: uid.optional(),
        build: buildSpec.optional(),
        builds: z.record(z.string().max(120), buildSpec).describe('Teammates\' builds by operator name, as simulate takes them').optional(),
        max_weapon_rarity: level(3, 6, 'Suggest no weapon above this rarity').optional(),
        max_gear_rarity: level(1, 5, 'Suggest no gear piece above this rarity').optional(),
        keep_weapon: z.boolean().describe('Keep the starting build\'s weapon; search gear only').optional(),
        keep_gear: z
          .array(z.enum(GEAR_SLOTS))
          .max(4)
          .describe('Slots that keep the starting build\'s piece: gloves, armor, kit1, kit2')
          .optional(),
        exclude: z
          .array(z.string().max(80))
          .max(200)
          .describe('Weapons, gear pieces or whole gear sets (by name) never to suggest: e.g. what the player does not own')
          .optional(),
        weapon_potential: level(0, 5, 'Potential assumed for a weapon the starting build does not wield, with a perfect essence: the named skill at 4/9 + 1 per potential (default 0, a single copy)').optional(),
        weapon_rank: level(1, 9, 'Instead of weapon_potential: one skill level for every component of a suggested weapon (1-9)').optional(),
        distinct_kits: z.boolean().describe('Forbid the same kit in both kit slots (the game allows it; default false)').optional(),
      },
      annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true },
    },
    async ({ uid: source, ...args }) => call('optimize', args, source),
  );

  return server;
}
