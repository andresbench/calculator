# Arknights: Endfield operators — kits for writing `.rot`

Generated from the Andre's Bench data bundle by `mcp/src/skill.ts` (`cd mcp && npm run skill`). Do not edit by hand.
Game data: Endfield Talos Wiki (https://endfield.wiki.gg), CC BY-SA 4.0, modified (parsed and annotated), wiki revisions up to 84098; frame and timing data from the game client.

36 released operators, A to Z: Akekuri, Alesh, Antal, Arcane, Arclight, Ardelia, Argent Flow, Avywenna, Camille, Catcher, Chen Qianyu, Da Pan, Ember, Endministrator, Estella, Fluorite, Gilberta, Kay, Laevatain, Last Rite, Lifeng, Liino, Mi Fu, Mimino, Perlica, Pogranichnik, Purrchena, Rossi, Si, Snowshine, Tangtang, Typhoeus, Wulfgard, Xaihi, Yvonne, Zhuang Fangyi.

How to read an entry:
- `Write` — the name to put in `.rot`; the names after "also" are accepted too. `Actions` — the tokens this operator has;
  `BS1 BS2 BS3` means a battle skill of three presses.
- `a/b` — the value at skill level 9 / at level 12, one number when they agree. SP — battle skill cost;
  energy — ultimate cost; CD — combo cooldown; `+10 energy` — ultimate energy the caster gains; hits — hits per cast.
- `applies X (→ Y)` — X on the enemy, and Y follows from X (Lift → Vulnerable). `consumes` — spends those stacks.
  `forces X` — applies the reaction X without consuming Infliction, at Status Level I. `takes control` — the caster
  becomes the controlled operator.
- `Trigger` — the wiki's condition for the combo: it cannot be pressed until something puts that on the enemy.
  `From` — who in the data provides each term; the operator's own skills count (the engine checks the enemy's
  state, not who put it there). A combo cannot open itself.
- `Talent` — only talents that change how the operator is played; the highest level is shown.

## Akekuri — 4★ Vanguard · Heat · Sword
Write `Akekuri` (also: Акекури, Акэкури). Actions: BA FS FIN DIVE BS CS ULT
- **BA** Sword of Aspiration: 4-sequence chain 3.98 s, FS +19 SP, FS 17 Stagger.
- **BS** Burst of Passion: SP 100; applies Heat Infliction. A frontal slash that deals Heat DMG and applies Heat Infliction.
- **CS** Flash and Dash: CD 10/9 s, +10 energy, SP Recovery per SEQ 7.5. Performs a returning dash with 2 thrust sequences, with each sequence dealing Physical DMG and…
  - Trigger: When an enemy becomes Staggered or hits a Stagger Node.
- **ULT** SQUAD! ON ME!: energy 120, SP Recovery 74/80. Enters a channeling state and fires 3 Rallying Flares. Each firing recovers some SP.
- Talent Cheer of Victory (Elite 2): Combo skill Flash and Dash improved: For every 10 points of Intellect, SP Recovery +1.5% (max: 75%).
- Talent Staying in the Zone (Elite 3): Ultimate SQUAD! ON ME! improved: When ultimate is active, grants a Link buff.

## Alesh — 5★ Vanguard · Cryo · Sword
Write `Alesh` (also: Алеш, Алёш). Actions: BA FS FIN DIVE BS CS ULT
- **BA** Basic Rod Casting: 5-sequence chain 3.99 s, FS +19 SP, FS 17 Stagger.
- **BS** Unconventional Lure: SP 100, SP back 15–45 at lv 12 (most: SP Recovery by Consuming 4 Infliction Stacks); applies Solidification; consumes Cryo Infliction; forces Solidification. Hooks a block of ice and slams it to deal Physical DMG to the enemy target.
- **CS** Auger Angling: CD 9/8 s, +10 energy, SP Recovery 12/15, Additional SP Recovery 10. Opens an angling hole beneath the enemy that deals Physical DMG and recovers some SP.
  - Trigger: When the Arts Reaction or Originium Crystals of a nearby target is consumed.
  - Opens at the moment those stacks are CONSUMED: their presence alone does not open it.
  - From: Arts Reaction ← Alesh's own talent Flash-frozen for Freshness/BS; 16 other operators (see "applies" in their entries) | Originium Crystal ← Alesh's own talent Flash-frozen for Freshness; Endministrator
- **ULT** One Monster Catch!: energy 100, SP back 15–100 at lv 12 (most: MAX SP Recovery); applies Cryo Infliction. Alesh hooks a fin of unbelievable size and slams it to deal Cryo DMG and apply Cryo Infliction to…
- Talent Flash-frozen for Freshness (Elite 2): After Solidification or Originium Crystals are applied to a nearby enemy, Alesh gains 4 Ultimate Energy.
- Talent Veteran Angler (Elite 3): Combo skill Auger Angling improved: Every 10 Intellect grants Rare Fin catching chance +0.5% (max: +30%).

## Antal — 4★ Supporter · Electric · Arts Unit
Write `Antal` (also: Антал). Actions: BA FS FIN DIVE BS CS ULT
- **BA** Exchange Current: 4-sequence chain 3.3 s, FS +15 SP, FS 15 Stagger.
- **BS** Specified Research Subject: SP 100; applies Heat Susceptibility, Electric Susceptibility, Focus. Applies Focus with a long duration on the enemy and deals Electric DMG.
- **CS** EMP Test Site: CD 25/24 s, +10 energy; applies Arts Infliction, Physical Status, Cryo Infliction, Electric Infliction, Heat Infliction, Nature Infliction. Triggers 1 energy explosion on the enemy that deals Electric DMG and applies another stack of the same…
  - Trigger: When an enemy with active Focus suffers a Physical Status or Arts Infliction.
  - From: Focus ← Antal's own BS | Physical Status ← 13 other operators (see "applies" in their entries) | Arts Infliction ← 23 other operators (see "applies" in their entries)
- **ULT** Overclocked Moment: energy 100, Duration 12 s; applies Amp, Arts Amp, Heat Amp, Electric Amp. Applies temporary Electric Amp and Heat Amp to the entire team.

## Arcane — 6★ Caster · Nature · Arts Unit
Write `Arcane` (also: Аркейн, Аркан, Премудрость). Actions: BA FS FIN DIVE BS CS ULT1 ULT2
- **BA** Artillery Interdiction: 5-sequence chain 4.01 s, FS +17 SP, FS 17 Stagger.
- **BS [Array Arcana: INT]** Jadecrushing Grid: SP 100; applies Nature Infliction. Creates a Jadecrushing Grid that deals Nature DMG and applies Nature Infliction to enemies within the…
- **CS [Array Arcana: INT]** Yinglung Stance IV: CD 13/12 s, +10 energy, SP Return 28/30; applies Arts Infliction, Susceptible, Cryo Susceptibility, Nature Susceptibility. Arcane charges at the target and sets up 4 Tactical Doubles that apply Nature Susceptibility and Cryo…
  - Trigger: When Nature Infliction or at least 2 stacks of non-Nature Arts Infliction are applied on an enemy.
  - From: Nature Infliction ← Arcane's own BS; Antal, Fluorite, Gilberta, Kay, Purrchena, Yvonne | Arts Infliction ← Arcane's own BS; 23 other operators (see "applies" in their entries)
