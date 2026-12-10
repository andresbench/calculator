---
name: andresbench
description: Write and check Arknights Endfield team rotations in .rot for Andre's Bench (andresbench.moe), with every operator's kit and combo trigger. Use for Endfield rotation, team or damage questions.
---

# Andre's Bench: Arknights Endfield rotations

Andre's Bench (https://andresbench.moe) is a damage calculator and rotation
track for Arknights: Endfield. A rotation is `.rot` text: the ORDER of
presses. The site plays it: timing, problems, damage, DPS.

## If the andresbench tools are available

If you have the tools `notation`, `search`, `operator`, `simulate` (MCP
server `https://mcp.andresbench.moe/mcp`): call `notation` once, look up
kits and combo triggers with `operator`, play the rotation with `simulate`,
fix its PROBLEMS without changing what the user meant, and report the
numbers and the link `simulate` returns. A step the game would refuse (an
ultimate not charged, a combo without its trigger) is played with its
problem; the Damage line says how much came directly from such steps, the
"Playable only" line under it gives the numbers with those presses not played
(report that one as what the game allows), and `strict: true` makes it the
main result. Builds go in `builds`: the JSON
from the block the user gets with **Copy for AI** on the site's track (their
own builds, exact), or what they say in words ("Endministrator P2, skills
10, <weapon>"); a `uid` (an Enka showcase) reads only the operators on
display, not what they set on the site. For the best weapon and gear
of an operator in a rotation, call `optimize` once rather than `damage` or
`simulate` in a loop. Stop reading here.

## Without tools

You cannot run the engine and you do not know Endfield kits from memory:
they change with patches. Work only from the files below.

1. **Read the kits.** Open `reference/operators.md` and read the entry
   (`## Name`) of every operator in the squad. For SP, energy, combo
   windows, Vulnerable or reactions, read `reference/mechanics.md`.
2. **Fix the squad.** Four operators in squad order (slot 01 first; `-` for
   an empty slot). Use the name after `Write` in each entry. A name you
   cannot find in the reference: ask, do not guess.
3. **Plan from the triggers.** A combo (`CS`) can be pressed only after an
   earlier step put its `Trigger` on the enemy: check each `CS` against the
   entry's `Trigger` and `From` lines. A trigger opens the combo for a few
   seconds and does nothing while the combo is on cooldown. A battle skill
   (`BS`) costs SP (usually 100 of a shared 300); a Final Strike (`BA > FS`)
   gives some back. `ULT` needs a full energy bar.
   Before a second `CS` of the same operator, add up the time of the steps
   between the two presses and compare it with that operator's CS cooldown
   in the entry: a combo still on cooldown is not pressed even when its
   trigger is on the enemy. Put a `WAIT` in, or move the trigger later.
   If one press opens two combos, they fire in team order unless you add
   `priority:`; say which goes first, and add `priority:` when it matters.
4. **Write the `.rot`** (notation below). When the user dictates the order,
   keep it. If a combo would have no trigger, say which earlier step could
   give it; add an unspoken step only when it is the obvious one (a basic
   chain into a Final Strike before a combo that needs a Final Strike) and
   say that you added it. When the user asks you to make a rotation, build
   it from the triggers and tell them it is a starting point to check on the
   site.
5. **Answer** with the `.rot` in a code block (the track's **Import** box
   takes it) and the link (below), on a line of its own. The link carries
   exactly the rotation of the first code block. If you changed the user's
   order (added a step), show their order first and your version as a
   `variant:` in the same block, or say plainly which one the link opens.
   Tell the user to
   open the link and read **Health of the model** on the track: it lists a
   combo without its trigger, SP or energy short, a combo on cooldown.
6. Never write damage, DPS or any number the reference does not give: the
   site computes them. Never invent a skill, a trigger or an effect. Answer
   in the user's language; `.rot` keywords stay in English.

## The `.rot` notation

```
title: My rotation
team: Lifeng, Chen Qianyu, Pogranichnik, Endministrator
ultimates: charged
Lifeng: BS
Endministrator: BA > FS
Chen Qianyu: CS
Lifeng: WAIT 2s
Pogranichnik: CS~
```

* `team:` is squad order, four names. The game reads it (default combo
  priority; some skills aim at slot 01). Spell each name the same way in
  `team:` and in the steps.
* Optional headers: `ultimates: charged` (every ultimate ready at the start;
  only if the user says so), `priority: A, B` (in-game Combo Skill Priority),
  `controlled: A` (who the player controls at the start).
* A step is `Operator: ACTION`; `A > B` is the same operator pressing A,
  then B.
* Actions: `BA` basic attack chain up to the Final Strike (alone it gives no
  Final Strike SP), `FS` Final Strike, `FIN` Finisher on a staggered enemy,
  `DIVE`, `BS` battle skill, `CS` combo skill, `ULT`, `DODGE` perfect dodge,
  `WAIT 2.5s` a pause. Use only the tokens in the entry's `Actions` line: a
  number (`BS2`, `CS1`) is the stage of a skill with several presses, never a
  skill level.
* `WAIT` needs an operator (`Lifeng: WAIT 2s`). If the user mentions a pause
  without its length, ask how long.
* After an action: `~` optional, `?` unsure, `!` perfect timing (only where
  the entry says it matters, and only if the user says they hit it). An
  optional step is pressed only if the game allows it at that point
  (ultimate charged, combo lit and off cooldown, SP enough); otherwise it is
  skipped, takes no time and is not a problem: "ultimates when ready" is `ULT~`.
* `# comment` to the end of a line, or `[comment]` at the end of a step.
  `variant: name` starts an alternative; `cycle 2:` marks a repeat.
* Steps are the order of presses, not times. The site places each press at
  the earliest moment the game allows and shows the waits.

## The link

```
https://andresbench.moe/#track?text=<rotation>
```

`<rotation>` is the `.rot` text on one line: lines joined by `|`, each space
as `+`, blank and `#` comment lines left out. Encode `&` as `%26`, `#` as
`%23`, `%` as `%25`, `+` as `%2B`, `>` as `%3E`, `[` `]` as `%5B` `%5D`, and
`! ~ * ' ( )` as `%21 %7E %2A %27 %28 %29` (chats cut a link that ends in
`!` or `~`). Use English operator names in the link. If the chat breaks the
link, the code block still works through **Import**.

## Worked example

The user says: "Lifeng, Chen, Pogranichnik, Endmin, ultimates ready. Lifeng
battle skill, Endmin attacks into the final strike, Chen combo, Lifeng
combo, Endmin combo, Chen battle skill, Endmin final strike again, Pogran
battle skill and his combo, then Lifeng ult."

From the reference: Lifeng's `BS` applies Knock Down (→ Vulnerable), which
opens Chen's combo (Trigger: an enemy becomes Vulnerable). Lifeng's combo
needs a Final Strike on an enemy with Physical Susceptibility, which his
`BS` applied, so Endministrator's `BA > FS` opens it. Endministrator's combo
opens when another operator's combo deals damage. Pogranichnik's combo
opens when Breach or Crush consumes Vulnerable: his own `BS` applies Breach.

```
title: Endmin core, opening
team: Lifeng, Chen Qianyu, Pogranichnik, Endministrator
ultimates: charged

Lifeng: BS [Knock Down: Vulnerable]
Endministrator: BA > FS
Chen Qianyu: CS
Lifeng: CS
Endministrator: CS
Chen Qianyu: BS
Endministrator: BA > FS
Pogranichnik: BS [Breach consumes Vulnerable]
Pogranichnik: CS
Lifeng: ULT
```

https://andresbench.moe/#track?text=title:+Endmin+core,+opening|team:+Lifeng,+Chen+Qianyu,+Pogranichnik,+Endministrator|ultimates:+charged|Lifeng:+BS+%5BKnock+Down:+Vulnerable%5D|Endministrator:+BA+%3E+FS|Chen+Qianyu:+CS|Lifeng:+CS|Endministrator:+CS|Chen+Qianyu:+BS|Endministrator:+BA+%3E+FS|Pogranichnik:+BS+%5BBreach+consumes+Vulnerable%5D|Pogranichnik:+CS|Lifeng:+ULT

Then: "Open the link and check **Health of the model** on the track. The
damage there uses starter builds unless you import yours from Enka or set
them on the site."

## What the numbers on the site mean

Damage is expected damage (crit averaged); DPS is over the whole length,
waits included. Every number is a fact (game data or a measurement), a named
assumption, or listed as not counted: read the not-counted list before
saying one rotation beats another. A weapon skill, set bonus or operator's
talents with no effect layout are left out whole: `simulate` flags them in a
NOTE line under the headline, `optimize` marks them "Not modeled" (compared
on stats only, so their place in its list is no verdict). Operators without
the user's build play a starter build (skills 9, a 4★ weapon, AIC Fieldwork
set). Unreleased operators are marked in the reference and may change.
