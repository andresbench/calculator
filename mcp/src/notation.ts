/**
 * The `.rot` reference the `notation` tool returns.
 *
 * Distilled from the site's guide (`docs/guide.md`: "Steps — order, not
 * time", "The .rot notation", "What to trust") and the vault's rotation
 * skill. `test/notation.test.ts` holds the keyword lists below to the
 * parser in `engine/src/rot.ts`, so the reference cannot promise an action
 * the parser refuses.
 */

/** Action keywords `parseRot` accepts, in the order the reference lists them. */
export const ACTIONS = ['BA', 'FS', 'FIN', 'DIVE', 'BS', 'CS', 'ULT', 'DODGE', 'WAIT'] as const;
/** Header lines `parseRot` accepts. */
export const HEADERS = ['title', 'team', 'priority', 'controlled', 'ultimates', 'sp', 'refused', 'variant'] as const;
/** Step modifiers. */
export const MODIFIERS = ['~', '?', '!'] as const;

export const NOTATION = `# Andre's Bench rotation notation (.rot) and how the engine plays it

## Example
\`\`\`
title: Endmin core
team: Lifeng, Chen Qianyu, Pogranichnik, Endministrator
priority: Endministrator, Chen Qianyu   # optional: in-game Combo Skill Priority
controlled: Lifeng                      # optional: who is controlled before step 1
ultimates: charged                      # optional: the fight starts with every ultimate charged
sp: unlimited                           # optional: SP never runs short (sketching only)
refused: skip                           # optional: strict, presses the game would refuse are not played

variant: basic
cycle 1:
Lifeng: BS
Endministrator: BA > FS
Chen Qianyu: CS          [comments go in square brackets at the end of a line]
Rossi: CS1 > CS2!
Chen Qianyu: WAIT 2.5s
Chen Qianyu: DODGE
Pogranichnik: CS~
\`\`\`

## Lines
* \`# ...\` is a comment, to the end of the line.
* Headers: \`title:\`, \`team:\`, \`priority:\`, \`controlled:\`, \`ultimates: charged\`, \`sp: unlimited\`,
  \`refused: skip\`, \`variant:\`.
* \`team:\` is SQUAD ORDER, slot 01 first. The game reads it: default combo priority, and some effects
  aim at slot 01 (Si's ultimate cuts slot 01's combo cooldown; her battle skill applies Heat instead of
  Cryo Infliction if slot 01 is a Heat operator). An empty slot is \`-\`: \`team: Lifeng, -, -, Endministrator\`.
  Someone who acts but is not in \`team:\` takes the first free slot, and the parser warns about it: a team holds four.
* \`priority:\` is the in-game Combo Skill Priority: who casts first when combos trigger at the SAME moment
  (opened by the same event). Unlisted operators follow in squad order. A combo opened by the hit of a
  previous combo is a chain, not simultaneous.
* \`controlled:\` is who the player controls before the first step. Afterwards control follows the track:
  BA, FS, FIN, DIVE, DODGE and WAIT are done by the controlled operator, so another operator's attack is a
  switch; Laevatain's and Yvonne's ultimates also take control. Without the line, the first operator who
  attacks is controlled (slot 01 if nobody attacks). Control decides Final Strike stagger and some weapons.
* \`variant: name\` starts an alternative way to play the same team. The target state RESETS between variants;
  each variant is simulated and reported separately.
* \`cycle N:\` marks a repeat. State CARRIES OVER between cycles (debuffs from cycle 1 still stand in cycle 2).
* A step line is \`Operator: ACTION > ACTION > ...\`. The actor may change mid-line:
  \`Rossi: CS1 > Camille: CS\`. Without a new name, actions belong to the previous actor.
* Operator names: English name, short alias, or Russian name; case, spaces, hyphens and apostrophes do not
  matter ("Chen", "chen qianyu", "CQY" are the same). Use the \`search\` tool when unsure.

## Actions
| token | meaning |
|---|---|
| \`BA\` | basic attack chain up to (not including) the Final Strike. \`BA\` alone gives NO Final Strike SP |
| \`FS\` | Final Strike. Right after \`BA\` of the same operator it finishes that chain (only the last hit); alone it walks the whole chain |
| \`FIN\` | Finisher on a staggered enemy (needs a target with a stagger meter) |
| \`DIVE\` | dive (plunging) attack |
| \`BS\` | battle skill (costs SP, usually 100) |
| \`CS\` | combo skill: only castable when its TRIGGER is open (see the \`operator\` tool) and off cooldown |
| \`ULT\` | ultimate: needs a full energy bar |
| \`DODGE\` | a perfect dodge: recovers SP and pauses natural regen briefly; takes time, nothing else |
| \`WAIT 2.5s\` | a pause of that many seconds; nothing else happens |

A number after the token is the STAGE, not the skill level: \`BS1 > BS2 > BS3\` are the three presses of a
multi-press battle skill (Mi Fu), \`CS1 > CS2\` the two combo sequences (Rossi). Repeating a skill twice in a
row in speech ("battle, battle") usually means stages.

Modifiers after an action: \`~\` optional step, \`?\` uncertain (check by hand), \`!\` pressed with perfect
timing. An optional step is pressed only if the game allows it when the sequence gets there (ultimate
charged, combo lit and off cooldown, SP enough); otherwise it is SKIPPED: not played, no time, no waiting,
reported as "skipped (optional)" (a dash instead of its time, the moment it would have come in its note) and not counted as a problem. Use it for "ultimates whenever they are ready". \`!\` matters only where timing changes the outcome (Rossi's \`CS2!\` adds a Vulnerable stack); without
\`!\` a press is NOT perfect. Put \`!\` only if the player says they hit the window; \`!\` where timing does
not matter is reported as a notation error.

## How the engine places presses: order, not time
The step list is the ORDER OF PRESSES. You do not write times. Each step is pressed at the earliest moment
the game allows: the skill is off cooldown, there is enough SP / ultimate energy, the operator is free and,
for the controlled operator, their attack chain has finished. Other operators' skills run in parallel with
the controlled operator's chain. If a step has to wait (cooldown, SP, a hit still in flight), the engine
derives the wait and reports it with its reason. Action durations and hit times come from the game client's
frames; where they are missing a nominal second stands in, and the engine replays the rotation with those
durations halved and doubled: verdicts that flip are listed as depending on an unmeasured duration.

Combos are dependencies, not wishes: a combo's trigger must be provided by someone earlier (Chen's combo
needs the enemy Vulnerable; Pogranichnik's needs Crush or Breach to consume Vulnerable). A trigger opens a
combo for a limited window, and simultaneously opened combos fire in priority order. Lift and Knock Down
apply Vulnerable; any element's Infliction counts as Arts Infliction.

## How to read the numbers
* Damage is EXPECTED damage: non-crit x (1 + crit rate x crit damage), against the chosen enemy, or the
  dummy (DEF 100, no resistance). A dummy without a stagger meter is never staggered (no Finisher); the
  dummy with a class's meter (\`dummy: "Boss"\`) gets staggered.
* Every number is one of three kinds: FACT (game data: wiki, client, or measured in game), ASSUMPTION (a
  reading the data does not settle; named next to the number), NOT COUNTED (listed next to the total).
  Always read the not-counted list before claiming one rotation beats another. A weapon skill, a set bonus or
  an operator's talents with no effect layout written are left out of the numbers whole: simulate says so in a
  NOTE line under the headline, and optimize marks such a weapon or set "Not modeled" (compared on stats only:
  its place in the list is not a verdict on it). Pass that on to the user.
* Builds matter. Operators without a given build or an Enka showcase use a STARTER BUILD (skills 9, a 4★
  weapon, AIC Fieldwork set): a stand-in, not a fact about the player's account. Say so to the user. A build
  copied from the site is labelled "given (copied from the site)"; fields it lists under "site_defaults" were
  never set by the player (the site's own defaults, e.g. an elite the showcase does not report): not facts.
* The engine is tested against in-game measurements (published with protocol and tolerance at
  https://github.com/andresbench/calculator/blob/main/docs/measurements.md). Open questions live there too.

## Recommended loop
1. Translate the user's words into \`.rot\` ("battle" BS, "combo" CS, "ult" ULT, "basic/attack" BA, "final
   strike" FS). Check names with \`search\` and kits/combo triggers with \`operator\`.
2. Run \`simulate\`. Builds go in \`builds\`, and there are three ways to get them, best first:
   a. The user's own builds from the site: they press "Copy for AI" next to "copy link" on the track (or
      "Copy build for AI" in the build editor) and paste the block into the chat. It holds the JSON for \`builds\`,
      exact (weapon skill levels, gear tiers): pass it unchanged. Ask for this when they have set builds on the
      site; a UID cannot give you those.
   b. \`uid\`: their Enka showcase. It lists ONLY the operators on display, and not what they edited on the site.
   c. In words ("Endministrator P2, skills 10, <weapon>, three pieces of <set>"): you fill \`builds\`.
   Offer c when they have neither, or when an operator is missing from the block or the showcase.
3. Read PROBLEMS first (a combo without its trigger, SP or energy short, a combo on cooldown, a combo
   pressed after its window closed). A step written with \`~\` that could not be pressed is listed as
   SKIPPED OPTIONAL instead: the user's intent, not a problem to fix. A written step the game would refuse
   (not charged, no trigger, window closed) is still played, with its PROBLEM, and the Damage line says how
   much came directly from such steps; the "Playable only" line under it gives the damage and DPS with
   those presses not played, and that is the number to report as what the game allows. \`strict: true\` (or the
   file's \`refused: skip\`) makes it the main result (NOT PLAYED, adding nothing). Do not silence a problem by
   rewriting the rotation into something the user did not mean: a problem often means a step the user did not say out loud (a Final Strike, a battle
   skill that applies the needed status). Ask when the intent is unclear.
4. Re-run until the problems are gone or explained. Then report: duration, damage and DPS with the builds'
   origin, waits, verdicts depending on unmeasured durations, and the not-counted caveats.
5. Give the user the link from \`simulate\`: it opens the rotation on https://andresbench.moe/ track. The
   site plays it with the builds stored in the user's own browser, so its numbers can differ from yours if
   the builds differ.
6. Asked for the best weapon or gear: call \`optimize\` once with the rotation and the operator. Do not search
   by calling \`damage\` or \`simulate\` in a loop.
`;
