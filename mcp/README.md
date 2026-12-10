# Andre's Bench MCP server

An [MCP](https://modelcontextprotocol.io/) server over the Andre's Bench
engine, the Arknights: Endfield damage and rotation engine behind
[andresbench.moe](https://andresbench.moe/). Connect it to your AI agent
(Claude Code, Claude Desktop, Cursor or any MCP client) and describe a
rotation in words. The agent writes it in the `.rot` notation, runs it in
the engine, reads the problems, damage and "not counted" list, fixes the
rotation, and gives you a link that opens it on the site's track.

The server uses the same engine code as the site: no second formula.
It reads the bundle the site serves. It never sees your browser's builds
unless you hand them over: press **copy for AI** on the site's track (or
**copy build for AI** in the build editor) and paste the block into the chat.
Builds come from that block (exact), from your Enka showcase UID (only the
operators on display), from what you say in words, or from a starter build
that is marked as a stand-in.

## Tools

| tool | what it does |
|---|---|
| `notation` | The `.rot` reference: team order, actions, stages, modifiers, variants and cycles. Also how the engine places presses (order, not time), how to read its numbers, and the recommended loop. Agents should read it first. |
| `search(query, kind?)` | Finds operators, weapons, gear pieces, gear sets and enemies by English name, Russian name, key or alias. Returns one line of facts per match. |
| `operator(name)` | An operator's kit for planning: per skill the SP cost, energy cost and gain, cooldown, hits, durations, what it applies or consumes, the combo trigger and who can provide it. Also talents and potentials. |
| `simulate(rot, enemy?, dummy?, uid?, builds?)` | Plays the rotation. Per variant it returns the duration and waiting share, problems per step, damage, DPS and shares, the timeline, waits with reasons, verdicts that depend on unmeasured durations, and the full not-counted list. It also says which build each operator used and where it came from, and gives links to the track. |
| `damage(operator, enemy?, uid?, build?, staggered?)` | Per-hit damage of one build, as the site's build editor shows it. |
| `optimize(operator, rot?, enemy?, dummy?, uid?, build?, builds?, max_weapon_rarity?, max_gear_rarity?, keep_weapon?, keep_gear?, exclude?, weapon_potential?, weapon_rank?, distinct_kits?)` | The best weapon and gear for one operator in a rotation (the team's total damage), searched in the engine (`engine/src/optimize.ts`) in one call: the top 5 against the starting build, with the changes per slot, set bonuses, assumptions and a `builds` spec to check each with `simulate`. Over every item in the data, not an inventory. Without `rot`, a labelled proxy. |

A build (`builds` in `simulate` is keyed by operator name) looks like this:

```json
{ "potential": 2, "level": 90, "elite": 4, "skills": 10,
  "weapon": "Forgeborn Scathe", "weapon_potential": 0, "weapon_level": 90,
  "gear": ["AIC Fieldwork CQB Gloves", "AIC Fieldwork CQB Armor", "AIC Fieldwork CQB Hacksaw", "AIC Fieldwork Ember"] }
```

`skills` takes one number for all four skills, or
`{"basic", "battle", "combo", "ultimate"}`, each from 1 to 12.
`weapon_potential` (0-5) is the weapon's potential from duplicates, with a
perfect essence assumed: stat components at 9/9, the named weapon skill at
4/9 for a single copy and one more per duplicate, 9/9 only at 5. It is the
default for a given weapon: 0, a single copy. `weapon_rank` sets one skill
level, the "n/9" shown in the game, for every component at once.

The site's **copy for AI** writes a whole build, every field the engine
reads, so the assistant plays exactly what the track plays:

```json
{ "level": 80, "elite": 4, "potential": 2,
  "skills": {"basic": 6, "battle": 12, "combo": 12, "ultimate": 12},
  "weapon": "Forgeborn Scathe", "weapon_level": 90,
  "weapon_columns": {"Intellect [L]": 9, "ATK [L]": 9, "Twilight: Blazing Wail": 7},
  "gear": [{"name": "AIC Fieldwork CQB Gloves", "tier": 4}, {"name": "AIC Fieldwork CQB Armor", "tier": 2},
           {"name": "AIC Fieldwork CQB Hacksaw", "tier": 4, "slot": 4}],
  "talent_nodes": {"attribute": 4, "passive": [3]},
  "site_defaults": ["elite"] }
```

`weapon_columns` is each component's skill level by name (`null` is not
known, and the effect is not counted); it wins over `weapon_rank` for the
components it lists. A `gear` item is a name (placed by type, top tier) or
`{name, tier, slot}`: `tier` counts from 1 as the build editor shows it,
`slot` (1-4: gloves, armor, kit, kit) is given only where the type alone would
not place the piece. `"weapon": null` is no weapon; `talent_nodes: null` is
every tier the elite allows. `site_defaults` names the fields the site itself
had only from defaults (an elite the showcase does not report): the output
keeps them as assumptions, and labels the rest `given (copied from the
site)`. A build is laid over the operator's showcase build when
a `uid` is given and the operator is on display. Otherwise it is laid over
the starter build: skills 9, a 4★ weapon of the operator's type and the
AIC Fieldwork set. An Enka showcase lists only the operators on display.
Everyone else plays the starter build, and the output says so for each
operator.

### The link

`simulate` returns two links:

* `https://andresbench.moe/#track?rot=…` is the compact form the site's
  own "copy link" writes;
* `https://andresbench.moe/#track?text=…` is a readable form with the `.rot`
  lines joined by `|`.

Both carry the rotation in the address fragment, so it never reaches a
server. The site replays the rotation with the builds stored in your
browser. Its numbers therefore match the agent's only when the builds
match.

Neither link carries the target, the enemy or the dummy: the site opens a
link on the plain dummy. When `simulate` was given an `enemy` or a `dummy`,
it adds a line naming the entry to pick in the site's target list.

## Build

Needs Node 22.

```bash
cd mcp
npm ci
npm run build          # → dist/server.mjs, a single file
npm test               # needs the bundle: python3 tools/ef/export.py
npm run typecheck
```

`dist/server.mjs` is the whole server: the engine is compiled in. Copy it
anywhere and run it with `node`.

## Use it locally (stdio)

**Claude Code**:

```bash
claude mcp add andresbench -- node /absolute/path/to/mcp/dist/server.mjs
```

**Claude Desktop**: in `claude_desktop_config.json` (Settings → Developer →
Edit Config):

```json
{
  "mcpServers": {
    "andresbench": {
      "command": "node",
      "args": ["/absolute/path/to/mcp/dist/server.mjs"]
    }
  }
}
```

**Cursor**: in `~/.cursor/mcp.json`, or `.cursor/mcp.json` in a project,
use the same `mcpServers` block.

Then ask, for example: *"Team Lifeng, Chen, Pogranichnik, Endministrator.
Lifeng battle skill, Endmin basic chain into final strike, Chen combo…
Check it against Rhodagn, my UID is 123456789."*

### Where the data comes from

* `--bundle <path or URL>` sets the source explicitly. `bundle.ru.json`
  next to it supplies the Russian names.
* Without the flag, the server uses `../app/public/data/bundle.json` when
  it runs from a checkout with a built bundle (`python3 tools/ef/export.py`).
* Otherwise it uses the site's own bundle,
  `https://andresbench.moe/data/bundle.json`, held in memory.

The server re-checks the bundle every hour (ETag / Last-Modified for a
URL, the file's time for a path), so a site deploy reaches a running
server without a restart. A new bundle that fails the schema check is
refused, and the old one stays. A `roster.json` next to the bundle is
never read: that is one player's private account.

## HTTP mode

```bash
node dist/server.mjs --http --port 8787
```

The server speaks stateless Streamable HTTP at `POST /mcp`, with
`GET /health` for monitoring: JSON with the server version and the bundle's
`schema` and `generatedAt`. There are no sessions: every request gets a
fresh server, and a JSON-RPC batch (an array body) is refused, as the
current MCP protocol has no batching. A client connects with the URL, for example
`claude mcp add --transport http andresbench https://mcp.andresbench.moe/mcp`,
or `{"url": "https://…/mcp"}` in a Cursor or Desktop config.

Built for a small public host:

* the request body is capped at 64 KB, a rotation at 20 KB and 300 steps;
* calls run in worker threads (2 by default), and a call over the time
  limit (15 s) is stopped and its worker replaced;
* at most `--concurrency` calls compute at once and `--queue` more wait;
  the rest are refused as busy;
* the log has one line per call: tool name, milliseconds and
  ok/error. Arguments are never logged, because rotations and UIDs are the
  user's;
* a showcase is kept in memory for 60 s per UID, so an agent re-running
  `simulate` while it fixes a rotation does not hit Enka every time.
  Calls for one UID that overlap make one request, at most 2 requests run
  at once, and a failure is remembered for 10 s. Nothing else is kept.

To host it yourself, keep the default bind address (`127.0.0.1`) and put a
reverse proxy in front of it that terminates TLS, caps the body size and the
request rate, and keeps no access log; run the server as an unprivileged
service with a CPU and memory limit.

## Flags

| flag | default | meaning |
|---|---|---|
| `--http` | off (stdio) | serve Streamable HTTP instead of stdio |
| `--host <addr>` | `127.0.0.1` | HTTP bind address |
| `--port <n>` | `8787` | HTTP port; `0` picks a free one |
| `--bundle <path\|url>` | see above | the bundle to read |
| `--refresh-minutes <n>` | `60` | how often to re-check the bundle; `0` never |
| `--workers <n>` | 2 with `--http`, 0 with stdio | worker threads; `0` computes inline (no time limit) |
| `--concurrency <n>` | the worker count, or 1 | calls computed at once |
| `--queue <n>` | `8` | calls allowed to wait; the public host runs 48 |
| `--timeout <s>` | `15` | time limit per call in a worker |
| `--enka-url <url>` | `https://enka.andresbench.moe/api/ef/uid/` | Enka showcase endpoint prefix; the UID is appended |

## How it is put together

* `src/tools.ts` holds the tools' work: pure functions from input to text.
  Simulation goes through the engine's `playRotation`
  (`engine/src/play.ts`). The engine CLI (`npm run sim`) and the site's
  track use the same walk, so the three cannot drift.
* `src/builds.ts` turns a build spec, a showcase and the starter build into
  engine `Build`s, and labels each one by its origin.
* `src/names.ts` resolves names through the alias map the `.rot` parser
  uses, plus the Russian names. A miss is an error with the closest names.
* `src/share.ts` builds the links. The tests decode them with the site's
  own `app/src/share.ts`.
* `src/notation.ts` is the reference. A test checks its keyword lists
  against the parser in `engine/src/rot.ts`.
* `src/runner.ts` runs the jobs, inline or in workers, with the
  concurrency cap. `src/main.ts` handles the flags and the transports.
* `src/kit.ts` reads the bundle's `synergy` for both the `operator` tool and
  the skill: who applies a term, who can open a combo (the operator's own
  skills included, as the engine checks them).
* `src/skill.ts` writes the Agent Skill's reference files
  (`skills/andresbench/reference/`) from the bundle and packs the two
  archives the site serves at `/agents/andresbench-skill.zip` (`SKILL.md` at
  the root, for the Gemini app) and `/agents/andresbench-skill-claude.zip`
  (in an `andresbench/` folder, for claude.ai and Claude Code); `app/seo.ts`
  calls it at build time. The reference is committed so a clone has it:
  after a data update run `npm run skill`, or `test/skill.test.ts` fails
  (`npm run skill -- --check` says the same without the tests).