- **ULT [Array Arcana: INT]** Gloompurge: energy 100, Gloompurger Array Duration 20 s, Forced Corrosion Duration 15 s; applies Corrosion; forces Corrosion. Arcane creates a Gloompurger Array that immediately deals Nature DMG to enemies within the area of…
- **BS [Array Arcana: WILL]** Jadecrushing Grid: SP 100; applies Nature Infliction
- **CS [Array Arcana: WILL]** Yinglung Stance IV: CD 19/18 s, +10 energy; applies Arts Infliction, Susceptible, Cryo Susceptibility, Nature Susceptibility
- **ULT [Array Arcana: WILL]** Gloompurge: energy 100, Gloompurger Array Duration 20 s; applies Corrosion; forces Corrosion
- ULT has two phases: `ULT1`, then `ULT2` (Gloompurge Arcana) within 20 s.
- Talent Tactical Planning (Elite 2): When Arcane's Intellect ≥ Will, switch skill type to Array Arcana: INT. If not, then switch to Array Arcana: WILL.
- Talent Weapon Honing (Elite 3): Corrosion applied by Arcane lasts 10s longer, and Max Resistance Reduction is increased to 1.1 times the original.

## Arclight — 5★ Vanguard · Electric · Sword
Write `Arclight` (also: Арклайт). Actions: BA FS FIN DIVE BS CS ULT
- **BA** Seek and Hunt: 5-sequence chain 3.5 s, FS +17 SP, FS 16 Stagger.
- **BS** Tempestuous Arc: SP 100, SP Recovery 35/40; consumes Electrification. Instantly blinks to the enemy's side to deal 2 slashes that deal some Physical DMG.
- **CS** Peal of Thunder: CD 3 s, +5 energy, SP Recovery 9/10. Blinks to the enemy's side to unleash a flurry of slashes that deals Physical DMG and recovers some SP.
  - Trigger: When an enemy suffers Electrification or after an enemy's Electrification is consumed.
  - Opens when it is applied, and again when it is consumed.
  - From: Electrification ← Arclight's own ULT; Argent Flow, Avywenna, Liino, Perlica, Zhuang Fangyi
- **ULT** Exploding Blitz: energy 90; applies Electrification, Electric Infliction; consumes Electric Infliction; forces Electrification. Performs a short forward dash while wreathed in arcs of electricity to deal Electric DMG and apply…
- Talent Wildland Trekker (Elite 2): Battle skill Tempestuous Arc improved: Triggering the additional effect 3 time(s) grants the team Electric DMG Dealt +0.08%…
- Talent Hannabit Wisdom (Elite 3): 50% chance to ignore an Arts Infliction applied on her.

## Ardelia — 6★ Supporter · Nature · Arts Unit
Write `Ardelia` (also: Арделия, Ардель). Actions: BA FS FIN DIVE BS CS ULT
- **BA** Rocky Whispers: 4-sequence chain 4.33 s, FS +18 SP, FS 18 Stagger.
- **BS** Dolly Rush: SP 100; applies Susceptible, Physical Susceptibility, Arts Susceptibility; consumes Corrosion. Hops on Mr. Dolly and rams the target to deal Nature DMG.
- **CS** Eruption Column: CD 18/17 s, +10 energy; applies Corrosion; forces Corrosion. Launches a homing Volcanic Cloud at a target enemy that deals Nature DMG when close enough to the…
  - Trigger: When the controlled operator performs a Final Strike on an enemy with no stacks of Vulnerability or Arts Infliction.
- **ULT** Wooly Party: energy 90, Duration 3 s. Ardelia enters a mobile channeling state and summons the aid of Mr. Dolly. Multiple copies of Mr.
- Talent Friendly Presence (Elite 2): The battle skill Dolly Rush creates 3 Shadows of Mr. Dolly after hitting the enemy. The copies of Mr.
- Talent Mountainpeak Surfer (Elite 2): Battle skill Dolly Rush improved: Triggering the additional effect while an enemy with Corrosion is nearby immediately casts…

## Argent Flow — 6★ Guard · Electric · Sword
Write `Argent Flow` (also: Серебристый Поток). Actions: BA FS FIN DIVE BS1 BS2 CS ULT
- **BA** Dust Resplendent: 5-sequence chain 4.44 s, FS +25 SP, FS 23 Stagger.
- **BS** Darkness Cowed: SP 100; applies Lift (→ Vulnerable), Vulnerable. Argent Flow sweeps his lance and deals Physical DMG to nearby enemies and applies Lift to target(s) in…
- **CS** Stars Shifted: CD 19/18 s, +10 energy; applies Electric Infliction. Argent Flow wields his blade with lightning speed to unleash a multi-sequence attack that deals Electric…
  - Trigger: When an enemy becomes Vulnerable.
  - From: Vulnerable ← Argent Flow's own BS/Bolt Rush/ULT/talent Zenith of Voltmancy; Catcher, Chen Qianyu, Da Pan, Ember, Endministrator, Estella, Gilberta, Lifeng, Mi Fu, Mimino, Pogranichnik, Rossi
- **ULT** Heavens Sundered: energy 80; applies Electric Infliction, Crush (→ Vulnerable). Argent Flow mounts Nuli and charges with his lance, dealing continuous Electric DMG to targets in front…
- Bolt Rush adds 1 Vulnerable after consuming Electric Infliction.
- After CS, `BS` becomes Bolt Rush for a while.
- Talent Zenith of Voltmancy (Elite 2): When Argent Flow applies Electrification, this Electrification also increases all types of DMG Taken of the target for the…

## Avywenna — 5★ Striker · Electric · Polearm
Write `Avywenna` (also: Авивенна, Ависенна). Actions: BA FS FIN DIVE BS CS ULT
- **BA** Thunderlance: Blitz: 5-sequence chain 4.23 s, FS +19 SP, FS 17 Stagger.
- **BS** Thunderlance: Interdiction: SP 100; applies Electric Infliction. Leaps into mid-air to stir up a maelstrom with her lance, dealing some Electric DMG to nearby enemies…
- **CS** Thunderlance: Strike: CD 13/12 s, +0 energy; applies Electrification. Leaps into mid-air and throws 3 Thunderlances at the target, then deals 1 hit of Electric DMG to enemies…
  - Trigger: When controlled operator performs a Final Strike on a target with active Electric Infliction or Electrification.
  - From: Electric Infliction ← Avywenna's own BS; Antal, Arclight, Argent Flow, Perlica, Zhuang Fangyi | Electrification ← Arclight, Argent Flow, Liino, Perlica, Zhuang Fangyi
