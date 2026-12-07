---
name: andresbench
description: Write, check and share Arknights Endfield team rotations with Andre's Bench (andresbench.moe). Use when the user describes what a team does in words, asks for the damage or DPS of a rotation, asks whether a rotation is valid, or wants a link that opens a rotation on the site's track. Covers the .rot notation, the MCP server at https://mcp.andresbench.moe/mcp, and plain text links.
---

# Andre's Bench rotations

Andre's Bench is a damage calculator and rotation track for Arknights: Endfield.
A rotation is `.rot` text: the order of presses. The engine decides when each
press happens and reports problems, damage and DPS.

## When the MCP server is connected

Tools `notation`, `search`, `operator`, `simulate`, `damage` (server
`andresbench`, `https://mcp.andresbench.moe/mcp`; Claude Code:
`claude mcp add --transport http andresbench https://mcp.andresbench.moe/mcp`).

1. Call `notation` once per conversation. It is the full reference.
2. Turn the user's words into `.rot`. Check names with `search`, and combo
   triggers and who can provide them with `operator`.
3. Call `simulate`. Pass `uid` (the user's Enka showcase UID or link) or
   `builds` when the user has them.
4. Read PROBLEMS first. A problem often means a step the user did not say
   aloud (a Final Strike, a battle skill that applies the needed status). Do
   not rewrite the rotation into something else to silence it. Ask when the
   intent is unclear. Re-run until the problems are gone or explained.
5. Report duration, damage, DPS, waits and the not-counted list, and give the
   user the link `simulate` returns.

## Without the server: write the text and a link

Do not calculate damage yourself and do not invent skills or combo
conditions. If the repository is checked out, `cd engine && npm run sim --
file.rot --dummy Boss --caveats` plays a rotation.

```
title: My rotation
team: Lifeng, Chen Qianyu, Pogranichnik, Endministrator
Lifeng: BS
Endministrator: BA > FS
Chen Qianyu: CS
```

* `team:` is squad order, four names, `-` for an empty slot. Names: English,
  short (`Chen`) or Russian.
* A step is `Operator: ACTION`; `A > B` is the same operator pressing A, then B.
* Actions: `BA` basic chain up to the Final Strike, `FS` Final Strike, `FIN`
  Finisher, `DIVE`, `BS` battle skill, `CS` combo skill, `ULT`, `DODGE`,
  `WAIT 2.5s`. A number (`BS2`, `CS1`) is the stage of a multi-press skill,
  not a level.
* After an action: `~` optional, `?` unsure, `!` perfect timing (only if the
  user said they hit it).
* Steps are the order of presses, not times. `# comment`, or `[comment]` at
  the end of a line. `variant: name` starts an alternative.

Give the `.rot` text in a code block (the track's Import takes it) and a link:

```
https://andresbench.moe/#track?text=<rot>
```

where `<rot>` is the text URL-encoded, lines joined by `|`, `+` for a space,
`%26` for `&` and `%23` for `#`. Put the link on a line of its own, as plain
text. Tell the user to open it and read "Health of the model" for problems.

## Reading the numbers

* Damage is expected damage (crit averaged); DPS is over the whole length,
  waits included.
* Every number is a fact (game data or a measurement), an assumption (named
  next to it) or not counted. Read the not-counted list before saying one
  rotation beats another.
* Operators without a UID showcase or a given build use a starter build
  (skills 9, a 4-star weapon, AIC Fieldwork set): a stand-in, not the user's
  account. Say which builds were used. The site opens a link with the builds
  in the user's own browser, so its numbers can differ.
* Verdicts listed as depending on an unmeasured duration may flip when the
  game's timing is measured. Say so.
* Unreleased operators are marked in the data and may change.
