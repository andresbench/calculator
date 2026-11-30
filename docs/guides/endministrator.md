# Endministrator guide

Endmin is a physical Guard, the free protagonist and a strong operator at the same time. The main mechanic of the kit is the **seal made of crystals**. The combo puts it on the enemy, an ally breaks it, Endmin gets the shard damage and an ATK buff, and then finishes with a Crush on four stacks of Vulnerability.

Game version: **1.7** (before the event with the free Mimino). The default team is **Endmin / Chen / Pogranichnik / Lifeng**. The numbers come from the [Andre's Bench](https://andresbench.moe) calculator (recalculated 2026-11-27) and from in-game measurements. The footnotes show which is which. Endmin comes in two versions and you can pick either one, so I don't use he or she for Endmin in this text.

[![Endministrator cheat sheet: weapons, gear, stats, upgrade order, teams](endministrator/card-en.webp)](endministrator/card-en.webp)

## Contents

<nav class="toc" aria-label="Contents">

* [In short](#in-short)
  * [Endmin in high-end content](#endmin-in-high-end-content)
* [How to play](#how-to-play)
  * [Physical Statuses](#physical-statuses)
  * [Rotation](#rotation)
  * [Ultimates](#ultimates)
  * [Ultimate on a crowd](#ultimate-on-a-crowd)
* [Common mistakes](#common-mistakes)
* [Build](#build)
  * [Weapon](#weapon)
  * [Gear](#gear)
  * [Stats](#stats)
* [Upgrade order](#upgrade-order)
* [Teams](#teams)
  * [Main team: Endmin / Chen / Pogranichnik / Lifeng](#main-team-endmin-chen-pogranichnik-lifeng)
  * [Flex slot: who replaces Lifeng](#flex-slot-who-replaces-lifeng)
  * [If you have Argent Flow](#if-you-have-argent-flow)
  * [Starter team: Endmin / Chen / Perlica / Ardelia](#starter-team-endmin-chen-perlica-ardelia)
  * [Synergies](#synergies)
  * [Who to skip](#who-to-skip)
* [In detail](#in-detail)
  * [Abilities](#abilities)
  * [Potentials](#potentials)
  * [Breakdowns](#breakdowns)
  * [How the numbers were calculated](#how-the-numbers-were-calculated)

</nav>

## In short

| | |
|---|---|
| **Role** | main damage dealer of the physical team: more than half of the squad's damage (55–66%[^calc]) |
| **Weapon** | `Grand Vision`, no alternatives. The best replacements are `Lupine Scarlet` and `Eminent Repute` (−14% and −16% of Endmin's damage) |
| **Gear** | `Grizzled Edge` ×3 (gloves and both kits), armor: any with Physical DMG |
| **Stats** | Crit Rate ≈ Physical DMG > All Skill DMG > Ultimate DMG > Arts Intensity ≈ Agility. Item attributes: Agility and Strength |
| **Upgrades** | levels → combo to 10 → ultimate → basic attack → combo to 12 → battle skill |
| **Team** | Chen + Lifeng + Pogranichnik, flex slot is Lifeng. If you have Argent Flow, **Argent Flow + Chen + Rossi**: the damage rate is about 40% higher |
| **Main rule** | never let the seal expire; the ultimate goes into the seal, and on a crowd it goes after Lifeng's ultimate |

**Pros**
* Free, and so are the potentials: the story unlocks all of them.
* Does most of the squad's damage.
* The ultimate into the seal deals 1800% ATK (2080% at P4) with one press.

**Cons**
* Can't do anything alone: the combo waits for someone else's combo, and allies break the seal.
* The window is five seconds, the buff icons are very small, and you have to keep the order of presses
  in your head.
* Without the signature weapon Endmin loses 14–45% of damage[^calc].

### Endmin in high-end content

I comfortably clear high-end content with Endmin.

[![Echoes of War, Fervor I, November 2026](endministrator/shots/echoes-fervor-1.webp)](endministrator/shots/echoes-fervor-1.webp) [![Umbral Monument, Marked by Dark Shadows, October 2026](endministrator/shots/umbral-2026-10.webp)](endministrator/shots/umbral-2026-10.webp)

## How to play

The short version:

1. Your teammates build stacks of **Vulnerability** (Vulnerable) on the enemy.
2. One of them presses a combo, and that unlocks **Endmin's combo**: a seal appears on the
   enemy.
3. Within five seconds an **ally breaks the seal** with any Physical Status. Endmin gets
   shards for 400% ATK and ATK +30% for 15 seconds.
4. If the ultimate is ready, **ultimate into the seal**.
5. **Endmin's battle skill goes last**: Crush eats all the stacks, and the more there are, the harder
   the hit.

### Physical Statuses

| status | what it does |
|---|---|
| **Lift**, **Knock Down** | +1 stack of Vulnerability and a hit for 120% ATK |
| **Crush** | eats **all** the stacks, one hit: 300% ATK on one stack, up to 750% on four |
| **Breach** | also eats everything, hits weaker (100–250%), but applies Physical DMG Taken +12–24% for 12–30 s, and that is for the whole team[^breach-ai] |

The first hit on a fresh enemy doesn't apply a status. Instead of Lift or Knock Down it just applies Vulnerability[^z47][^z60], and on a target with no stacks Endmin's Crush applies one stack[^z81]. If "nothing worked" at the start of a fight, that's not a bug, that's the first step.

### Rotation

Notation: `BA` is the basic attack chain, `FS` is the Final Strike, `BS` is the battle skill,
`CS` is the combo skill, `ULT` is the ultimate. The calculator writes rotations the same way.

This is my base rotation, built in the release version of the calculator
(2026-11-07). It's not optimal and it's made for a team without potentials,
since that's where most people start. On the site it's the example rotation.

```
Lifeng: BS                Physical Susceptibility; the first hit gives Vulnerability
Endmin: BA > FS           the Final Strike unlocks Lifeng's combo
Chen: CS                  unlocked by Vulnerability
Lifeng: CS                Link
Endmin: CS                seal (unlocked by an ally's combo)
Chen: BS                  Lift breaks the seal: shards, ATK +30%, +1 stack
Endmin: BA > FS
Chen: BS                  one more stack
Pogranichnik: BS          Breach eats the stacks, Physical DMG Taken for the team
Endmin: BA > FS
Pogranichnik: CS          unlocked by Breach
Endmin: BA > FS
Lifeng: BS                Knock Down: a stack
Endmin: BA > FS
Lifeng: CS
Endmin: CS                seal
Endmin: ULT               ← into the seal (see below)
Lifeng: ULT               two Knock Downs: two stacks
Endmin: BA > FS ×2
Chen: BS > CS             Lift, one more stack
Endmin: BS                Crush on four stacks
Pogranichnik: CS          unlocked by the Crush
```

**Endmin's ultimate into the seal is an insert that isn't in the rotation as I played it.** In the
calculator it gives **+13% DPS** (37.9k → 42.8k on the boss dummy) and
+17% damage per cycle[^calc]. If a fight starts with the ultimate charged, spend it right away in the first seal,
at the very start: that way it comes back sooner. In the calculator the ultimate sits in the second seal, but in a fight it goes into the first: there's no need to chase the second window, an ultimate into the seal is strong even without a stagger[^z80].

Open in the calculator and plug in your own builds:
* [base rotation](https://andresbench.moe/#track?rot=nZFNDoJADEb3PUUPwMbt7HSiKxYa9ACToUIjlGQoC24viT8Bxhhg2_a9pl-VtSKDR8lrFvRNIFBytcGU7yRFgrYkwQs76bsEz00RnLAvhR_JG-JWg9MmQFcp106pNehLFwrKAXzvK8KdgZfO4CGDKTaU9lHplMFor0GbfQU2FtjZ9LYdAzU-b4Vmitml2OpI_kfw6d7S60LftpDmj4ksPwJ5Ag)
* [with the ultimate into the seal](https://andresbench.moe/#track?rot=nZG9DoIwFIX3PsXdZXHtpo1ODBr0AZpypTeWS1IuA28vRiX8GCNszUm_76SnQhJQw4HzkhhcFRE20ASh0goCsVQgHqFGG5SgLTWkdEMuEjAeGc5kuW0SOFVFtEzOM92Tt41qiVaqqD66WoPzNhaYK-VaFxC2Wr10GvaZGmNdtJtFx0wNejWYrBeYucBMbq_r6Kjh8xZoxpj5F1s8ye8JptE1vfTE8_xfx7rhpp81s3wZ6QE)

Why in a fight the ultimate goes into the first seal, what isn't obvious in the rotation, and how to import your own builds: ["Main team: details"](#main-team-details).

### Ultimates

You can't nail an ultimate to one spot in the rotation: it depends on the fight. The general
idea is this:

* **Endmin**: on a boss, into the seal or into a stagger. If it's charged at the start,
  into the very first seal. On a crowd, after the second hit of Lifeng's ultimate, onto the
  pile of enemies lying on the ground.
* **Chen**: also into the seal or into a stagger.
* **Pogranichnik**: when it's ready, for the squad's SP. Early in the fight
  it works for Breach and stacks, and its stagger on Rhodagn is lost
  before the cutscene[^z80].
* **Lifeng**: ideally into his own Link: two stacks of Vulnerability and a faster rotation. On
  AoE encounters he's irreplaceable, because he pulls enemies in for Endmin's ultimate.

### Ultimate on a crowd

**On a crowd, after the second hit of Lifeng's ultimate.** Endmin's ultimate hits a half-circle in front of Endmin and scatters enemies a little. Lifeng's ultimate does the opposite: it pulls them to the center[^text], and its second hit applies Knock Down to everyone again. If you press Endmin's ultimate after that, regular enemies are still lying in a pile, and the ultimate doesn't scatter them[^z73]. The shards and the buff don't go away, but the bonus hit and the +20% from `Realspace Stasis` do: about −20% of Endmin's damage per cycle[^calc]. On a crowd I pay that price so the ultimate hits the whole pile.

## Common mistakes

* **The seal expired.** Nothing happens: no shards, no buff, no SP from P1, no energy
  from P3.
* **Ultimate outside the seal.** 800% instead of 1800%: −20% of Endmin's damage per cycle[^calc].
* **On a crowd, Endmin's ultimate before Lifeng's ultimate.** Endmin's ultimate scatters
  the enemies, and the half-circle works best on a pulled-in pile while it's lying down after
  Lifeng's second hit.
* **Crush on two stacks.** The battle skill loses almost 40% of its damage[^calc].
* **Battle Skill DMG in the stats.** Crush doesn't take it.
* **`Glorious Memory` on Endmin.** Endmin doesn't trigger the sword's effect, and Chen triggers it
  herself.

## Build

### Weapon

![Grand Vision](/img/weapons/Grand%20Vision%20icon.png) **`Grand Vision` is the best option, no caveats.** ATK +39%, Arts
Intensity +48, and for applying the seal, **one** following battle skill or
ultimate within 20 s gets Physical DMG Dealt +57.6%.

If you don't have the signature weapon, this is how much of Endmin's damage you lose against it[^calc]:

| weapon | damage loss | in short |
|---|---|---|
| ![Lupine Scarlet](/img/weapons/Lupine%20Scarlet%20icon.png) `Lupine Scarlet` (6★) | **−14%** | in a long fight the sword is stronger |
| ![Eminent Repute](/img/weapons/Eminent%20Repute%20icon.png) `Eminent Repute` (6★) | **−16%** | in a long fight the loss is smaller[^eminent-assumption] |
| ![Rapid Ascent](/img/weapons/Rapid%20Ascent%20icon.png) `Rapid Ascent` (6★) | −24% | on Rhodagn there is one stagger, at the end of the fight[^z80], and without a stagger the sword is noticeably worse |
| ![Farsight](/img/weapons/Farsight%20icon.png) `Farsight` (6★) | −31% | free, from events |
| ![Twelve Questions](/img/weapons/Twelve%20Questions%20icon.png) `Twelve Questions` (5★) | −33% | best spare 5★ |

The full table for twelve swords: ["Weapon: full breakdown"](#weapon-full-breakdown).

### Gear

**`Grizzled Edge` ×3**: gloves and both kits, armor is any with Physical DMG. The gloves and kits have the best third stats for Endmin (Arts Intensity 44.9 and Physical DMG 29.9%), and the armor's third stat is half as strong as a kit's[^calc]. In my armor slot I have `Swordmancer Heavy Armor T1` with Physical DMG 14.9%.

The three-piece bonus: ATK +8%, and when Endmin applies Crush, Physical DMG Dealt +6% for every consumed stack for 20 s. **×1.5** if the target has Physical Susceptibility, a stagger or the seal[^z24]. On four stacks that's +36% instead of +24%. The Crush that raised the buff gets it too[^z30], and so does everything that hits after it.

Gear layouts, the price of each stat and the breakdown: ["`Grizzled Edge` gear: full breakdown"](#grizzled-edge-gear-full-breakdown).

### Stats

Priority: Crit Rate ≈ Physical DMG > All Skill DMG > Ultimate DMG > Arts Intensity ≈ Agility[^calc]. For how much +10 to each stat gives, see the gear breakdown.

* **Battle Skill DMG is almost useless.** It looks like exactly the stat for
  Endmin's battle skill, but Crush doesn't take it.
* **Item attributes: Agility and Strength** (T1 variants). The same
  item in the Strength/Will variant loses about 4% on a kit and 8% on
  gloves[^calc]: Will gives Endmin nothing.

## Upgrade order

**Levels → combo to 10 → ultimate → basic attack → combo to 12 → battle skill.**

1. **Operator and weapon levels, 80 → 90.** Together the two give +14.1%[^calc], more than any skill from 9 to 12.
2. **Combo to 10** (the first Mastery point). On levels 1–9 the seal holds for 4 seconds, on 10–11 for 4.5, and only on 12 for 5. If your seal regularly expires on its own, this is the first thing to do.
3. **Ultimate.** From 9 to 12 it's +7.4% of Endmin's damage[^calc].
4. **Basic attack:** +5.7%[^calc]. If you control someone else, the basic attack goes to the very end.
5. **Combo to 12:** +2.1%[^calc]. The seal holds for 5 seconds, and the cooldown is 15 seconds instead of 16.
6. **Battle skill goes last:** +0.7%[^calc]. Almost all of the "battle skill" damage is actually Crush damage, and Crush doesn't depend on the skill level.

E2 is worth more than any skill from 9 to 12 (+9.5% of Endmin's damage)[^calc]. E3 and E4 on their own are weaker than the ultimate and the basic attack, but without them you can't raise the level, and levels are the most expensive thing.

How levels 10–12 work, what the Mark of Perseverance goes on, and where the numbers come from: ["Skills and elites: why this upgrade order"](#skills-and-elites-why-this-upgrade-order).

## Teams

### Main team: Endmin / Chen / Pogranichnik / Lifeng

![Endmin](/img/operators/Endministrator%20icon.png) ![Chen](/img/operators/Chen%20Qianyu%20icon.png) ![Pogranichnik](/img/operators/Pogranichnik%20icon.png) ![Lifeng](/img/operators/Lifeng%20icon.png)

All three are from the standard banner or are starting characters: Chen is given to you right away, Lifeng and
Pogranichnik are six-star operators from the standard banner.

* ![Chen](/img/operators/Chen%20Qianyu%20icon.png) **Chen.** Her battle skill applies Vulnerability and Lift: it breaks the seal and builds stacks. Her combo unlocks Endmin's combo. You can't do without her.
* ![Lifeng](/img/operators/Lifeng%20icon.png) **Lifeng.** His battle skill gives Physical Susceptibility (×1.5 for `Grizzled Edge`) and Knock Down. His ultimate is two Knock Downs, and it pulls enemies in.
* ![Pogranichnik](/img/operators/Pogranichnik%20icon.png) **Pogranichnik.** His battle skill applies Breach: Physical DMG Taken for the whole team. His ultimate gives the squad SP and Fervent Morale. His gear is built for Breach: the third stat he needs is Arts Intensity, not his own damage.

By the calculator, the squad's damage splits like this: **Endmin 66%**, Chen 13%, Lifeng 12%, Pogranichnik 9% (with Endmin's ultimate into the seal)[^calc]. Combo triggers and Pogranichnik's gear: ["Main team: details"](#main-team-details).

### Flex slot: who replaces Lifeng

The same squad, Endmin, Chen, Pogranichnik, plus one of the candidates. The fight numbers are my Rhodagn series from 2026-11-26, 4–5 runs per team, played aggressively. "Vs Lifeng" is counted by damage rate[^flex-method].

| instead of Lifeng | fight, average (spread), runs | vs Lifeng: fight / calculator | verdict | build |
|---|---|---|---|---|
| ![Lifeng](/img/operators/Lifeng%20icon.png) **Lifeng** | **1:00** (0:56–1:06), 5 | — / 42.8k DPS | Physical Susceptibility (×1.5 for `Grizzled Edge`), two Knock Downs from the ultimate: stacks for the Crush, pulls the crowd in | as it is now |
| ![Ember](/img/operators/Ember%20icon.png) **Ember** | **1:02** (0:59–1:03), 5 | **+0.5% / −5%**[^calc] | a full replacement: Knock Down from the battle skill and the combo breaks the seal and gives stacks; shield from the ultimate | **Eternal Xiranite ×3** |
| ![Alesh](/img/operators/Alesh%20icon.png) **Alesh** | 1:08 (1:03–1:15), 4 | −11% / −30%[^calc-gap-flex] | a combo on every seal consumption: an extra combo and SP. Doesn't break the seal and gives no stacks | Frontiers ×3, `Never Rest` |
| ![Ardelia](/img/operators/Ardelia%20icon.png) **Ardelia** | 1:13 (1:03–1:19), 4 | −17% / −36%[^calc-gap-flex] | Physical Susceptibility +20% for 30 s through Corrosion. Doesn't break the seal and gives no stacks, and the pause after her combo is awkward | Eternal Xiranite ×4 |

The choice between Ember and Lifeng depends on the fight, not on the numbers: where it hurts, Ember's shield and healing are more useful. Where there's a crowd, you need Lifeng's AoE and pull. Ardelia and Alesh **don't break the seal and don't give stacks**. Without a second source of Physical Status, Chen alone builds all the stacks for the Crush. By the end of the cycle there are two of them, not four, and the Crush comes out half as strong.

The free pair Estella and Alesh plays weaker than the main team: 1:11 in the fight (1:08–1:15, four aggressive runs) against 1:00, −15% by damage rate.

### If you have Argent Flow

Teams with Argent Flow (released 2026-11-05) are noticeably stronger than the main one.

| team | fight, average | damage rate vs the main team |
|---|---|---|
| ![Argent Flow](/img/operators/Argent%20Flow%20icon.png) ![Chen](/img/operators/Chen%20Qianyu%20icon.png) ![Rossi](/img/operators/Rossi%20icon.png) ![Endmin](/img/operators/Endministrator%20icon.png) **Argent Flow / Chen / Rossi / Endmin** | **0:46** (0:41–0:51, seven runs) | **+40%** |
| ![Argent Flow](/img/operators/Argent%20Flow%20icon.png) ![Chen](/img/operators/Chen%20Qianyu%20icon.png) ![Pogranichnik](/img/operators/Pogranichnik%20icon.png) ![Endmin](/img/operators/Endministrator%20icon.png) Argent Flow / Chen / Pogranichnik / Endmin | 0:55 (0:45–1:08, seven runs, Crush on four) | +11% |
| ![Argent Flow](/img/operators/Argent%20Flow%20icon.png) ![Lifeng](/img/operators/Lifeng%20icon.png) ![Rossi](/img/operators/Rossi%20icon.png) ![Endmin](/img/operators/Endministrator%20icon.png) Argent Flow / Lifeng / Rossi / Endmin | 0:59 (0:53–1:07, six runs) | +4% |
| ![Perlica](/img/operators/Perlica%20icon.png) ![Chen](/img/operators/Chen%20Qianyu%20icon.png) ![Argent Flow](/img/operators/Argent%20Flow%20icon.png) ![Endmin](/img/operators/Endministrator%20icon.png) Perlica / Chen / Argent Flow / Endmin | 1:08 | −8% |

* The fastest team of all I've tried: it takes down the first 30% of Rhodagn's HP in 14–26 s (before the cutscene, from the recordings). It runs on Chen: her battle skill and combo give stacks on their own, without Electric.
* The ultimates of Rossi and Chen hit very hard here: Electrification raises damage of all types. With their ultimates, Rossi and Chen each do 11–14% of the squad's damage, without them 3 and 6%[^calc].
* I tried to press Rossi's combo after Bolt Rush so that Electrification was up.
* Pogranichnik here is an SP battery, not Breach: Breach eats stacks too.
* Antal doesn't fit here.

Mechanics, rotation and the reasons: ["Argent Flow: full breakdown"](#argent-flow-full-breakdown).

### Starter team: Endmin / Chen / Perlica / Ardelia

![Endmin](/img/operators/Endministrator%20icon.png) ![Chen](/img/operators/Chen%20Qianyu%20icon.png) ![Perlica](/img/operators/Perlica%20icon.png) ![Ardelia](/img/operators/Ardelia%20icon.png)

These are the ones the game gives you right away. Played on 2026-10-17. Rhodagn on 2026-11-26:
1:21 on average (1:15–1:25, four runs) against 1:00 for the main
team, −26% by damage rate.

* Only Chen applies Physical Statuses. She also breaks the seal and builds
  the stacks.
* Perlica and Ardelia don't break the seal, but their combos unlock off the controlled
  operator's Final Strike and **start Endmin's combo**: Perlica's from
  any Final Strike, Ardelia's only on a target with no Vulnerability and no
  Arts Infliction[^text].
* Ardelia's battle skill eats her Corrosion and applies **Physical Susceptibility**.
  Chen breaks the seal **after** that, so the shards and the buff already come
  under the debuff.
* **Don't press Perlica's battle skill:** her Electric on Ardelia's Nature stacks triggers
  a reaction and eats them. From Perlica you only need the combo and the ultimate.

Rotation: ["Starter team: rotation"](#starter-team-rotation).

### Synergies

* ![Rossi](/img/operators/Rossi%20icon.png) **Rossi**: her battle skill applies Lift, which means a stack for the Crush. Her combo does it only on
  the second part, and only if the target has Arts Infliction[^z83][^z85]. The battle skill on an already vulnerable target gives Physical DMG Taken +12% for 25 s.
  Press it **before** the Crush: the Crush eats all the stacks. Downside: Rossi's Lift breaks the
  seal and usually gets there before Endmin's ultimate[^z87].
* ![Camille](/img/operators/Camille%20icon.png) **Camille** together with Rossi gives Link. Give it to Endmin's ultimate: Crush doesn't take Link.
* ![Mimino](/img/operators/Mimino%20icon.png) **Mimino**: not out yet at the time of writing, but from everything known so far she will be
  a great addition to any physical team.

### Who to skip

* ![Da Pan](/img/operators/Da%20Pan%20icon.png) ![Mi Fu](/img/operators/Mi%20Fu%20icon.png) **Da Pan and Mi Fu: I don't recommend them.** They share one resource with Endmin, the stacks
  of Vulnerability, and the team plays clunky. If you want it for fun, the game
  allows it.

This isn't a complete list. If a team isn't here, that doesn't mean it's
bad.

---

## In detail

From here on it's the mechanics and the calculations, for those who want to know why.

## Abilities

The order here isn't the one from the game menu. It's the order in which the skills set each other up: the combo
applies the seal, the battle skill and the ultimate spend it.

The number of stacks eaten at once is called **Status Level**: it decides
how strong a Crush or a Breach comes out.

### Basic attack: `Destructive Sequence`

A chain of up to five hits, and the fifth is the **Final Strike**. Next to a
staggered enemy the basic attack becomes a **Finisher**, which is a
different hit. Neither the regular hits nor the Final Strike **break** the seal[^z10], so you can safely hit a sealed target.

Don't underestimate it. In my rotation Endmin is the controlled operator the whole time and
spins chains between skills, so basic attacks give **about a quarter of
Endmin's damage**[^calc]. The Final Strike also unlocks Lifeng's combo.

![Five hits on a sealed target: the seal holds](endministrator/seal-holds.webm)

### Combo skill: `Sealing Sequence`, the seal

**The trigger is someone else's combo**: *"when another operator in the team deals DMG with combo skills"*[^text]. Without allies there is no seal: you need a
team that presses combos.

The combo puts a seal of Originium Crystals on the target. Small enemies stand still under it,
bosses keep moving, but the seal works on them exactly the same.

![The seal on an ordinary enemy: the small ones under it stand still](endministrator/seal-on-mob.webm)

**The seal is broken** by any Physical Status or Vulnerability, from anyone,
and also by Endmin's own battle skill and ultimate.

**Letting the seal expire is the most expensive mistake.** If nobody
breaks it within 5 seconds, you get nothing: no shards, no buffs, no resources. Expiry doesn't count as consumption[^z9].

What consuming the seal gives:

| source | what it gives |
|---|---|
| combo | shards for **400% ATK** |
| talent `Essence Disintegration` | ATK +30% for 15 s. In practice that's ×1.20 to damage, because the percentages add up with what's already stacked[^z8] |
| P1 | 50 SP back, if Endmin's own battle skill broke the seal |
| P2 | half of the ATK buff, to the whole team |
| P3 | 15 ultimate energy, only if Endmin's ultimate broke the seal (checked by players) |

While the seal is up, the talent `Realspace Stasis` gives the target Physical DMG Taken
**+20%** (exactly ×1.20)[^z10].

**The shards are Endmin's damage, not the breaker's.** They are calculated from the
ATK and the multiplier of Endmin's own combo[^z2]: even a naked ally can break the seal, and the number
won't change. The shards don't see Arts Intensity[^z1], because they are dealt by a skill, not by the status system.

The takeaway: Endmin isn't a setup unit for a carry. The seal is Endmin's own damage.
You need a frequent, cheap source of Physical Status nearby, and the best is
Lift or Knock Down: with one hit they break the seal, add a stack for the
Crush and turn on the ATK buff.

![An ally breaks the seal: its icon goes out](endministrator/ally-breaks-seal.webm)

![The seal ran out: nobody broke it in five seconds, no shards](endministrator/seal-expired.webm)

### Battle skill: `Constructive Sequence`, Crush

The battle skill hits for 350% ATK and applies **Crush**, which eats all the stacks of
Vulnerability. On a target with no stacks you get one stack instead of the Crush[^z81]. The battle skill breaks the seal itself.

| Status Level | I | II | III | IV |
|---|---|---|---|---|
| Crush | 300% | 450% | 600% | **750%** |

Between the second and the fourth level the difference is ×1.66. That's why **the Crush goes
last**, on four stacks. The whole battle skill, its own hit and the Crush, loses 19% on three
stacks, 38% on two and 55% on one[^calc]: the `Grizzled Edge` buff
grows with the number of stacks too.

Two things that affect the build:

* **Crush is status damage, not skill damage.** It doesn't take "Battle Skill DMG"
  bonuses[^z27]. Only the skill's own 350% hit grows with the level of the battle skill,
  and that's exactly why the battle skill is last in the upgrade queue.
* **Crush feeds crit triggers**: for `Lupine Scarlet` and `MI Security` it
  counts as a crit hit[^z57]. Crush sees Arts Intensity too.

### Ultimate: `Bombardment Sequence`, into the seal

An area hit for 800% ATK. On a sealed target the description is misleading: *"shatters the Originium Crystals and deals 1 more hit"* sounds as if the bonus hit **replaces** the shards. In fact it's added to them[^z11]:

| instance | before P4 | P4 |
|---|---|---|
| seal shards | 400% | 400% |
| bonus hit | 600% | 720% |
| main hit | 800% | 960% |
| **total** | **1800%** | **2080%** |

On a bare target it's 800% (960% at P4). The ultimate doesn't touch the stacks of Vulnerability.

In the calculator, one ultimate into the seal on my builds gives **≈ 465k**:
231k main hit, 173k bonus hit, 62k shards. With the shards that's **about 40% of
Endmin's damage per cycle** (the ultimate's own hits are 34%)[^calc]. But that's
the dummy: the ultimate hits into a stagger and under Pogranichnik's Breach. On Rhodagn
there's one stagger, at the end of the fight[^z80], and my live ultimates into the seal in
the main team are 197–284k, median 265k[^z87].

The same ultimate a bit later, when Lifeng has already broken the seal, hits for **167k**
instead of 404k: no bonus hit, and no +20% from `Realspace Stasis`. The shards
don't go away, Lifeng's break still triggers them. Over a cycle such a mistake costs **20% of
Endmin's damage**[^calc].

The takeaway: if the ultimate is going out this cycle anyway, its place is the
five-second window right after the combo.

**On a crowd, after the second hit of Lifeng's ultimate.** Endmin's ultimate hits a half-circle
in front of Endmin[^text] and scatters enemies a little. Lifeng's ultimate does the opposite: it
pulls them to the center[^text], and its second hit applies Knock
Down to everyone again. That's why on AoE encounters Endmin's ultimate is pressed after Lifeng's
second hit: regular enemies are still lying in a pile, and the ultimate doesn't scatter them[^z73]. The shards and the buff don't go away: the Knock Down from Lifeng's ultimate
breaks the seal by itself. What goes away is the bonus hit and the +20% from `Realspace Stasis`,
and that's the same mistake as in the paragraph above: 167k instead of 404k, about −20% of
Endmin's damage per cycle[^calc]. On a crowd I pay that price so the ultimate
hits the whole pile.

![The ultimate into the seal: the main hit, the bonus hit and the shards](endministrator/ult-into-seal.webm)

![The ultimate on a target without a seal: one number instead of three](endministrator/ult-on-bare-target.webm)

![Lifeng's ultimate pulls the crowd in, Endministrator's hits the pile on the ground](endministrator/crowd-ult-after-lifeng.webm)

## Potentials

The story unlocks all of Endmin's potentials: P4 came with a new chapter.
There's nothing to pull, so the question of "where to stop" doesn't come up here.

| | by the text | what it is in a fight | calculator |
|---|---|---|---|
| P1 | 50 SP when Endmin's battle skill breaks the seal | the battle skill at half price | **0** in this rotation: Chen and the ultimate break the seal, and Endmin's battle skill already hits a bare target |
| P2 | half of the talent's ATK buff, to the whole team | ATK +15% for the squad for 15 s for every seal | **+3.1%** of the squad's damage |
| P3 | 15 ultimate energy for consuming the seal | the ultimate comes more often | a hand estimate below: the ultimate every ~41 s instead of ~51 s, +23% |
| P4 | Arts Intensity +16, ultimate ×1.2 | the ultimate is 20% stronger, AI goes into the Crush | **+8.3%** of Endmin's damage, +5.3% of the squad's |
| P5 | Not in the game yet | — | — |

P1–P3 only work through consuming the seal. That's one more reason to never
let it expire.

**P3 by hand.** The calculator doesn't count energy from effects, so this is an estimate. The ultimate costs 80 energy. Over a cycle (41.7 s) Endmin gains 65.5[^calc]: 39 points from the team's battle skills (6.5 for every 100 SP), 20 from Endmin's own two combos, 6.5 from Endmin's own battle skill. Without P3 the ultimate comes up once per 80 / 65.5 =
1.2 cycles, about **51 s**.

P3 is written as an upgrade of the ultimate: "Ultimate improved: after consuming
Originium Crystals…", and the 15 energy comes **only when Endmin's ultimate breaks the seal**. A seal broken by an ally gives no energy:
players checked that[^z74], the client data says the same, and
Ultimate Gain Efficiency doesn't apply to those 15.

So after every ultimate into the seal the gauge starts at 15, and you need to gain 65,
which is exactly one cycle: the ultimate comes once per **~41 s** instead of ~51, 23% more often. A weak
potential, but it speeds the rotation up a little.

The P4 multiplier ×1.2 applies to both hits of the ultimate, but not to the shards[^z27-2]. At the same time the shards from the ultimate do get the Ultimate DMG from gear: they take the damage type
from whoever broke the seal.

## Breakdowns

### Weapon: full breakdown

**`Grand Vision` is the best option, no caveats.** ATK +39%, Arts
Intensity +48, and for applying the seal, **one** following battle skill or
ultimate within 20 s gets Physical DMG Dealt +57.6%. The buff is taken by whichever cast
fires first. If it's the battle skill, the Crush of that battle skill gets the buff too[^z61].

That raises a question of order: into the seal first the ultimate or the Crush? Here's the count on
measured numbers before P4[^calc-hand][^z13]:

| order | 2 stacks | 4 stacks |
|---|---|---|
| **ultimate into the seal → Crush** | **236,397** | **282,128** |
| Crush into the seal → ultimate | 210,804 | 276,899 |

The ultimate first always wins, but the gap melts: +12% on two stacks and
+2% on four. On small enemies the order matters, on a boss with a full pool of stacks it
hardly matters.

With P4 the gap is a bit bigger[^calc]: the ultimate's hits get the ×1.2 multiplier,
and the order where the ultimate hits the seal wins about 3 more points.
The calculator's own percentages are a bit higher than this count: before P4 it gives +16 and +5%
against +12 and +2%, with P4 +19 and +8%.

Why the signature weapon is so far ahead of the rest[^calc]: take away its ATK
+39% and Endmin's damage drops by 23%, without the +57.6% on a cast it drops by 13%, without Arts
Intensity +48 by 6%. The shards don't see Arts Intensity, the Crush does, but
in the rotation as played the Crush is a quarter of the damage. Among the alternatives only `Farsight` and
`White Night Nova` have Arts Intensity.

#### If you don't have the signature weapon

The minus is how much of Endmin's damage is lost compared to `Grand Vision`[^calc]:
my rotation with the ultimate into the seal (above, in "How to play"), boss dummy. All
swords have the same essence: stats maxed, the effect at the fourth tier,
like my signature weapon, no extra upgrades.

The stats of five swords (`Lupine Scarlet`, `Never Rest`, `Glorious Memory`,
`Thermite Cutter`, `Sundering Steel`) were checked against the in-game stats screen:
the calculator matched down to the unit[^z6]. The effect numbers of `Farsight`,
`White Night Nova`, `Twelve Questions`, `Prominent Edge` and `Aspirant`
were checked against the sword cards. The screen doesn't show when an effect triggers: the calculator
takes that from the text. `Eminent Repute` and `Rapid
Ascent` weren't checked in the game at all: I don't have them.

| weapon | ★ | calculator | why |
|---|---|---|---|
| **`Grand Vision`** | 6 | — | |
| `Lupine Scarlet` | 6 | **−14%** | ATK +25.6%, crit +19.5%. The Wolven Blood stacks are built by both basic attacks and the Crush. About 10 stacks out of 16 are gained per cycle, so the +38.4% on 16 stacks doesn't trigger here. In a long fight the sword is stronger |
| `Eminent Repute` | 6 | **−16%** | ATK +16% always and up to +24% more for 20 s after a Crush on four stacks, half of it for the team. The calculator gives the buff to the Crush that triggered it too[^eminent-assumption]. The Crush is the last one in the cycle, and after that the buff barely works: in a long fight the loss is smaller. A hand calculation over two turns of the cycle, where the buff after the Crush works in the second one, gave −10%[^calc-hand] |
| `Rapid Ascent` | 6 | −24% | +24% physical damage for the battle skill and the ultimate, and another +56% against a staggered enemy. In this rotation the ultimate and the battle skill hit into the dummy's stagger. On Rhodagn there's one stagger, at the end of the fight[^z80], and without a stagger the sword is noticeably worse: a hand calculation without the stagger gave −33%[^calc-hand], and in a fight the sword is most likely closer to that. Crush doesn't take the bonuses |
| `Never Rest` | 6 | −24% | main stat Will, the effect doesn't trigger (Endmin has SP Return, not Recovery). Usually Pogranichnik's |
| `Glorious Memory` | 6 | −27% | the effect requires the Vulnerability to be applied by Endmin's own skill, and Endmin almost only eats it (applies one stack only with a Crush on a clean target[^z81]). Give it to Chen |
| `Thermite Cutter` | 6 | −27% | same as `Never Rest`. Pogranichnik's sword |
| `Farsight` | 6 | −31% | free, from events. Arts Intensity goes into the Crush. For the first 20 s of the fight: DMG +8% and Arts Intensity +16 for the whole team |
| `White Night Nova` | 6 | −31% | Arts Intensity into the Crush, nothing else |
| `Sundering Steel` | 5 | −32% | the best 5★, but it's Chen's sword |
| `Twelve Questions` | 5 | −33% | best spare 5★. Strength +8% |
| `Aspirant` | 5 | −35% | the buff for Lift doesn't work: Endmin doesn't apply it |
| `Prominent Edge` | 4 | −45% | ATK +19.2% for 20 s after the battle skill |

It's worth reading this the other way around too: −14% means the signature weapon is 16% stronger,
−24% means 31%, −32% already 47%.

### `Grizzled Edge` gear: full breakdown

The three-piece bonus: ATK +8%, and when Endmin applies Crush,
Physical DMG Dealt +6% for every consumed stack for 20 s. **×1.5** if the
target has Physical Susceptibility, a stagger or the seal[^z24]. On
four stacks that's +36% instead of +24%.

**The Crush that raised the buff gets it too**[^z30], and so does everything
that hits after it.

`Grand Vision` and `Grizzled Edge` work in opposite directions in time. The first one boosts one
cast right after the seal, the second one boosts the Crush itself and everything that hits after it. And both land in the **same group** as the gear's third stat, which
means they add up, not multiply. You can see it right on the stats screen:

```
Physical DMG Bonus  156.4%  =  74.8 (gear)  +  57.6 (Grand Vision)  +  24.0 (Grizzled Edge)
```

Hence the rule: a percentage buff is worth less the more of them you've
already stacked. The talent promises ATK +30%, and damage goes up by 20%.

**Where to put it**[^calc]: `Grizzled Edge` goes into the **gloves and both kits**,
which have the best third stats for Endmin (Arts Intensity 44.9 and Physical DMG
29.9%). We leave the armor free: the armor's third stat is half as strong as a kit's. I have
`Swordmancer Heavy Armor T1` there, with Physical DMG 14.9%.

| layout | Endmin's damage |
|---|---|
| **gloves and two kits are GE, armor is Physical DMG** | — |
| GE ×4 (`Grizzled Edge Armor T1`, Arts Intensity 26.9) | −3.2% |
| GE in the armor instead of a kit | −3.2% |
| GE in the armor instead of the gloves | −5.8% |
| no set: kits with the same Physical DMG instead of the two GE kits | −11.8% |

The fourth piece of the set adds nothing, and the GE armor carries Arts
Intensity instead of Physical DMG, hence the −3%.

**What a unit of a stat is worth**[^calc], the gain in Endmin's damage per
cycle from +10 to one stat:

| stat | +10 gives |
|---|---|
| Crit Rate +10% | **+4.9%** |
| Physical DMG +10% | **+4.2%** |
| All Skill DMG +10% | +1.9% |
| Ultimate DMG +10% | +1.3% |
| Basic Attack DMG +10% | +1.2% |
| Arts Intensity +10 | +1.2% |
| Agility +10 | +1.0% |
| Battle Skill DMG +10% | +0.2% |

* Crit is expensive per unit, but there isn't much of it on items: a kit gives 13.5% crit
  against 29.9% Physical DMG.
* **Battle Skill DMG is almost useless.** It looks like exactly the stat for
  Endmin's battle skill, but Crush doesn't take it.
* **Item attributes: Agility and Strength** (T1 variants). The same
  item in the Strength/Will variant loses about 4% on a kit and 8% on
  gloves[^calc]: Will gives Endmin nothing.

### Skills and elites: why this upgrade order

**Levels → combo to 10 → ultimate → basic attack → combo to 12 → battle skill.**

#### Levels first

| what | calculator[^calc] |
|---|---|
| operator 80 → 90 | **+6.7%** |
| weapon 80 → 90 | **+6.6%** |
| both | **+14.1%** |

Both upgrades together (+14.1%) give more than any skill from 9 to 12:
the most expensive of them, the ultimate, is +7.4%. The operator's level also raises a
hidden Crush multiplier that the game says nothing about.

#### Skills

How much of Endmin's damage you get from raising a skill from 9 to 12 (the others at 12):

| skill | calculator[^calc] |
|---|---|
| **ultimate** | **+7.4%** |
| **basic attack** | **+5.7%** |
| combo | +2.1% |
| battle skill | +0.7% |

**The basic attack is in second place.** In a real rotation Endmin is the controlled operator
and spins chains between skills, so basic attacks give about
a quarter of Endmin's damage. If you control someone else, the basic attack
goes to the very end.

In the rotation as played there is one Crush per cycle (25% of Endmin's damage), the ultimate into the seal with the shards is about 40% (the ultimate's hits 34%), and basic attacks are 27%[^calc].

Battle skill last: almost all of the "battle skill" damage is actually Crush damage, and
Crush doesn't depend on the skill level.

Skill levels here are counted from 1 to 12. In the game that's rank 1–9 on the bar
and three dots to the right of it, the Mastery tiers (M1–M3): level 10 is rank 9
and the first dot, level 12 is rank 9 and all three. Mastery takes a rare
material, the **Mark of Perseverance**: 1, 2 and 3 pieces per
tier, 6 per skill in total. It comes from the Protocol Pass, the Bond Quota exchange and
events, so there are few marks, and it's worth spending them in the order of the upgrades:
M1 on the combo, the ultimate to M3, the basic attack, the rest on the combo, the battle skill
last.

**The combo is for the seal, not for the percentages.** On levels 1–9 the seal
holds for 4 seconds, on 10–11 for 4.5, and only on 12 for those 5. The cooldown
on 12 is 15 seconds instead of 16. If your seal regularly expires on its own,
combo to 10 (the first Mastery dot) is the first thing to do. You can't see this in the calculator:
in my rotation the seal never expires.

#### Elites and P4

What the talents of each elite give, without levels[^calc]:

| elite | what it unlocks | Endmin's damage |
|---|---|---|
| E2 | `Essence Disintegration` ATK +30% instead of +15%, `Realspace Stasis` +10%, Agility +15 | **+9.5%** |
| E3 | `Realspace Stasis` +20% instead of +10%, Agility +15 | +4.6% |
| E4 | Agility +20 | +2.1% |

E2 is worth more than any skill from 9 to 12. E3 and E4 on their own are weaker than the
ultimate and the basic attack, but without them you can't raise the level, and levels are
the most expensive thing.

**P4** is +8% of Endmin's damage[^calc][^calc-hand].

### Main team: details

What each of them does for Endmin:

| who | what they give |
|---|---|
| **Chen** | her battle skill applies Vulnerability and Lift: it breaks the seal and builds stacks. Her combo unlocks Endmin's combo. You can't do without her |
| **Lifeng** | his battle skill: Physical Susceptibility (×1.5 for `Grizzled Edge`) and Knock Down. His combo unlocks off the controlled operator's Final Strike on a target with Physical Susceptibility or Breach[^text] and gives Link for 20 s[^z41]. His ultimate is two Knock Downs, one stack per hit[^z73], and it pulls enemies in |
| **Pogranichnik** | his battle skill applies Breach: Physical DMG Taken for the whole team. His combo triggers when Crush or Breach have eaten stacks. His ultimate gives the squad SP and Fervent Morale |

By the calculator, the squad's damage splits like this: **Endmin 66%**, Chen 13%,
Lifeng 12%, Pogranichnik 9% (with Endmin's ultimate into the seal). Without Endmin's
ultimate: 54.5 / 16.3 / 18.5 / 10.7.

**Pogranichnik's gear is built for Breach.** Pogranichnik is on the team for Breach:
Physical DMG Taken for everyone, and the strength of the debuff grows with his Arts Intensity:
`(3·AI + 300) / (AI + 300)`[^z23][^z39]. So the third stat
he needs is Arts Intensity, not his own damage. Frontiers ×3
(gloves and two kits) plus any armor, with the kit `Frontiers Compressed Slab`
(Will, Agility, Arts Intensity 53.8) instead of `Frontiers O2 Tube` (Physical
DMG)[^calc]:

| swap | Pogranichnik's damage | squad's damage |
|---|---|---|
| one Compressed Slab | −4.6% | **+2.8%** |
| two Compressed Slab | −13% | **+4.4%** |

The new `Frontiers LITE Gloves` and `LITE Armor` carry Ultimate Gain
Efficiency: Pogranichnik's ultimate comes more often, and the squad's damage is 1–3% lower.

My build right now: `Frontiers LITE Gloves`, two `Frontiers Compressed Slab`
and `Deep Rampart Armor`. Compared with the previous one (`Fiber Gloves` and two `O2 Tube`)
the squad's damage is **+3%**, Endmin's damage **+7%**, and Pogranichnik himself hits 23%
weaker, which is as intended[^calc]. Pogranichnik's ultimate with LITE
Gloves comes once per ~45 s instead of ~57: Ultimate Gain Efficiency also multiplies the
energy from battle skills[^z75]. His ultimate isn't in this rotation, so the percentages
above don't account for it.

#### Ultimate in the first or the second seal

**Endmin's ultimate into the seal is an insert that isn't in the rotation as I played it.** In the
calculator it gives **+13% DPS** (37.9k → 42.8k on the boss dummy) and
+17% damage per cycle[^calc].

If a fight starts with the ultimate charged, spend it right away in the first seal,
at the very start: that way it comes back sooner. In the calculator the ultimate sits in the
second seal: on the dummy, Pogranichnik's Breach and the stagger are already up by then,
it hits for 465k against 238k in the first, and the cycle comes out 42.8k against 41.0k[^calc]. On Rhodagn the stagger comes only at the end of the fight[^z80], and on a
dummy without a stagger the second seal wins by only 2.6% (36.3k against 35.4k), by
Breach alone. So in a fight it goes into the first seal: there's no need to chase the second
window, an ultimate into the seal is strong even without a stagger.

#### How to read the rotation

Without importing your own builds the calculator will plug in the starting ones (skills 9,
4★ weapon, AIC Fieldwork set), and the numbers will be lower than mine. How to import
an Enka showcase is in the [guide](https://andresbench.moe/guide/).

What isn't obvious here:

* **The cycle is started by Endmin's Final Strike**: it unlocks Lifeng's combo, and an ally's
  combo unlocks Endmin's combo.
* **The seal is broken by Lift and Knock Down**, not by the Crush: one hit gives shards, the
  ATK buff and a stack for the future Crush.
* **One Crush per cycle, at the very end**, when the stacks have been built up again after
  Pogranichnik's Breach.
* **Pogranichnik doesn't get in the Crush's way, even though he eats stacks too.** His Breach goes
  in the middle of the cycle, and the stacks have time to build up again before the Crush.

### Flex slot: full breakdown

Who to put in Lifeng's place if you don't have him. The same squad, Endmin, Chen,
Pogranichnik, plus one of the candidates. The fight numbers are my Rhodagn series from
2026-11-26, 4–5 runs per team, played aggressively: the average and the
spread from the best run to the worst[^flex-method]. The calculator is
one cycle modeled on the base rotation on the boss dummy[^calc];
the rotations with a replacement are my drafts.

| instead of Lifeng | fight, average (spread) | no downtime, s | vs Lifeng: fight / calculator | what it gives Endmin | build |
|---|---|---|---|---|---|
| **Lifeng** | **1:00** (0:56–1:06), 5 runs | 56.6 | — / 42.8k DPS | Physical Susceptibility (×1.5 for `Grizzled Edge`), two Knock Downs from the ultimate: stacks for the Crush, pulls the crowd in | as it is now |
| **Ember** | **1:02** (0:59–1:03), 5 | 56.3 | **+0.5% / −5%** | Knock Down from the battle skill and the combo: breaks the seal and gives stacks. The combo is "when the controlled operator is attacked", so we step into a hit ourselves. Shield from the ultimate | **Eternal Xiranite ×3**: her Protection on the battle skill and the combo gives the squad DMG +16%[^z78]. Swordmancer ×4 gives 39.1k, a healing set (LYNX ×3, as it is now on the showcase) gives 37.7k |
| **Alesh** | 1:08 (1:03–1:15), 4 | 63.3 | −11% / −30% | a combo on every seal consumption: an extra combo and SP. Doesn't break the seal | Frontiers ×3 (combo cooldown −15%), `Never Rest` |
| **Ardelia** | 1:13 (1:03–1:19), 4 | 68.4 | −17% / −36% | Physical Susceptibility +20% for 30 s through Corrosion. Doesn't break the seal. Mr. Dolly's shadows on the field heal very well | Eternal Xiranite ×4: her Susceptibility gives the squad DMG +16% |

"Vs Lifeng" in the fight is by the average damage rate (inverse of the time), so
it can be compared with the calculator's DPS.

**Ember is a full replacement for Lifeng:** level on damage rate (+0.5%),
−5% in the calculator. Her Knock Downs break the seal and give stacks, and in Eternal
Xiranite she also buffs the squad on every one of her skills. By the raw fight time
Lifeng is a second ahead, but that's less than the spread between runs. Whether Lifeng
gets two ultimates per fight or one doesn't seem to affect the time, but that's seen
mostly in the careful series, where the count varied.

The choice between them depends on the fight, not on the numbers: where it hurts, Ember's shield and
healing are more useful. Where there's a crowd, you need Lifeng's AoE and pull.

Ardelia and Alesh **don't break the seal and don't give stacks**. Without a second
source of Physical Status, Chen alone builds all the stacks for the Crush. By the
end of the cycle there are two of them, not four, and the Crush comes out half as strong. Getting a
third stack with one more Chen battle skill doesn't pay off: waiting for SP costs
more. In a live fight both lose to Lifeng by less than the calculator
shows (by 19 points)[^calc-gap-flex]. Alesh played in Frontiers
together with Pogranichnik: two sets don't double the bonus, but they keep it up
continuously, and Hot Work on Pogranichnik would, by the calculator, be 1%
worse.

**With Ardelia there's an awkward pause.** Final Strike, Ardelia's combo, and Endmin's combo is
already lit, but it's too early to press it: first you have to wait for the cloud to explode and
apply Corrosion, that's ~2.8 s after her combo[^z79],
and only then does Ardelia's battle skill work:
it eats the Corrosion and applies Susceptibility. Then Endmin's combo, then
Chen. It's easy to miss the pause (I got it wrong about once per fight), and then the seal and
the shards go out without the debuff. The calculator draft (27.5k) is played in that
order, but there's no pause on the track: the calculator applies Corrosion the moment the combo is
pressed, not when the cloud explodes.

**For comparison, the same series:** Camille / Chen / Rossi / Endmin: 1:08
(1:05–1:11), −12%: Rossi almost always breaks the seal before Endmin's ultimate.
In this series one ultimate out of four went into the seal; in Argent Flow / Chen /
Rossi, seven out of seven; across all the series together, at least 37 out of 45[^z87].
A physical-core team without Endmin, Camille / Chen / Rossi / Mi Fu: 1:06 (1:05–1:07),
−8%: Endmin's main team is faster than the neighboring archetype.

**Stagger on Rhodagn: one per fight, at the end.** The cutscene at ~70% HP
resets the bar[^z80], and before it I never broke it (the maximum was
273 out of 280). So Pogranichnik's ultimate early in the fight works for Breach
and stacks, not for the stagger. The stagger comes at 5–35% HP[^z80],
and the boss almost always dies inside it or earlier.

### Estella and Alesh

A free pair where everything seems to fit together: Estella's battle skill applies Cryo, Alesh's battle skill turns it into Solidification, Estella's combo on a
frozen target gives Lift, Shatter and Physical Susceptibility, and Shatter
unlocks Alesh's combo, which returns SP. It's playable, but weaker than the
main team: 1:11 in the fight (1:08–1:15, four aggressive runs)
against 1:00, −15% by damage rate. The calculator says −27% (31.2k against
42.8k DPS). In a more careful series, with downtime after the cutscene, one
run was the fastest for the pair (fight 1:00), but I couldn't repeat it, and careful series
aren't part of the comparison. The pair builds the stagger bar fast: it broke it at 17–33% HP, Lifeng at 5–21%[^z80].

The trouble is that Endmin needs the seal **broken on time**, and the only
Physical Status in this pair comes from Estella's combo, at the end of a long chain
and once per 17 s. The pair produces stacks and SP steadily, and
Endmin spends them with one Crush per cycle. A simpler consumer seems to suit it better:
Da Pan, who only needs four stacks. The calculator doesn't confirm that for
damage yet (Da Pan on this team is 10% lower, on a hypothetical build).

The rotation I played [calculator link](https://andresbench.moe/#track?rot=rY7BCoMwEETv-xX7AULpNYeCEXvqpcR-QNClBtYUzHrw7xtTA63US-kpk9mZ4YkTJoW17wbn8YB1EGK2UZVMoY9v1ZMHITvklAsyWnmMRTrh1Vk_T0VuFq8iTCxusEJBYdvb8U4dQDu3THhUkCIKb5cmS21gHVBYGXhbTv81FdUnw1drmd16usQTnjfD2uzmdv0Mqc1f0HNxYf6ZzcAT):

```
Alesh: ULT              Cryo on the boss, +25 SP
Alesh: BS               eats Cryo → Solidification, SP
Estella: CS             Lift → Shatter, Physical Susceptibility; first stack
Chen: CS                Lift: a stack (goes before Alesh's combo: higher priority)
Alesh: CS               Shatter ate the reaction: SP
Endmin: CS              seal
Endmin: ULT             into the seal
Endmin: BA > FS
Chen: BS                stack
Endmin: BA > FS ×2      waiting for Estella's combo cooldown
Estella: BS             Cryo, right before Alesh's battle skill, or it wears off
Alesh: BS               Solidification
Estella: CS             Lift → Shatter, Susceptibility: a stack
Chen: CS                stack
Alesh: CS               SP
Endmin: CS              seal
Estella: ULT            Lift on Susceptibility breaks the seal
Chen: BS                stack
Endmin: BA > FS
Endmin: BS              Crush on four stacks
```

Arts Intensity gives Alesh almost nothing: Shatter is calculated from whoever
triggered it, and here that's Estella[^z25], and the forced Solidification deals no initial damage. He gets Frontiers (combo cooldown −15%) and
Ultimate Gain Efficiency; Arts Intensity and Physical DMG go to Estella.

Rotations in the calculator:
* [with Ember](https://andresbench.moe/#track?rot=lZHBTsMwDIbveQo_QC9ce0CiBS7sABpwqXZIU3eJmjpT4gr29nhdpXUd06C31P7_3_7Mjj3m8ERN7whaj9_y6GuM4Cgx6gZCCyvXIm2VPPupmkFpkeDNadoPGbyGbdTkjCXXZZOZSxw1h6gGz67XjCkHY3XcYqOU2RuPcJer894cige4h-e1GlNyKNdw9lVsEUwgjsF7lOF2OAqBdYcJNFjHEAh2Q9yFJIu9UDAdPIYvyuBz8CTttSRLi4Y2YrKilJF4o2YLzXMriSBJqvcz_eZi7klQJdR-4VWcvAQkQx1RdwkOmxy7rzFYuKg55ZltVYihsdd9znXl-hb0Ygn9BHHz74NpWVIO1oyXOVyJbsFbVj9W72PVEYc5tWOgVP8KUH7-tvwUXsYhCcQLWD8)
* [with Alesh](https://andresbench.moe/#track?rot=jVLLboMwELz7K_YDuPTqQ6WAWqlSDqlIe0EcHLOEVcxashep_H0hJS0hQsW3fc3MjldIHGp44aolhtrhl4adw9gAcRQ0Ffga9lQjn9UQtlM1gaxBhncy3HcJHPw5GCbbMF2SCYyiBCM-qM4JtUYwarCNCWeslLK9dQhPWl3RNHzsjzB_RRZ6D29cO7JCnks149OQ5r-Nn51jDObkcNGT5epeyJj6mYloXHmj_sOaENFIhJFfQ-4dVVSTNaOIBPLDupDBJIFTQHOJIA3CHUm2JLGhj2JcBOs5di1W5YPadAfP8Jqv5uemz5QU6aDBNuXGuWydYLHptr5_bV9Wp68viMXPjFsj22wonPor3O38ys37POTz2012cfD1wb9v)
* [with Ardelia](https://andresbench.moe/#track?rot=jZIxb9swEIV3_Yq3FBniIU03DgZiI5kytHCTxfBwok7WwTRZkCc4-vehFDdWbNixNvHuHr97jyrq2ODRV1vxqB2_GTzEip0QxCdlqhBqPEvNfl3k3-1nfYJ5wx5_hHzXTvA7rCN5sY2XzWQvKEkjaYhF61S2pJwMbENxzVVR2M46xk9TfO01mD1giqdFsb_HYL7A6Fs-iSeHhUbZMIIHIQuRh_bCaqAN55PQVpkwxBiS5KZdzyqKso1J0-ogPvsqTrVyHCSGTgMmTQedvGfTJbE9QJss_1MpxYl2uL2_ww_UIeLXHfIFx1vtl1gmJjeB61G6_1beJNiwLcOqGFk6Rlu-ts5zpDI7VkamTRoQe62jmfnirJ_ntHO4ujo7Nc51NLacZQzbXDt3Aev6mD8Cxk60gQ9ISjYbQWsSf9nv0-rL89-hKl7DyMpPllz_Hvjo6Rwe24Bkjl9I5DpyarhaXR3R9JJxJ-f7jeexTTmYkwDeAQ) — Ardelia's combo, her battle skill, then Endmin's combo. There's no pause for the cloud on the track, the calculator applies Corrosion right away

The calculator doesn't model an enemy hitting the controlled operator: it lets you press Ember's combo
("when the controlled operator is attacked") at any moment, as if
you had taken the hit on purpose.

### Argent Flow: full breakdown

Teams with Argent Flow (released 2026-11-05) are noticeably stronger than the main one.

**Argent Flow / Chen / Rossi / Endmin: 0:46** on average (0:41–0:51, seven
runs) against 1:00 for the main team: **+40% by damage rate**. After the engine
fixes of 2026-11-27[^calc-fix] the calculator gives it 48.9k (+14% over the
main team)[^calc][^calc-gap-af][^z84]. The ultimates of Rossi and Chen hit very hard here:
I pressed Chen's ultimate in other teams too, but never with this effect,
because Electrification raises damage of all types. With their ultimates Rossi and Chen each do
11–14% of the squad's damage, without them 3 and 6%.

I tried to press Rossi's combo after Bolt Rush so that
Electrification was up, which means Rossi usually gave me no stacks[^z83], and they came from Chen, Bolt Rush and the regular Lift from Argent Flow's battle skill.
It's the fastest team of all I've tried: it takes down the first 30% of Rhodagn's HP in 14–26 s (before the cutscene, from the recordings). It runs on Chen: her battle skill and combo give stacks on their own,
without Electric.

With Pogranichnik instead of Rossi: **0:55** (0:45–1:08, seven runs, Crush on
four), +11% over the main team, but 20% lower by rate than the variant with Rossi.
Pogranichnik here is an SP battery, and his Breach eats stacks too.
The calculator (Crush on four) gives 39.3k[^calc-gap-af-pog].

With Lifeng instead of Chen: 0:59 (0:53–1:07, six runs), +4% over the main team
by rate. The calculator, before I knew #81[^z81], ranked this variant
first. Now it gives 43.8k, 4% above the fight (42.1k): Argent Flow's ultimate on a clean target applies a
stack, Lifeng's battle skill after it no longer gives Physical Susceptibility, and his
combo doesn't light up in the second cycle: he needs a Final Strike on a target with Physical
Susceptibility or Breach.

The calculator rotations are drafts for two cycles, with the same conditions as the main team (42.8k)[^calc].

* Argent Flow's combo triggers when the enemy becomes vulnerable and **unlocks
  Endmin's combo**.
* After the combo his battle skill turns into **Bolt Rush** for 20 s: Vulnerability
  (breaks the seal), Electrification, which raises damage of **all** types,
  Endmin's physical hit included, and Sunderization marks. The squad gets AI +45[^z59].
* **Endmin's Crush on marks is ×1.2 plus an explosion** from Argent Flow's ATK (Crush 160,586 and explosion 87,292 on two marks)[^z59][^z61].

| team | fight | no downtime, s | calculator, DPS |
|---|---|---|---|
| **Argent Flow / Chen / Rossi / Endmin** | **0:46, +40%** | 40.5 | 48.9k (+14%); with Rossi's and Chen's ultimates 60.4–62.0k |
| Argent Flow / Chen / Pogranichnik / Endmin | 0:55, +11% | 50.8 | 39.3k (−8%), Crush on four |
| Argent Flow / Lifeng / Rossi / Endmin | 0:59, +4% | 54.5 | 43.8k (+2%) |
| Argent Flow / Pogranichnik / Rossi / Endmin | — | — | 42.6k (on par, −0.5%) |
| Perlica / Chen / Argent Flow / Endmin | 1:08, −8% | 61.2 | 41.4k (−3%)[^calc-pre-fix] |

"Fight" is relative to the main team (56.6 s without downtime) by damage rate.
The calculator is relative to the main team (42.8k), after the engine fixes[^calc-fix],
except for the last row.

**Why the Perlica / Chen / Argent Flow team built only three stacks.** In my
fights the main reason is me: I pressed Argent Flow's ultimate while the stacks were
already there, and its last hit is a Crush, which eats everything that has been built up. On a
clean target the same ultimate applies a stack instead[^z81]. There are three free
stacks per cycle: Chen's combo, Bolt Rush and Argent Flow's ultimate on a clean
target. Bolt Rush is one per combo[^z86]: a second Argent Flow battle skill in
the same window is a regular Lift, and like Chen's battle skills it costs 100 SP, and
in this team nobody returns SP. After that the stacks run into SP.

In the team with Rossi, her stacks depend on Electric on the target: Lift on the second
part of the combo and one more stack for exact timing[^z85]. If Bolt Rush
has eaten the Electric, Rossi gives nothing[^z83].

**Argent Flow's ultimate goes right after Endmin's Crush**[^calc], on a
clean target, right after the Crush number appears. This is the calculator's advice, not the fight's: in the
game I played one run like this, and it came out the slowest in the series (0:57).
It's one run, so no conclusion. Its last hit is also a Crush, and it lands ~4.8 s
after the press: it eats everything applied during that time, and it hits 2.4
times weaker than Endmin's Crush. Those seconds are Endmin's basic attacks, and Argent Flow's combo
is on cooldown anyway. The Electric Infliction from the ultimate goes into the next Bolt Rush:
SL 3 instead of SL 2.

**Rossi and the seal.** Rossi's combo lights up off Argent Flow's combo (Vulnerability
and Electric), and its second part is a Lift, which breaks the seal. So
Endmin's combo goes first and the ultimate right after it, and only then E for Rossi.
Combo priority (Endmin above Rossi) only helps if both combos lit up at the same time. That's not the case here: Endmin's lights up
on the first hit of Argent Flow's combo, Rossi's on the last one, and E seems to hand out
whichever lit up first anyway[^z82][^e-rule].
There isn't enough Electric for two: if Rossi went **before** Bolt Rush, Bolt Rush comes out
SL 1 with no stack, and if she went **after**, Rossi gives no stacks.

In the calculator the draft's order (Rossi after Bolt Rush) is stronger: Rossi
before Bolt Rush in both cycles gives 45.9k against 48.9k (−6%). If you swap only the first
cycle, you get 51.3k (+5%), but that's the dummy's stagger: Rossi's extra Lift
breaks the bar earlier, and the last Crush lands in the stagger. On a dummy without
a stagger the same swap loses 6% too, and on Rhodagn the stagger only happens
at the end of the fight[^calc][^z80].

Pogranichnik here is an SP battery, not Breach: Breach eats stacks too.

**Antal doesn't fit here**, even though his kit asks for it (Focus is Electric
Susceptibility, the ultimate is Electric Amp, the combo copies a stack). Bolt Rush and
Rossi share one Electric: if Bolt Rush has eaten it, Rossi no longer applies Vulnerability[^z83]. Endmin's combo lights up on the first hit of Argent Flow's combo, and Antal's on the last one, and E gave Endmin's combo first at any
priority[^z82][^e-reason]. Antal's combo also squeezes in between the two parts of Rossi's combo. The calculator put the team with Antal 6% below the team with Chen[^calc-antal].

The calculator draft for Argent Flow / Chen / Rossi / Endmin is **not my
rotation**: in fights I also pressed the ultimates of Rossi and Chen, and Endmin's seal
and ultimate went before Bolt Rush (judging by the ultimate's damage, #87[^z87]). Rossi comes after Bolt
Rush in both.

```
Chen: BS                 Lift on a clean target: a stack
Argent Flow: CS          Electric Infliction
Chen: CS                 Lift: a stack
Argent Flow: BS          Bolt Rush: SL 2, a stack, Electrification, marks
Endmin: CS               seal
Endmin: ULT              into the seal
Rossi: CS1 > CS2         gives no stacks after Bolt Rush (measurement #83): Crush on three
Endmin: BA > FS
Endmin: BS               Crush ×1.2 + marks explosion
── second cycle ──
Argent Flow: ULT         right after the Crush, on a clean target
Endmin: BA > FS ×2       ~5 s with nothing to do with the stacks
Chen: BS                 Lift: a stack
Endmin: WAIT 0.5s        let Chen's Lift land: Argent Flow's combo lights up off it
                         (the ultimate's stack arrived while the combo button was on cooldown)
Argent Flow: CS > Chen: CS > Endmin: CS
Argent Flow: BS          Bolt Rush SL 3, breaks the seal
Rossi: CS1 > CS2 > Endmin: BA > FS > BS
```

Two caveats on the draft. Here Rossi's combo is pressed ~6 s after it lit up, and after
Bolt Rush has eaten the Electric: whether her button is still lit by then
hasn't been checked. In the second cycle the last hit of Argent Flow's ultimate, a Crush on a clean
target, applies a stack and Electric, so Rossi's and Chen's combos
light up ~7 s before Argent Flow's combo. The line
`Argent Flow: CS > Chen: CS > Endmin: CS` only plays if those six
seconds have already passed. Otherwise E will most likely hand the combo to Rossi before Endmin[^z82][^e-rule].

Checked in the game: a Crush on a clean target gives one stack, and Argent Flow's ultimate
on a clean target gives a stack and Electric, so right after Endmin's Crush it
loses nothing[^z81]. Rossi gives 0 stacks on the first part
of the combo and 1–2 on the second, and the second one only for exact timing[^z85].
Bolt Rush is one per combo, and the next battle skill is already a regular one[^z86].

### Starter team: rotation

```
Endmin: FS               last hit of the chain
Perlica: CS              unlocked by the Final Strike
Ardelia: CS              unlocked by the Final Strike; the cloud will apply Corrosion
— waiting for the cloud to explode —
Ardelia: BS              Corrosion → Physical Susceptibility
Endmin: CS               seal (the combo has been lit since Ardelia's combo)
Chen: BS                 Vulnerability breaks the seal
— waiting for Endmin's combo cooldown and for SP for Chen's second battle skill —
Chen: BS > CS            Vulnerability, Lift: stacks
Endmin: CS               seal
Endmin: BS               Crush
```

## How the numbers were calculated

### Where the numbers come from

Endfield has no practice room: no dummy, no damage log, no list of
active buffs. So every number in this text has a footnote saying where it
comes from:

* **Measurement #N**: taken in the game: one cast, leave, change one thing, go in
  again. The protocols are in the [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md),
  and the item numbers are from there.
* **Calculator**: calculated by the Andre's Bench engine on my builds (below,
  in "Calculation conditions"). The engine is checked against the measurements, but it can't see
  what it doesn't have, and that is said next to the number. I checked it against live
  fights by absolute DPS (Rhodagn's HP divided by the fight time without downtime):
  across nine teams it differs from the fight by −18% to +10%, and for two of them it's within
  5%. It overestimates the main team by 6% (42.8k against 40.5k in the fight),
  underestimates the flex drafts with Alesh and Ardelia by 17–18%, and the Argent Flow
  teams with Chen by 13–14%[^z84]. For Argent Flow / Chen /
  Rossi the reason is known: the draft has no Rossi and Chen ultimates, and with them
  the calculator comes out 7–10% above the fight. For Argent Flow / Chen / Pogranichnik (−13%)
  the reason isn't found. Perlica / Chen / Argent Flow is +10%, but that team
  was calculated before the engine fixes of 2026-11-27.
* **Hand calculation**: arithmetic done by hand. Which one is said in the footnote.[^calc-hand]
* **Skill description**: the skill text in the game.
* **Fight time**: my Rhodagn series of 2026-11-26/27, 3–7 runs per
  team: the average and the spread. I compare teams with each other by **damage
  rate**: the time without downtime after the cutscene (main team / team −
  1), and only on aggressive series: in careful ones the downtime is longer, and SP and
  cooldowns keep running during it, so the time without downtime comes out shorter.

**About fight time.** I'm only human and I make mistakes: I press the wrong button, miss
windows, don't always catch the perfect timing. I didn't set out to squeeze the best time
out of each team. I wanted to see the frame the teams stand in relative to each other
and to check the calculator. With practice you can get noticeably less than any of these
times out of any of the teams, so compare teams with each other, not with your own seconds.

### Calculation conditions

Everything marked with the "Calculator" footnote was calculated by the Andre's Bench engine
on 2026-11-26–27: the Argent Flow teams and the flex slot were recalculated on 2026-11-27 after the
engine fixes[^calc-fix], except Perlica / Chen / Argent Flow, which was
calculated earlier, before the fixes, and which builds were used isn't recorded. The dummy
has the stagger bar of a typical boss, crit is averaged, ultimates are counted as
charged (the line `ultimates: charged` in the rotation).

**Stagger on the dummy comes earlier than on Rhodagn.** The dummy has no cutscene
at ~70% HP that resets the bar[^z80]: in the main rotation the dummy
breaks at the 27th second of a 42-second cycle, and the ultimate and the Crush hit into the stagger.
On Rhodagn there's one stagger, at the end of the fight. The ultimate in the second seal
and `Rapid Ascent` depend on this.

Builds are the Enka showcase as of 2026-11-27; where gear was plugged in by hand, it says so.
Everyone is level 90.

| operator | build |
|---|---|
| Endmin | E4, P4, skills 12/12/12/12; `Grand Vision` Lv. 90, essence 6/6/3; `Grizzled Edge Gauntlets T1` + `Grizzled Edge Push Knife T1` ×2 + `Swordmancer Heavy Armor T1` |
| Chen | P5; `Glorious Memory`; Swordmancer ×3 + `MI Security Gloves` |
| Lifeng | P0; `Valiant`; `Eternal Xiranite` ×3 + `Bonekrusha Poncho T1` |
| Pogranichnik | P2; `Thermite Cutter`; `Frontiers LITE Gloves` + `Frontiers Compressed Slab` ×2 + `Deep Rampart Armor` |
| Ember (flex) | P1; `Thunderberge`; gear by hand: `Eternal Xiranite HVY Gauntlets` + `Eternal Xiranite Heavy Slab` + `Eternal Xiranite Power Core` + `LYNX Heavy Armor` (40.7k). Swordmancer ×4: `Swordmancer TAC Gloves` + `Light Armor` + `Micro Filter` ×2 (39.1k). For healing, as on the showcase: `LYNX Gloves` + `LYNX Heavy Armor` + `LYNX Aegis Injector` + `Eternal Xiranite Power Core` (37.7k) |
| Alesh (flex) | P5; `Never Rest`; gear by hand: `Frontiers Fiber Gloves` + `Frontiers Comm T1` ×2 + `AIC Fieldwork Plate` |
| Ardelia (flex) | P3; `Dreams of the Starry Beach`; gear by hand: `Eternal Xiranite Gloves T1` + `Light Armor T1` + `Power Core T1` ×2 |
| Estella and Alesh | Estella: P5, `OBJ Razorhorn`, `Type 50 Yinglung` ×3 + `Swordmancer TAC Gloves`. Alesh: P5, `Never Rest`, `AIC Fieldwork` ×4 (as on the showcase) |
| Argent Flow | P0; `Lunar Calling`; `Pulser Labs` ×4 |
| Rossi | P0; `Lupine Scarlet`; `MI Security` ×4 (T1) |
| Perlica | P5; `Jiminy 12` Lv. 1; `Pulser Labs` ×3 + `Qingbo Gloves` |
| Antal | E3 (not sure), P5; `Stanza of Memorials`; `Eternal Xiranite` ×4 |

What the calculator doesn't account for in this cycle (the full list is on the track,
under "not accounted for"):

* the `Lupine Scarlet` bonus at 16 stacks of Wolven Blood: about 10 stacks are built per cycle, so it wouldn't have triggered anyway;
* the `Eminent Repute` buff after the Crush: the calculator gives it to the Crush
  itself too (by analogy with `Grizzled Edge`[^z30]; not measured for
  `Eminent Repute`), but the cycle ends with the Crush, and almost the whole buff falls
  beyond the end of the cycle;
* Ardelia's pause for the cloud: the calculator applies Corrosion the moment her combo is
  pressed, not when the cloud explodes.

Gear items are counted at the maximum tier: the showcase doesn't report the tier.

[^calc]: Calculated by the Andre's Bench engine on my builds. How exactly, what it was checked against and what the engine can't see is written in the section ["How the numbers were calculated"](#how-the-numbers-were-calculated).
[^calc-hand]: Hand calculation: my early model (October 2026, the calculator partly rechecked its numbers) or a count on measured numbers, in which case with the number of the log item.
[^text]: Skill description in the game.
[^calc-fix]: Recalculated after the engine fixes of 2026-11-27 (measurement log #81, #83, #85).
[^calc-pre-fix]: Calculated before the engine fixes of 2026-11-27, don't compare with other rows. Which builds were used isn't recorded.
[^breach-ai]: +12–24% is at Arts Intensity 0, with more Arts Intensity it's higher. The formula is in the breakdown ["Main team: details"](#main-team-details), under Pogranichnik.
[^eminent-assumption]: The calculator gives the `Eminent Repute` buff to the Crush that triggered it too, by analogy with `Grizzled Edge` (measurement #30). This is an assumption: it hasn't been measured in the game for `Eminent Repute`.
[^flex-method]: The time runs from the boss landing after the first jump to the kill, without the cutscene in the middle of the fight (the game's timer stops on it too). The rotations are live, not reference ones. "Vs Lifeng" is by damage rate: Lifeng's time without downtime after the cutscene (while the boss returns), divided by the team's time, minus 1. Aggressive series only: for Lifeng it's the same 5 runs (56.6 s without downtime), and his careful series (53.4 s) isn't part of the comparison. "Vs Lifeng" in the fight is by the average damage rate (inverse of the time), so it can be compared with the calculator's DPS.
[^calc-gap-flex]: The live fight for Alesh and Ardelia loses to Lifeng by less than the calculator shows (by 19 points). Probably because with Ardelia the Susceptibility and the Xiranite buff stay up the whole fight, and with Alesh the extra combos and SP build up from cycle to cycle, and a one-cycle draft rotation doesn't show that. Not checked.
[^calc-gap-af]: This is 14% below the fight (56.6k), but the calculator draft for this team has no Rossi and Chen ultimates, and in fights I pressed them in 5 runs out of 7. The same draft with both ultimates right after Bolt Rush, under Electrification, gives 60.4–62.0k, which is 7–10% above the fight, the usual gap between a perfect rotation and a live one.
[^calc-gap-af-pog]: This is also 13% below the fight. The reason isn't found.
[^calc-antal]: This number is from before the engine fixes of 2026-11-27 and with a draft fix to Antal's combo: the calculator still parses his combo wrongly (copies the wrong stack). I'll recalculate when I fix it.
[^e-rule]: The rule from #82 (E hands out the combo that lit up first) is inferred, not checked.
[^e-reason]: Either because Endmin's combo lit up earlier, or because Endmin is the controlled operator. Not checked yet.
[^z1]: Measurement #1 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z2]: Measurement #2 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z6]: Measurement #6 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z8]: Measurement #8 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z9]: Measurement #9 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z10]: Measurement #10 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z11]: Measurement #11 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z13]: Measurement #13 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z23]: Measurement #23 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z24]: Measurement #24 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z25]: Measurement #25 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z27]: Measurement #27 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z27-2]: Measurement #27.2 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z30]: Measurement #30 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z39]: Measurement #39 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z41]: Measurement #41 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z47]: Measurement #47 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z57]: Measurement #57 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z59]: Measurement #59 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z60]: Measurement #60 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z61]: Measurement #61 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z73]: Measurement #73 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z74]: Measurement #74 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z75]: Measurement #75 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z78]: Measurement #78 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z79]: Measurement #79 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z80]: Measurement #80 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z81]: Measurement #81 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z82]: Measurement #82 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z83]: Measurement #83 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z84]: Measurement #84 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z85]: Measurement #85 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z86]: Measurement #86 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
[^z87]: Measurement #87 — [measurement log](https://github.com/andresbench/calculator/blob/main/docs/measurements.md).