- **ULT** Thunderlance: Final Shock: energy 100, Thunderlance EX Duration 30 s. Throws a Thunderlance EX at the target area that deals massive Electric DMG to enemies nearby.
- Talent Expedited Delivery (Elite 2): After a thrown or returning Thunderlance or Thunderlance EX hits the enemy, Avywenna gains 4 Ultimate Energy.

## Camille — 6★ Vanguard · Heat · Polearm
Write `Camille` (also: Камиль, Камилла, Cam). Actions: BA FS FIN DIVE BS CS1 CS2 CS3 ULT
- **BA** Sanguine Absolution: 5-sequence chain 4.04 s, FS +20 SP, FS 18 Stagger.
- **BS** Blazing Exorcism: SP 100; applies Heat Infliction, Susceptible, Heat Susceptibility, Weaken. Camille summons Firefang Vesperwings that fly towards the enemy to deal Heat DMG and apply Heat…
- **CS** Heartstake Thorn: CD 19/18 s, +10 energy, SP Recovery 18/20, Hunter Pursuit SP Recovery 36/40. Performs a returning dash that deals Heat DMG and recovers some SP.
  - Trigger: When an enemy's Heat Infliction is consumed or absorbed.
  - Opens at the moment those stacks are CONSUMED: their presence alone does not open it.
  - From: Heat Infliction ← Camille's own BS/ULT; Akekuri, Antal, Laevatain, Rossi, Si, Wulfgard
