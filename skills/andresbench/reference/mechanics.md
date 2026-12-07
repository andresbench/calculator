# Arknights: Endfield mechanics for rotations

Generated from the Andre's Bench data bundle by `mcp/src/skill.ts` (`cd mcp && npm run skill`). Do not edit by hand.
Game data: Endfield Talos Wiki (https://endfield.wiki.gg), CC BY-SA 4.0, modified (parsed and annotated), wiki revisions up to 80824; frame and timing data from the game client.
Each line is the wiki glossary, a constant of the Andre's Bench engine (tested against in-game measurements, published at
https://github.com/andresbench/calculator/blob/main/docs/measurements.md), or marked ASSUMPTION.

## SP (skill points)
- The team shares one SP pool, capped at 300: three bars of 100. It regenerates 8 SP per second. The site starts a rotation with the pool full.
- A battle skill (BS) costs SP, usually 100 (see each operator's `SP`). Without enough SP the press waits for it.
- The controlled operator's Final Strike (the last hit of the basic attack chain, `FS`) recovers SP: 15–30 by operator (each entry's `FS +N SP`). `BA` alone stops before it and gives no Final Strike SP.
- A Finisher on a staggered enemy recovers 25 SP. A perfect dodge recovers 7.5 SP and pauses natural regen for 0.52 s.
- After spending SP and meeting certain criteria, some of the SP spent will be returned. SP Return is not "SP Recovery" and does not activate SP Recovery-triggered effects. Spending returned SP does not gain Ultimate Energy.

## Ultimate energy
- A battle skill gives the WHOLE team 6.5 energy per 100 SP spent (returned SP gives none).
- A combo skill gives only its caster energy: its `+N energy` row, 10 when the skill has none.
- `ULT` needs a full bar: the operator's `energy` value. `ultimates: charged` in `.rot` starts the fight with every bar full.
- Ultimate Gain Efficiency (a stat) multiplies every gain.

## Combo skills
- A combo is pressed only after its trigger happened (each operator's `Trigger`), and only when it is off cooldown.
- A trigger opens the combo for 6 s (measured); pressed later, the combo is gone. A trigger that comes while the combo is on cooldown opens nothing: put the trigger after the cooldown ends.
- Combos opened by the same event fire in the in-game Combo Skill Priority (`priority:` in `.rot`, else squad order). A combo opened by the hit of another combo is a chain, not simultaneous.
- An operator's own battle skill or ultimate can open their own combo when it puts the trigger on the enemy (the engine checks the enemy's state).

## Physical: Vulnerable, Lift, Knock Down, Crush, Breach
- Vulnerable: Hitting an enemy for the first time with a skill with Physical Status applies Vulnerable instead of the actual Physical Status. A Vulnerable enemy can be Lifted and Knocked Down to add more Vulnerable stacks (up to 4). Hitting a Vulnerable enemy with Crush or Breach will consume the Vulnerable stacks.
- Lift: Applies Vulnerable on an enemy. If the enemy is already Vulnerable, then add 1 stack of Vulnerable, and deal Physical DMG and Stagger.
- Knock Down: Applies Vulnerable on an enemy. If the enemy is already Vulnerable, then add 1 stack of Vulnerable, and deal Physical DMG and Stagger.
- Crush: Applies Vulnerable on an enemy. If the enemy is already Vulnerable, then consume all Vulnerable stacks and deal massive Physical DMG.
- Breach: Applies Vulnerable on an enemy. If the enemy is already Vulnerable, then consume all Vulnerable stacks, deal Physical DMG, and temporarily increase the Physical DMG taken by the enemy. Physical DMG taken by Status Level (stacks consumed) — 1: +12 % for 12 s; 2: +16 % for 18 s; 3: +20 % for 24 s; 4: +24 % for 30 s.
- Status Level: Status Level is the number of Vulnerable or Arts Infliction stacks (max 4) consumed when triggering a Physical Status or Arts Reactions. The higher the Status Level, the stronger the resulting Physical Status or Arts Reactions.
- So a physical team stacks Vulnerable (Lift, Knock Down; up to 4) before it spends them (Crush, Breach). A combo that needs Vulnerable opens on the first stack unless its trigger names a count.

## Arts: Infliction, Burst, Reaction
- Arts Infliction: Arts Inflictions are special Arts debuff inflicted upon the enemy. There are 4 Elements of Arts Inflctions: Heat Infliction, Electric Infliction, Cryo Infliction, and Nature Infliction. Up to 4 stacks of Arts Inflictions of the same Element can be applied. It lasts 20 s; a new stack of the same element resets the timer.
- Arts Burst: Arts Bursts are triggered by stacking Arts Inflictions of the same Elements. They include Heat Burst, Electric Burst, Cryo Burst, and Nature Burst.
- Arts Reaction: Arts Reactions are Arts debuffs that can be applied to the enemy. They include: Combustion, Electrification, Solidification, and Corrosion. The element applied SECOND names the reaction; the standing stacks are consumed and give its Status Level.
- Combustion: An enemy with Combustion takes Heat DMG over time. Combustion = A non-Heat Infliction (//) + Heat Infliction
- Electrification: An enemy with Electrification takes more Arts DMG. Electrification = A non-Electric Infliction (//) + Electric Infliction
- Solidification: An enemy with Solidification cannot move, and applying Vulnerable or a Physical Status to the enemy triggers the Shatter effect. Solidification = A non-Cryo Infliction (//) + Cryo Infliction
- Corrosion: An enemy with Corrosion gradually loses resistance against all Elements. Corrosion = A non-Nature Infliction (//) + Nature Infliction
- Shatter: To an enemy with active Solidification, applying Vulnerable or Physical Status effects will consume the Solidification to trigger Shatter that deals massive Physical DMG
- A trigger asking for "Arts Infliction" is met by any element's Infliction. A "forced" reaction (see `forces` in an entry) consumes no Infliction and comes at Status Level I.
- Inference, not data: two operators who need different reactions spend the same stacks, so decide which reaction the team builds.

## Buffs and debuffs
- Susceptible: Susceptible targets temporarily take more DMG of the element it is Susceptible to. The number represents the degree of increase. Effects of the same type can stack.
- Amp: Amped targets deal more DMG of the Element it is Amped for. The number represents the degree of increase. Effects of the same type can stack.
- Link: Next Battle Skill or Ultimate cast by the team consumes the Link buff and deals more DMG, with Battle Skills getting a higher increase. Effects of the same type can stacks, but with diminishing returns. Bonus by Link stacks spent at once — BS +30 % / +45 % / +60 % / +75 %, ULT +20 % / +30 % / +40 % / +50 %.
- Weaken: Weakend targets temporarily deal reduced DMG. The number represents the degree of reduction. Effects of the same type can stack non-linearly.

## Stagger and control
- Final Strike: Final Strike is the last sequence of basic attack. When the controlled Operator's Final Strike hits the enemy, it also deals Stagger and restores some Skill Points (SP).
- Stagger Node: Some powerful enemies have Stagger Nodes. Deal enough Stagger to reach the Stagger Nodes to interrupt such enemies and make them stumble.
- A staggered enemy takes a Finisher (`FIN`). The site's dummy without a stagger meter is never staggered; "dummy: Boss" is.
- `BA`, `FS`, `FIN`, `DIVE`, `DODGE` and `WAIT` are done by the controlled operator: another operator's basic attack is a switch. Skills of the others run alongside without a switch.

## Timing in `.rot`
- Steps are the order of presses, not times: each is pressed at the earliest moment the game allows (cooldown, SP, energy, the operator free).
- Action durations and hit times come from the game client's frames. ASSUMPTION where frames are missing: a nominal 1 s, and the site lists verdicts that flip when it is halved or doubled.