- **ULT** Sanguine Downpour: energy 130, SP Recovery 36/40, Hunter Pursuit State Duration 15 s; applies Heat Infliction. Camille flies to the sky, rains down a barrage of spears, and follows through with a sweep attack.
- After ULT, `BS` becomes Hunter Pursuit for a while, counts as a combo skill, costs no SP.
- Talent Hunter of Transgression (Elite 2): Combo skill Heartstake Thorn improved: When hitting an enemy with hoveringFirefang Vesperwings, Camille restores [60 +…
- Talent Bloodfount Revival (Elite 3): Whenever Camille restores HP via a skill, he gains Heat DMG Dealt +4% (max stacks: 5) for 40s while other operators in the…

## Catcher — 4★ Defender · Physical · Great Sword
Write `Catcher` (also: Кэтчер, Кетчер). Actions: BA FS FIN DIVE BS CS ULT
- **BA** Basic Tactics: 4-sequence chain 4.92 s, FS +25 SP, FS 22 Stagger.
- **BS** Rigid Interdiction: SP 100, SP Return 30; applies Vulnerable. Raises a shield that can block attacks, grants Protection to self and nearby operators, and immediately…
- **CS** Timely Suppression: CD 35/33 s, +10 energy; applies Shield. A powerful downward punch that deals Physical DMG to the enemy, while granting shields to self and…
  - Trigger: When an enemy starts charging up a skill, or when the controlled operator is attacked and falls below 40% HP.
- **ULT** Textbook Assault: energy 80, Weakness Duration 8 s; applies Knock Down (→ Vulnerable), Weaken. Swings the greatsword to perform 2 consecutive slashes to deal Physical DMG and apply Weakness, followed…

## Chen Qianyu — 5★ Guard · Physical · Sword
Write `Chen Qianyu` (also: Чень, Чен, Чэнь, Chen). Actions: BA FS FIN DIVE BS CS ULT
- **BA** Soaring Break: 5-sequence chain 3.61 s, FS +18 SP, FS 16 Stagger.
- **BS** Ascending Strike: SP 100; applies Lift (→ Vulnerable). Performs an uppercut slash at the target enemy, dealing Physical DMG and Lift.
- **CS** Soar to the Stars: CD 16/15 s, +10 energy; applies Lift (→ Vulnerable). A slashing dash that passes through the target enemy and deals Physical DMG and Lift to all enemies…
  - Trigger: When an enemy becomes Vulnerable.
  - From: Vulnerable ← Chen Qianyu's own BS; Argent Flow, Catcher, Da Pan, Ember, Endministrator, Estella, Gilberta, Lifeng, Mi Fu, Mimino, Pogranichnik, Rossi
- **ULT** Blade Gale: energy 70. A 7-sequence slash attack that deals Physical DMG with each sequence to the target enemy.
- Talent Slashing Edge (Elite 2): After hitting an enemy with skills, Chen gains ATK +8% for 10s. This effect can reach 5 stacks.
- Talent Momentum Breaker (Elite 3): Interrupting the enemy's charge up deals another 10 Stagger.

## Da Pan — 5★ Striker · Physical · Great Sword
Write `Da Pan` (also: Да Пан, ДаПан, Пан). Actions: BA FS FIN DIVE BS CS ULT
- **BA** ROLLING CUT!: 4-sequence chain 4.14 s, FS +21 SP, FS 20 Stagger.
- **BS** FLIP DA WOK!: SP 100; applies Lift (→ Vulnerable). Takes out a wok, quickly charges it up, and performs a powerful wok flip that deals Physical DMG and…
- **CS** MORE SPICE!: CD 20/19 s, +10 energy; applies Crush (→ Vulnerable). Swings the wok at the enemy to deal massive Physical DMG and Crush. This Crush also deals more DMG.
  - Trigger: When an enemy reaches 4 stacks of Vulnerability.
  - From: Vulnerable ← Da Pan's own ULT/BS/FLIP DA WORK!/P5 Fire it Up/HOP 'N DUNK!; Argent Flow, Catcher, Chen Qianyu, Ember, Endministrator, Estella, Gilberta, Lifeng, Mi Fu, Mimino, Pogranichnik, Rossi
- **ULT** CHOP 'N DUNK!: energy 90; applies Lift (→ Vulnerable). Da Pan slams the chopping board to forcibly Lift all enemies in the area of effect in front of him.
- Talent Reduce and Thicken (Elite 2): After consuming 1 Vulnerability stack, Da Pan gains Physical DMG Dealt +6% for 10s. This effect can reach 4 stacks.
- Talent Salty or Mild (Elite 3): Ultimate CHOP 'N DUNK! improved: For every enemy hit by the final sequence of the ultimate, gains 1 stack of Prep…

## Ember — 6★ Defender · Heat · Great Sword
Write `Ember` (also: Эмбер). Actions: BA FS FIN DIVE BS CS ULT
- **BA** Sword Art of Assault: 4-sequence chain 5.44 s, FS +28 SP, FS 25 Stagger.
- **BS** Forward March: SP 100; applies Knock Down (→ Vulnerable). A leap followed by a heavy slam that deals Heat DMG, Knock Down, and Stagger to all enemies in a…
- **CS** Frontline Support: CD 19/18 s, +10 energy; applies Knock Down (→ Vulnerable). Leaps at the target enemy and unleashes a heavy slam that deals Physical DMG and Knock Down while giving…
  - Trigger: When the controlled operator is attacked.
- **ULT** Re-Ignited Oath: energy 100, Shield Duration 10 s; applies Shield. Slams the ground to deal Heat DMG to nearby enemies, while granting every teammate a Shield based on…
- Talent Inflamed for the Assault (Elite 2): When casting the battle skill Forward March and the combo skill Frontline Support, Ember gains 50% Protection and is less…
- Talent Pay the Ferric Price (Elite 3): When Ember receives DMG from the enemy, she gains ATK +9% for 7s. This effect can reach 3 stacks.

## Endministrator — 6★ Guard · Physical · Sword
Write `Endministrator` (also: Эндмин, Эндминистратор, Endmin, Endie). Actions: BA FS FIN DIVE BS CS ULT
- **BA** Destructive Sequence: 5-sequence chain 4.15 s, FS +20 SP, FS 18 Stagger.
- **BS** Constructive Sequence: SP 100; applies Crush (→ Vulnerable). A forceful burst of Originium Crystals that attacks enemies within the area of effect.
- **CS** Sealing Sequence: CD 16/15 s, +10 energy; applies Originium Crystal. Rushes to the enemy's side to deal Physical DMG and attach Originium Crystals that temporarily seal…
  - Trigger: When another operator in the team deals DMG with combo skills.
- **ULT** Bombardment Sequence: energy 80; consumes Originium Crystal. Bombards the ground with Originium Crystals, dealing massive Physical DMG to all enemies within a…
- Talent Essence Disintegration (Elite 2): When the Originium Crystals attached to the enemy are consumed, the Endministrator gains ATK +30% for 15s.

## Estella — 4★ Guard · Cryo · Polearm
Write `Estella` (also: Эстелла, Эстель). Actions: BA FS FIN DIVE BS CS ULT
- **BA** Audio Noise: 4-sequence chain 4.4 s, FS +19 SP, FS 17 Stagger.
- **BS** Onomatopoeia: SP 100; applies Cryo Infliction. A lance thrust that fires a stream of freezing sound waves that deal Cryo DMG and apply Cryo Infliction…
- **CS** Distortion: CD 18/17 s, +10 energy; applies Lift (→ Vulnerable), Susceptible, Physical Susceptibility. Quickly moves to the enemy's side to deal Physical DMG and forcibly Lift enemies in a small area.
  - Trigger: When an enemy suffers Solidification.
  - From: Solidification ← Estella's own P5 Survival is a Win; Alesh, Snowshine, Xaihi, Yvonne
- **ULT** Tremolo: energy 70; applies Lift (→ Vulnerable). Estella expends all her strength to unleash a powerful slam of the spear shaft, dealing Physical DMG to…
- Talent Commiseration (Elite 2): When triggering Shatter, the next battle skill Onomatopoeia cast returns 15 SP. This effect cannot stack.
- Talent Laziness Pays Off Now (Elite 3): Ignores Cryo Infliction and takes -20% Cryo DMG.

## Fluorite — 4★ Caster · Nature · Handcannon
Write `Fluorite` (also: Флюорит, Фторит). Actions: BA FS FIN DIVE BS CS ULT
- **BA** Signature Gun Kata: 4-sequence chain 3.7 s, FS +15 SP, FS 15 Stagger.
- **BS** Tiny Surprise: SP 100; applies Nature Infliction, Slow. Kicks an Improvised Explosive that sticks to the target, applying Slow and exploding after a short…
- **CS** Free Giveaway: CD 40/38 s, +10 energy; applies Nature Infliction, Cryo Infliction, Arts Infliction. Shoots the target enemy to trigger a special explosion that deals Nature DMG and applies another Arts…
  - Trigger: When an enemy has 2 or more stacks of Cryo Infliction or Nature Infliction.
  - From: Cryo Infliction ← Fluorite's own ULT; Alesh, Antal, Estella, Last Rite, Si, Snowshine, Tangtang, Xaihi | Nature Infliction ← Fluorite's own ULT/P5 Craver of Chaos/BS; Antal, Arcane, Gilberta, Kay, Purrchena, Yvonne
- **ULT** Apex Prankster: energy 100; applies Nature Infliction, Cryo Infliction, Arts Infliction. Fluorite quickly moves in an arc and rapidly fires at the target within the arc to deal 4 sequences of…
- ULT cast while the Improvised Explosive of BS is stuck sets it off at once.
- CS adds one stack of whichever of Cryo/Nature Infliction already stands (1+ stacks).
- ULT adds one stack of whichever of Cryo/Nature Infliction already stands (2+ stacks).
- Talent Unpredictable (Elite 3): Grants 20% chance of Arts DMG immunity and grants Fluorite ATK +20% for 10s. This effect cannot stack.

## Gilberta — 6★ Supporter · Nature · Arts Unit
Write `Gilberta` (also: Гилберта). Actions: BA FS FIN DIVE BS CS ULT
- **BA** Arcane Staff: Beam Cohesion Arts: 4-sequence chain 3.57 s, FS +16 SP, FS 16 Stagger.
- **BS** Arcane Staff: Gravity Mode: SP 100; applies Nature Infliction. Initiates Arts channeling that creates a gravity well.
- **CS** Arcane Staff: Matrix Displacement: CD 20/19 s, +10 energy; applies Arts Reaction, Lift (→ Vulnerable). A quick casting of the Arts that generates a gravity pull, which then deals Nature DMG and forcibly…
  - Trigger: When an Arts Reaction is applied to an enemy.
  - From: Arts Reaction ← 16 other operators (see "applies" in their entries)
- **ULT** Arcane Staff: Gravity Field: energy 90, Field Duration 5 s; applies Nature Infliction, Arts Susceptibility, Slow. Creates an Anomalous Gravity Field that instantly deals 1 hit of Nature DMG and applies Nature…
- Talent Late Reply (Elite 3): Battle skill Arcane Staff: Gravity Mode and combo skill Arcane Staff: Matrix Displacement improved: Hitting at least 2…

## Kay — 6★ Vanguard · Nature · Polearm
Write `Kay` (also: Кей). Actions: BA FS FIN DIVE BS CS ULT
- **BA** Wild Wacky-Whack: 5-sequence chain 4.54 s, FS +20 SP, FS 17 Stagger.
- **BS** "Really Heavy Bash": SP 100; applies Nature Infliction, Combustion; forces Combustion. Kay leaps into mid-air for a short power-up, salvages all her Weapons, then unleashes a powerful ground…
- **CS** "Really Kwik Smash": CD 7/6 s, +5 energy, SP Recovery 11/12; applies Nature Infliction, Nature Burst, Arts Burst. Kay throws a Weapon at the target to deal Nature DMG. Hitting the enemy recovers some SP and also…
  - Trigger: While Kay has ≥ 1 Weapon and either Nature Infliction is applied OR Arts Burst DMG is dealt to the enemy.
  - From: Nature Infliction ← Kay's own BS/ULT; Antal, Arcane, Fluorite, Gilberta, Purrchena, Yvonne | Arts Burst ← Tangtang, Typhoeus
- **ULT** "Really Sweet Combi-Bonker!": energy 150, SP Recovery 27/30, SP Recovery per Picnic Snack 10; applies Nature Infliction. Kay kitbashes a combi-bonker that she swings multiple times before throwing it to cause an explosion…
- Talent Bottomless Arsenal (Elite 3): Kay starts with 3 Weapons. When the battle ends, Kay salvages all thrown Weapons.
- Talent Have a Waffle! (Elite 3): When an enemy is Staggered or triggers a Stagger Node, it drops 1 Picnic Waffle. Effect only triggers once every 20s.

## Laevatain — 6★ Striker · Heat · Sword
Write `Laevatain` (also: Лэватейн). Actions: BA FS FIN DIVE BS CS ULT
- **BA** Flaming Cinders: 5-sequence chain 3.51 s, FS +20 SP, FS 18 Stagger.
- **BS** Smouldering Fire: SP 100, +100 energy (Additional ATK Ultimate Energy Gain); applies Combustion; forces Combustion. Summons a Magma Fragment to continuously attack enemies and deal Heat DMG.
- **CS** Seethe: CD 10/9 s, +25 energy (Ultimate Energy Gain when Hitting 1 Enemy), +30 energy (Ultimate Energy Gain when Hitting 2 Enemies), +35 energy (Ultimate Energy Gain when Hitting 3 Enemies). Fire erupts beneath the feet of any enemy with Combustion or Corrosion, dealing Heat DMG to them.
  - Trigger: When an enemy suffers Combustion or Corrosion.
  - From: Combustion ← Laevatain's own P3 Fragments from the Past/BS; Kay, Wulfgard | Corrosion ← Arcane, Ardelia
- **ULT** Twilight: energy 300, Duration 15 s; applies Heat Infliction; takes control. Laevatain summons her Sviga Lævi and becomes the controlled operator.
- Own stacks Melting Flame (max 4) from BS, CS; at 4, BS spends them and applies Combustion.
- Talent Scorching Heart (Elite 3): After the controlled operator's Final Strike or Finisher hits the enemy, Laevatain absorbs Heat Infliction from nearby…

## Last Rite — 6★ Striker · Cryo · Great Sword
Write `Last Rite` (also: Ласт Райт, ЛастРайт, LR, Панихида). Actions: BA FS FIN DIVE BS CS ULT
- **BA** Dance of Rime: 4-sequence chain 5.63 s, FS +30 SP, FS 25 Stagger.
- **BS** Esoteric Legacy of Seš'qa: SP 100, +16 energy, SP Return 30; applies Cryo Infliction; its effects land with the controlled operator's next Final Strike. Performs a Hypothermic Perfusion on the controlled operator's weapon and returns some SP.
- **CS** Winter's Devourer: CD 9/8 s, +40 energy (Base Ultimate Energy Gain), +15 energy (Additional Ultimate Energy Gain per Infliction Stack); consumes Cryo Infliction. Encases the target enemy in icicles and shatters them to consume all Cryo Infliction stacks of the said…
  - Trigger: When an enemy has 3 or more Cryo Infliction stacks.
  - From: Cryo Infliction ← Last Rite's own BS; Alesh, Antal, Estella, Fluorite, Si, Snowshine, Tangtang, Xaihi
- **ULT** Vigil Services: energy 240. Last Rite encases herself in frost armor, creates an ice scythe to perform 3 slashes, and gains immunity…
- Talent Hypothermia (Elite 2): After Last Rite consumes any Arts Infliction, she applies Cryo Susceptibility to the target with the effect of [Number of…

## Lifeng — 6★ Guard · Physical · Polearm
Write `Lifeng` (also: Лифэн, Лифен, Ли Фэн). Actions: BA FS FIN DIVE BS CS ULT
- **BA** Ruination: 4-sequence chain 3.77 s, FS +21 SP, FS 19 Stagger.
- **BS** Turbid Avatar: SP 100; applies Knock Down (→ Vulnerable), Susceptible, Physical Susceptibility. Swings the polearm multiple times to deal 2 hits of Physical DMG, then slams the ground to deal Physical…
- **CS** Aspect of Wrath: CD 16/15 s, +10 energy; applies Link. Unleashes an aspect that performs a spear thrust to deal Physical DMG and grants Link.
  - Trigger: When the controlled operator performs a Final Strike on an enemy with Physical Susceptibility or Breach.
  - From: Physical Susceptibility ← Lifeng's own P1 Breaking the Obsession/BS; Ardelia, Estella, Mi Fu, Mimino | Breach ← Pogranichnik
- **ULT** Heart of the Unmoving: energy 90; applies Knock Down ×2 (→ Vulnerable). Unleashes an aspect that performs an Immovable Vajra Slam.
- Talent Subduer of Evil (Elite 3): Applying Knock Down also deals 100% ATK of Physical DMG.

## Liino — 6★ Supporter · Electric · Polearm
Write `Liino` (also: Лиино). Actions: BA FS FIN DIVE BS CS ULT
- **BA** Starry Heart Throb: 5-sequence chain 3.69 s, FS +20 SP, FS 19 Stagger.
- **BS** Dazzling Focus: SP 25. Liino deals Electric DMG to enemies and then enters her Vocalist Stance.
- **CS** Delightful Harmonics: CD 9/8 s, +20 energy. Liino deals Electric DMG to enemies, grants HP Treatment to the controlled operator, and gains…
  - Trigger: While Vocalist Stance is active, an Arts Reaction is consumed or is applied on an enemy.
  - Opens when it is applied, and again when it is consumed.
  - From: Arts Reaction ← Liino's own ULT; 16 other operators (see "applies" in their entries)
- **ULT** Dawnstar Concerto: energy 160, Beat Interval 1.5 s, Cosmovoice Stance Duration 15 s; applies Electrification, Electric Amp, Nature Amp; forces Electrification. Liino grants HP Treatment to the entire team, enters her Cosmovoice Stance at the same time, unleashes a…
- BS enters Vocalist Stance.
- ULT enters Cosmovoice Stance, replacing Vocalist Stance.
- Talent Starry Boost of 1st Magnitude (Elite 3): For 30s after casting Liino's combo skill Delightful Harmonics, casting a battle skill of an Electric or Nature operator…

## Mi Fu — 6★ Guard · Physical · Great Sword
Write `Mi Fu` (also: Ми Фу, Мифу, MiFu, Mifu). Actions: BA FS FIN DIVE BS1 BS2 BS3 CS ULT
- **BA** Fistmancer of Blades: 4-sequence chain 4.16 s, FS +28 SP, FS 25 Stagger.
- **BS** Qingbo Triplex: SP 100 / 50 / 50 by stage, SP Return 50; applies Crush (→ Vulnerable); consumes Vulnerable. Keep casting Mi Fu's battle skill to unleash 3 different moves.
- **CS** Fists of No Regrets: CD 20/19 s, +10 energy; applies Susceptible, Physical Susceptibility. Mi Fu unleashes a devastating uppercut at the enemy, dealing Physical DMG and applying temporary…
  - Trigger: When an enemy has 3 or more Vulnerability stacks.
  - From: Vulnerable ← Mi Fu's own BS/ULT; Argent Flow, Catcher, Chen Qianyu, Da Pan, Ember, Endministrator, Estella, Gilberta, Lifeng, Mimino, Pogranichnik, Rossi
- **ULT** Pile of No Mercy: energy 80; applies Lift (→ Vulnerable). After a short power up, Mi Fu dashes forward to forcibly Lift a target into mid-air, then slams the said…
- Talent Vigilant Fury (Elite 3): Combo skill improved: Casting the combo creates a shield with 30% Max HP and a duration of 10s.

## Mimino — 5★ Supporter · Physical · Handcannon
Write `Mimino` (also: Мимино). Actions: BA FS FIN DIVE BS1 BS2 CS ULT
- **BA** CQB Tactics: 5-sequence chain 3.63 s, FS +16 SP, FS 16 Stagger.
- **BS** Counter-Assault Tactic: SP 100 / 50 by stage, SP Return 50; applies Vulnerable, Amp, Protect, Physical Amp. The battle skill has 2 different moves when cast consecutively. Battle Skill MOVE 1 is Zone Marking.
- **CS** Concentrating Fusillade: CD 23/21 s, +10 energy. Mimino lays down a continuous barrage with her "Peacekeeper" Rotary Guns to deal Physical DMG, then…
  - Trigger: When applying Lift, Knock Down, Solidification, or Immobilization on an enemy with a Portable Defender sticking on them.
  - From: Lift ← Mimino's own ULT; Argent Flow, Chen Qianyu, Da Pan, Estella, Gilberta, Mi Fu, Rossi | Knock Down ← Catcher, Da Pan, Ember, Lifeng | Solidification ← Alesh, Estella, Snowshine, Xaihi, Yvonne | Immobilization ← Si, Tangtang
- **ULT** Direct LoS Firing: energy 130, Duration 12 s; applies Lift (→ Vulnerable), Susceptible, Physical Susceptibility. Mimino charges forward and applies Force Lift and temporary Physical Susceptibility to targets in front…
- `BS1` sticks the Portable Defender on the enemy. While it is on (20 s), either `BS2` sets it off, or the combo does, opened by Lift/Knock Down/Solidification/Immobilization applied AFTER it was stuck: the enhanced explosion lands 1.5 s later and no `BS2` is needed. The engine reads `BS` without a number as `BS1` or `BS2`.
- Talent Pre-Ops Mobilization (Elite 2): Entering the Temp DEF-Zone and Armed DEF-Zone grants the controlled operator an additional Stamina Regeneration +25%.

## Perlica — 5★ Caster · Electric · Arts Unit
Write `Perlica` (also: Перлика). Actions: BA FS FIN DIVE BS CS ULT
- **BA** Protocol α: Breach: 4-sequence chain 3.93 s, FS +15 SP, FS 15 Stagger.
- **BS** Protocol ω: Strike: SP 100; applies Electric Infliction. Unleashes a bolt of electro-magnetic energy that deals Electric DMG and Electric Infliction to enemies…
- **CS** Instant Protocol: Chain: CD 20/19 s, +10 energy; applies Electrification; forces Electrification. Unleashes stored electro-magnetic energy to bombard the target, dealing Electric DMG and forcibly…
  - Trigger: When controlled operator performs a Final Strike on any enemy.
- **ULT** Protocol ε: 70.41K: energy 80. Tele-protocols a massive piece of orbital debris into the battlefield with devastating impact.
- Talent Cycle Protocol (Elite 3): Combo skill Instant Protocol: Chain improved: When hitting a Vulnerable enemy, the hit chains 1 more time.

## Pogranichnik — 6★ Vanguard · Physical · Sword
Write `Pogranichnik` (also: Пограничник, Погран, Pogr). Actions: BA FS FIN DIVE BS CS ULT
- **BA** All-Out Offensive: 5-sequence chain 4.47 s, FS +20 SP, FS 18 Stagger.
- **BS** The Pulverizing Front: SP 100, SP back 5–35 at lv 12 (most: SP Recovery by Consuming 4 Vulnerability Stacks); applies Breach (→ Vulnerable), Vulnerable. Pogranichnik performs a 2-sequence slash attack at enemies in front of him, dealing Physical DMG,…
- **CS** Full Moon Slash: CD 18/17 s, +10 energy, SP back 5–23 at lv 12 (most: Enhanced SEQ 3 SP Recovery); consumes Vulnerable. Performs a number of slash sequences (up to 3) based on the max number of Vulnerability stacks consumed…
  - Trigger: When Crush or Breach consumes the enemy's Vulnerability stack(s).
  - Opens at the moment those stacks are CONSUMED: their presence alone does not open it.
  - From: Crush ← Argent Flow, Da Pan, Endministrator, Mi Fu | Breach ← Pogranichnik's own BS | Vulnerable ← Pogranichnik's own BS; Argent Flow, Catcher, Chen Qianyu, Da Pan, Ember, Endministrator, Estella, Gilberta, Lifeng, Mi Fu, Mimino, Rossi
- **ULT** Shieldguard Banner, Forward: energy 90, Harass SP Recovery 7.5/10, Decisive Assault SP Recovery 30/40, Steel Oath Duration 30 s. Summons 4 Shieldguards to advance and push all enemies along the way towards the target, dealing…
- ULT gives 5 Steel Oath; each Physical Status on the enemy or hit of the own combo spends one (Harass); the last one triggers Decisive Assault.
- CS is one press; the Vulnerable stacks it consumes decide how many slashes (up to 3). Do not write stages for it.
- Talent The Living Banner (Elite 2): During battle, recovering 80 SP with his own skills grants Fervent Morale for 20s.

## Purrchena — 5★ Defender · Physical · Sword
Write `Purrchena` (also: Муррчена, Пуррчена). Actions: BA FS FIN DIVE BS CS ULT
- **BA** DESSERT! HAVE SOME!: 3-sequence chain 4.89 s, FS +23 SP, FS 21 Stagger.
- **BS** I'M NOT SLEEPING!: SP 100, SP Return 20, Additional SP Return 20; applies Nature Infliction, Protect. Purrchena raises up her shield to block an attack and immediately returns some SP.
- **CS** CAKE OR "PREZZIE": CD 23/22 s, +10 energy. Throws a Giftbox at the controlled operator. The Giftbox opens after a short delay, granting HP…
  - Trigger: When the controlled operator is attacked.
- **ULT** NAUGHTY IS BANNED!: energy 100, Susceptibility Duration 5 s; applies Susceptible, Arts Susceptibility. Purrchena opens 3 Big Feline's Prezzies. Each Big Feline's Prezzie randomly reveals a Bomb or a piece of…
- Talent Your sorry came LATE! (Elite 2): Battle skill I'M NOT SLEEPING! improved: After successfully blocking an enemy attack for the first time, the skill gives 10…

## Rossi — 6★ Guard · Physical · Sword
Write `Rossi` (also: Росси, Рosси, Ros). Actions: BA FS FIN DIVE BS CS1 CS2 ULT
- **BA** Seething Wolfblood: 5-sequence chain 4.63 s, FS +21 SP, FS 18 Stagger.
- **BS** Crimson Shadow: SP 100; applies Lift (→ Vulnerable). Charges to the target to deal Physical DMG and apply Lift.
- **CS** Moment of Blazing Shadow: CD 15/14 s, +10 energy (SEQ 1 Ultimate Energy Gain), +10 energy (SEQ 2 Ultimate Energy Gain); applies Lift (→ Vulnerable), Vulnerable; consumes Arts Infliction. Rossi's combo skill has 2 consecutive sequences. COMBO SEQUENCE 1 deals Physical DMG to the target.
  - Trigger: When an enemy has both Vulnerability and Arts Infliction stacks.
  - From: Vulnerable ← Rossi's own BS; Argent Flow, Catcher, Chen Qianyu, Da Pan, Ember, Endministrator, Estella, Gilberta, Lifeng, Mi Fu, Mimino, Pogranichnik | Arts Infliction ← Rossi's own ULT; 23 other operators (see "applies" in their entries)
- **ULT** "Razorclaw" Ambuscade: energy 110; applies Heat Infliction. Rossi flutters her cape and unleashes a flurry of stabs that quickly deals multiple sequences of Heat…
- `CS2!` (pressed with perfect timing) adds 1 more Vulnerable stack. Write `!` only if the player says they hit it.
- Talent Nicks and Scratches (Elite 2): Battle skill improved: After Wolven Ambrage deals DMG, Rossi applies Razor Clawmark to the target for 25s.

## Si — 6★ Supporter · Cryo · Great Sword
Write `Si` (also: Си). Actions: BA FS FIN DIVE BS1 BS2 BS3 CS ULT
- **BA** Artistic Urge: 5-sequence chain 4.12 s, FS +20 SP, FS 18 Stagger.
- **BS** Brushwork Realm: SP 100 / 15 / 0 by stage; applies Heat Infliction, Cryo Infliction, Fixed DMG, Immobilization. Si deals Cryo DMG and applies Artful Intent, Immobilization, and Cryo Infliction (or Heat Infliction if…
- **CS** Fully Envisioned: CD 16/15 s, +10 energy. Si summons an Ink Lung that deals Cryo DMG. This DMG is based on the highest stacks of Arts Infliction…
  - Trigger: When an enemy's Cryo Infliction or Heat Infliction is consumed or absorbed.
  - Opens at the moment those stacks are CONSUMED: their presence alone does not open it.
  - From: Cryo Infliction ← Si's own BS; Alesh, Antal, Estella, Fluorite, Last Rite, Snowshine, Tangtang, Xaihi | Heat Infliction ← Si's own BS; Akekuri, Antal, Camille, Laevatain, Rossi, Wulfgard
- **ULT** No One Spoils the Fun: energy 80, Amp Duration 12 s; applies Amp, Arts Amp, Heat Amp, Cryo Amp. Si summons a Giant Ink Lung from her painting that deals Cryo DMG and grants temporary Cryo Amp and Heat…
- Team slot: Cryo Infliction (or Heat Infliction if a Heat element operator is in Team Position 01)
- Team slot: Ultimate skill No One Spoils the Fun improved: After casting, Team Position 01 operator's combo skill cooldown length -10s.
- Team slot: Ultimate skill No One Spoils the Fun improved: After casting, Team Position 01 operator's combo skill cooldown length -20s.
- Talent Proxy's Patronage (Elite 2): Ultimate skill No One Spoils the Fun improved: After casting, Team Position 01 operator's combo skill cooldown length -20s.

## Snowshine — 5★ Defender · Cryo · Great Sword
Write `Snowshine` (also: Сноушайн, Светоснежка). Actions: BA FS FIN DIVE BS CS ULT
- **BA** Hypothermic Assault: 3-sequence chain 5.03 s, FS +25 SP, FS 23 Stagger.
- **BS** Saturated Defense: SP 100, SP Return 30; applies Cryo Infliction, Protect. Raises a shield that can block attacks, grants Protection to self and nearby operators, and immediately…
- **CS** Polar Rescue: CD 24/23 s, +10 energy. Snowshine throws a Snowfield SAR Assistant at the controlled operator.
  - Trigger: After controlled operator gets attacked and drops below 60% HP.
- **ULT** Frigid Snowfield: energy 80, DMG Over Time Interval 0.5 s, Duration 5 s; applies Solidification; forces Solidification. Leaps into mid-air with a jetpack before slamming down with her shield to deal massive Cryo DMG to…
- Talent SAR Professional (Elite 3): Battle skill Saturated Defense improved: After successfully retaliating an enemy attack, Snowshine gains another 10 Ultimate…

## Tangtang — 6★ Caster · Cryo · Handcannon
Write `Tangtang` (also: Тангтанг, Тантан, Тан). Actions: BA FS FIN DIVE BS CS ULT
- **BA** I'LL BLOW YOUR MIND!: 5-sequence chain 3.87 s, FS +18 SP, FS 18 Stagger.
- **BS** IMA WAVERIDAAH!: SP 100, SP Return per Whirlpool 20; applies Cryo Infliction, Susceptible, Arts Susceptibility. Tangtang jumps out from the water and fires a point-blank shot that deals Cryo DMG to the enemy and…
- **CS** RIVER, TO ME!: CD 13/12 s, +10 energy; applies Arts Burst. Tangtang unleashes a powerful jet stream that penetrates all enemies in its path, deals Cryo DMG to…
  - Trigger: When applying Cryo Infliction or dealing Arts Burst DMG to an enemy.
  - From: Cryo Infliction ← Tangtang's own BS; Alesh, Antal, Estella, Fluorite, Last Rite, Si, Snowshine, Xaihi | Arts Burst ← Kay, Typhoeus
- **ULT** DA CHIEF SEES YOU!: energy 90, OLDEN STARE Duration 4 s; applies Immobilization. Tangtang opens her eyepatch and unleashes an OLDEN STARE from her eye that applies temporary…
- CS leaves a Whirlpool (up to 2); BS spends them for more Waterspout and, with several, Arts Susceptibility.
- Talent Riot Bringer (Elite 3): During OLDEN STARE, performing a dive attack with the controlled operator ends its evolution early and creates a Waterspout.

## Typhoeus — 6★ Striker · Nature · Arts Unit
Write `Typhoeus` (also: Тифея). Actions: BA FS FIN DIVE BS CS1 CS2 ULT
- **BA** Wildlands Huntress: 5-sequence chain 3.97 s, FS +21 SP, FS 17 Stagger.
- **BS** Piercing Arrows of the Woods: SP 100, +12 energy (Additional Ultimate Energy); applies Nature Burst, Sign, Arts Burst; consumes Nature Infliction. Typhoeus leaps into the air and enters a short Hovering state, during which she can unleash 5 Aerial…
- **CS** Rampant Thorns: CD 21/19 s, +10 energy; applies Slow. Typhoeus converts all her Signs to Hunting Arrows and resets her Aerial Basic Attack (ABATK) attempts.
  - Trigger: When Typhoeus reaches max Signs.
  - Waits on the operator's own Sign count, which the engine does not track: the site does not check this trigger.
- **ULT** Call of Ice Mountain: energy 200. Typhoeus fires an Imbued Arrow that explodes after hitting the enemy and deals massive Nature DMG to…
- Talent Prey Checklist (Elite 3): Whenever a Nature Burst is triggered on an enemy, Typhoeus gains 1 Sign.

## Wulfgard — 5★ Caster · Heat · Handcannon
Write `Wulfgard` (also: Вульфгард, Вульф, Вулфгард). Actions: BA FS FIN DIVE BS CS ULT
- **BA** Rapid Fire Akimbo: 4-sequence chain 4.5 s, FS +18 SP, FS 18 Stagger.
- **BS** Thermite Tracers: SP 100; applies Heat Infliction; consumes Arts Reaction. Fires multiple shots at the target that deal some Heat DMG. The final shot also applies Heat Infliction.
- **CS** Frag Grenade·β: CD 20/19 s, +10 energy; applies Heat Infliction, Arts Infliction. Throws a frag grenade at the target's location that explodes upon hitting the ground, dealing Heat DMG…
  - Trigger: When an Arts Infliction is applied to an enemy.
  - From: Arts Infliction ← Wulfgard's own BS; 23 other operators (see "applies" in their entries)
- **ULT** Wolven Fury: energy 90; applies Combustion; forces Combustion. Fire a rapid barrage of shots and unleashes the Wolven Fury to attack nearby enemies, dealing 5 hits of…
- Talent Scorching Fangs (Elite 2): Whenever Wulfgard applies Combustion, he gains Scorching Fangs for 10s. This effect cannot stack.
- Talent Code of Restraint (Elite 3): Whenever the battle skill Thermite Tracers successfully consumes an Arts Reaction, return 10 SP.

## Xaihi — 5★ Supporter · Cryo · Arts Unit
Write `Xaihi` (also: Сяохи, Ксайхи, Хайхи, Сайхи). Actions: BA FS FIN DIVE BS CS ULT
- **BA** Cooldown: 5-sequence chain 3.43 s, FS +15 SP, FS 15 Stagger.
- **BS** Distributed DoS: SP 100; applies Amp, Arts Amp. Summons an Auxiliary Crystal that orbits the controlled operator for a while.
- **CS** Stress Testing: CD 8/7 s, +10 energy; applies Cryo Infliction. Quickly charges up the Auxiliary Crystal and launches it at the enemy to deal Cryo DMG and Cryo…
  - Trigger: When the Auxiliary Crystal uses up its HP treatments.
- **ULT** Stack Overflow: energy 80, Duration 12 s; applies Amp, Arts Amp, Cryo Amp, Nature Amp. Applies temporary Cryo Amp and Nature Amp to the entire team.
- Talent Execute Process (Elite 2): Combo skill Stress Testing improved: Hitting an enemy with Cryo Infliction or Solidification also causes the enemy to suffer…
- Talent Freeze Protocol (Elite 3): Ultimate Stack Overflow improved: The ultimate also dispels Cryo Infliction and Solidification from the entire team.

## Yvonne — 6★ Striker · Cryo · Handcannon
Write `Yvonne` (also: Ивонна). Actions: BA FS FIN DIVE BS CS ULT
- **BA** Exuberant Trigger: 5-sequence chain 3.07 s, FS +17 SP, FS 17 Stagger.
- **BS** Brr-Brr-Bomb β: SP 100, +10 energy (Ultimate Energy from Solidification Applied), +30 energy (Additional Ultimate Energy Gain per Infliction Stack); applies Nature Infliction, Solidification; consumes Arts Infliction; forces Solidification. Throws a freezing bomb. The bomb explodes when it hits the enemy to deal Cryo DMG.
- **CS** Flashfreezer υ37: CD 19/18 s, +10 energy, +10 energy (Additional Ultimate Energy Gain); applies Solidification; forces Solidification. Immediately deploys Frost-e-Bytee next to the enemy. While active, Frost-e-Bytee constantly releases…
  - Trigger: When the controlled operator performs a Final Strike on an enemy with Solidification.
  - From: Solidification ← Yvonne's own talent Barrage of Technology/BS; Alesh, Estella, Snowshine, Xaihi
- **ULT** Cryoblasting Pistolier: energy 220, Duration 7 s; consumes Solidification; takes control. Immediately deploys the support bot Tink-a-Bella and makes Yvonne the controlled operator.
- From Elite 1 (Barrage of Technology): after BS applies Solidification, the next basic attack is a Final Strike.
- Talent Barrage of Technology (Elite 2): Battle skill Brr-Brr-Bomb β improved: After applying Solidification, the next basic attack directly becomes a Final Strike…
- Talent Freezing Point (Elite 3): Against enemies with active Cryo Infliction, gains Critical DMG Dealt +20%.

## Zhuang Fangyi — 6★ Striker · Electric · Arts Unit
Write `Zhuang Fangyi` (also: Чжуан Фанъи). Actions: BA FS FIN DIVE BS1 BS2 CS1 CS2 ULT
- **BA** Jolting Arts: 5-sequence chain 4.27 s, FS +18 SP, FS 18 Stagger.
- **BS** Mantra of Sundering: SP 100, +6 energy (Bonus Ultimate Energy per Thunder Strike); consumes Electrification. Consumes the target's Electrification to increase the DMG multiplier of this battle skill and create…
- **CS** Breath of Transformation: CD 18/17 s, +10 energy, +10 energy (Additional Ultimate Energy per Infliction Stack); applies Electrification; consumes Electric Infliction; forces Electrification. Zhuang Fangyi creates a Xiranblitz Array that attacks the enemy and deals Electric DMG.
  - Trigger: When the controlled operator's Final Strike or Finisher hits an enemy with Electric Infliction.
  - From: Electric Infliction ← Zhuang Fangyi's own ULT; Antal, Arclight, Argent Flow, Avywenna, Perlica
- **ULT** Smiting Tempest: energy 240, Duration 25 s; applies Electric Infliction; consumes Electrification. Transforms into the Empyrean of Truth that grants these enhancements: Zhuang Fangyi's basic attacks are…
