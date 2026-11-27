/**
 * Ultimate Energy that effects grant: `ult_energy` rows.
 *
 * Four records pay energy: the Endministrator's P3 («After consuming Originium
 * Crystals, the Endministrator gains 15 Ultimate Energy. This effect does not
 * benefit from other bonuses»), Alesh's Flash-frozen for Freshness, Estella's
 * P5 and Yvonne's P1. `simModifiersFor` turns the rows into `energyOn` rules
 * (`energyRulesFor`), `simulate` pays them through `gainEffectEnergy` and says
 * so with the `effectEnergy` verdict.
 *
 * Every number here is the bundle's: the values and cooldowns are read out of
 * the wiki text the record carries (`seen`), the Ultimate Gain Efficiency from
 * the gear piece. «Gained» is always the bar of a run against the bar of the
 * same run with the rules taken out, so the SP-based energy of the casts
 * themselves cancels.
 *
 * Two defects these tests found are fixed and pinned below: an Arts
 * Reaction that two Inflictions make counts as an application of the
 * reaction by whoever brought the second element, and two alternatives of
 * one row (`team_applies:A|team_applies:B`) met at one step pay once.
 *
 * Alesh's and Yvonne's battle skills need a Cryo Infliction on the target
 * (Yvonne's: Cryo or Nature), and the simulation forces their Solidification
 * on a clean one all the same (TRACK_DAMAGE_PLAN, «Условия наложения у
 * реакций»). The tests do not lean on that hole: Estella's battle skill goes
 * first and lays the Cryo Infliction the next skill takes.
 */

import { describe, expect, it } from 'vitest';

import {
  activeEffects,
  buildAliases,
  emptyBuild,
  energyRulesFor,
  FALLBACK_SP,
  FALLBACK_TIMINGS,
  formatMessage,
  parseRot,
  simModifiersFor,
  simulate,
  talentGate,
  type Build,
  type Bundle,
  type Effect,
  type EffectApply,
  type EffectApplyEntry,
  type EnergyRule,
  type Frame,
  type Message,
  type SimModifiers,
  ultimateCost,
} from '../src/index.js';
import { describeWithBundle, MAXED, teamOf, type MemberSpec } from './support/bundle.js';
import { text } from './support/messages.js';

const ENDMINISTRATOR = 'Endministrator (female)';
const CHEN = 'Chen Qianyu';
const ALESH = 'Alesh';
const ESTELLA = 'Estella';
const YVONNE = 'Yvonne';
const FLUORITE = 'Fluorite';
const TANGTANG = 'Tangtang';
const ROSSI = 'Rossi';
const ARCANE = 'Arcane';

const SEAL = 'Originium Crystal';
const GLOVES = 'Frontiers LITE Gloves';
const STAT = 'Ultimate Gain Efficiency';

type EffectEnergy = Extract<Message, { code: 'effectEnergy' }>;

describeWithBundle('Ultimate Energy from effects', (bundle: Bundle) => {
  // ---- what the bundle says --------------------------------------------

  const entryOf = (id: string) => bundle.effects.entries.find((entry) => entry.id === id)!;

  /** The first capture of `pattern` in the record's wiki text, as a number. */
  function seenNumber(id: string, pattern: RegExp, group = 1): number {
    const match = pattern.exec(entryOf(id).seen ?? '');
    if (!match) throw new Error(`${id}: «${entryOf(id).seen}» does not match ${pattern}`);
    return Number(match[group]);
  }

  const rowsOf = (id: string): EffectApplyEntry[] => entryOf(id).apply.filter((apply) => apply.stat === 'ult_energy');

  const P3 = 'endministrator-female.potential.the-guide.p3';
  const ALESH_E1 = 'alesh.talent.flash-frozen-for-freshness.e1';
  const ALESH_E2 = 'alesh.talent.flash-frozen-for-freshness.e2';
  const ESTELLA_P5 = 'estella.potential.survival-is-a-win.p5';
  const YVONNE_P1 = 'yvonne.potential.flash-freezer.p1';

  /** «… gains 4 Ultimate Energy. If … Alesh, he gains an additional 8 Ultimate Energy. … once every 3s.» */
  const aleshAt = (id: string) => ({
    base: seenNumber(id, /gains (\d+) Ultimate Energy/),
    bonus: seenNumber(id, /additional (\d+) Ultimate Energy/),
    cooldown: seenNumber(id, /once every (\d+)s/),
  });

  const tierOf = (name: string) => bundle.gear.pieces[name]!.stats[0]!.values.length - 1;
  const UGE = bundle.gear.pieces[GLOVES]!.stats.find((item) => item.stat === STAT)!.values[tierOf(GLOVES)]!;

  /** A build in the gloves, skills at 12: `simModifiersFor` reads its Ultimate Gain Efficiency. */
  const gloved = (key: string): Build => ({
    ...emptyBuild(key),
    skills: { basic: 12, battle: 12, combo: 12, ultimate: 12 },
    gear: [{ key: GLOVES, tier: tierOf(GLOVES) }, null, null, null],
  });

  // ---- playing ---------------------------------------------------------

  interface Setup {
    /** Potential by operator; the rest are 0. */
    potentials?: Record<string, number>;
    specs?: Record<string, MemberSpec>;
    builds?: Record<string, Build>;
    /** The fight starts with every ultimate charged. */
    charged?: boolean;
    /** Edit what `simModifiersFor` gave, before the run. */
    patch?: (modifiers: Record<string, SimModifiers>) => void;
  }

  /** `effects: false` is the same run with every `energyOn` rule taken out. */
  function play(script: string, setup: Setup = {}, effects = true) {
    const rotation = parseRot(script, buildAliases(bundle));
    const members = teamOf(bundle, rotation.team, rotation.steps, setup.specs);
    const builds = setup.builds;
    const modifiers = simModifiersFor(
      bundle,
      members,
      (key) => setup.potentials?.[key] ?? 0,
      builds ? (key) => builds[key] ?? null : undefined,
    );
    setup.patch?.(modifiers);
    if (!effects) for (const mods of Object.values(modifiers)) delete mods.energyOn;
    const result = simulate(rotation.steps, members, bundle.timings ?? FALLBACK_TIMINGS, {
      synergy: bundle.synergy,
      sp: bundle.sp ?? FALLBACK_SP,
      unlimitedSp: true,
      modifiers,
      ...(setup.charged ? { ultimatesCharged: true } : {}),
    });
    return { frames: result.frames, members, modifiers };
  }

  /** The `effectEnergy` verdicts of one frame for one operator. */
  const paidAt = (frame: Frame, key: string): EffectEnergy[] =>
    [...frame.verdicts.values()].filter((verdict): verdict is EffectEnergy => verdict.code === 'effectEnergy' && verdict.operator === key);

  const paidSum = (frame: Frame, key: string): number => paidAt(frame, key).reduce((sum, verdict) => sum + verdict.energy, 0);

  /** What the rules put on the bar by the end of the rotation: the run against the same run without them. */
  function gained(script: string, key: string, setup: Setup = {}): number {
    const last = (effects: boolean) => play(script, setup, effects).frames.at(-1)!.energy[key]!;
    return last(true) - last(false);
  }

  const sealIn = (frame: Frame): boolean => frame.target.debuffs.some((debuff) => debuff.term === SEAL);

  // ---- the Endministrator's P3 -----------------------------------------

  describe("the Endministrator's P3: the ultimate takes the seal", () => {
    const energy = seenNumber(P3, /gains (\d+) Ultimate Energy/);
    const setup: Setup = { potentials: { [ENDMINISTRATOR]: 3 }, charged: true };
    /** Chen's Lift first, so that the Endministrator's combo seals a target the ultimate then takes. */
    const own = `team: ${CHEN}, ${ENDMINISTRATOR}\n${CHEN}: BS > CS\n${ENDMINISTRATOR}: CS > ULT`;

    it('the record: the row is the wiki text, only for the ultimate, outside the gain efficiency', () => {
      const [row] = rowsOf(P3);
      expect(rowsOf(P3)).toHaveLength(1);
      expect(row).toMatchObject({ stat: 'ult_energy', unit: 'energy', value: energy, trigger: 'consumes:Originium Crystals', skillType: 'Ultimate', ignoreUge: true });
      expect(entryOf(P3).seen).toMatch(/does not benefit from other bonuses/);
    });

    it('the ultimate takes the seal: the bar goes from the cost to the 15', () => {
      const { frames, modifiers } = play(own, setup);
      const ult = frames.at(-1)!;
      expect(modifiers[ENDMINISTRATOR]!.energyOn).toHaveLength(1);
      // The seal stood when the ultimate began, and it was the ultimate that took it.
      expect(sealIn(frames.at(-2)!)).toBe(true);
      expect(ult.status).toContainEqual(expect.objectContaining({ term: SEAL, kind: 'debuffConsumed', consumer: ENDMINISTRATOR }));
      expect(sealIn(ult)).toBe(false);
      // The ultimate spent the bar, the seal gave the energy back.
      expect(frames.at(-2)!.energy[ENDMINISTRATOR]).toBeGreaterThan(energy);
      expect(ult.energy[ENDMINISTRATOR]).toBe(energy);
      expect(paidAt(ult, ENDMINISTRATOR)).toEqual([{ code: 'effectEnergy', operator: ENDMINISTRATOR, source: 'The Guide', energy }]);
      expect(text(paidAt(ult, ENDMINISTRATOR)[0])).toBe(`${ENDMINISTRATOR}: +${energy} ultimate energy from The Guide`);
      // Nobody else's bar got it.
      expect(ult.energy[CHEN]).toBe(frames.at(-2)!.energy[CHEN]);
    });

    it('the male Endministrator has the same record', () => {
      const male = 'Endministrator (male)';
      const rows = rowsOf('endministrator-male.potential.the-guide.p3');
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ value: energy, trigger: 'consumes:Originium Crystals', skillType: 'Ultimate', ignoreUge: true });
      const { frames } = play(own.replaceAll(ENDMINISTRATOR, male), { potentials: { [male]: 3 }, charged: true });
      expect(frames.at(-1)!.energy[male]).toBe(energy);
    });

    it('an ally broke the seal before: the ultimate finds none and pays nothing', () => {
      // Chen's Lift is a hit in flight: without the wait it lands after the
      // ultimate has begun, and the ultimate still meets the seal.
      const script = `team: ${ENDMINISTRATOR}, ${CHEN}\n${ENDMINISTRATOR}: CS\n${CHEN}: BS\n${ENDMINISTRATOR}: WAIT 1s\n${ENDMINISTRATOR}: ULT`;
      const { frames, modifiers } = play(script, setup);
      const ult = frames.at(-1)!;
      expect(modifiers[ENDMINISTRATOR]!.energyOn).toHaveLength(1);
      expect(sealIn(frames[0]!)).toBe(true);
      // Chen's Lift took it: the event is Chen's, in a step before the ultimate...
      const broken = frames.slice(0, -1).filter((frame) => frame.status.some((event) => event.term === SEAL && event.kind === 'debuffConsumed'));
      expect(broken).toHaveLength(1);
      expect(broken[0]!.status).toContainEqual(expect.objectContaining({ term: SEAL, kind: 'debuffConsumed', consumer: CHEN }));
      // ... and the target the ultimate met has none.
      expect(sealIn(frames.at(-2)!)).toBe(false);
      expect(ult.met?.debuffs.some((debuff) => debuff.term === SEAL)).toBe(false);
      expect(ult.status.some((event) => event.term === SEAL)).toBe(false);
      expect(paidAt(ult, ENDMINISTRATOR)).toEqual([]);
      expect(ult.energy[ENDMINISTRATOR]).toBe(0);
    });

    it('the battle skill takes the seal too, and pays nothing: only the ultimate does (measurements, #74)', () => {
      const { frames } = play(`team: ${ENDMINISTRATOR}\n${ENDMINISTRATOR}: CS\n${ENDMINISTRATOR}: BS`, setup);
      const battle = frames.at(-1)!;
      expect(battle.status).toContainEqual(expect.objectContaining({ term: SEAL, kind: 'debuffConsumed', consumer: ENDMINISTRATOR }));
      expect(frames.flatMap((frame) => paidAt(frame, ENDMINISTRATOR))).toEqual([]);
    });

    it('Ultimate Gain Efficiency does not scale it: in the gloves the bar is still the 15', () => {
      const geared = { ...setup, builds: { [ENDMINISTRATOR]: gloved(ENDMINISTRATOR) } };
      const { frames, modifiers } = play(own, geared);
      expect(UGE).toBeGreaterThan(0);
      expect(modifiers[ENDMINISTRATOR]!.ultGain).toBeCloseTo(UGE, 10);
      expect(frames.at(-1)!.energy[ENDMINISTRATOR]).toBe(energy);
      expect(paidSum(frames.at(-1)!, ENDMINISTRATOR)).toBe(energy);
      // The control: the same rule without «does not benefit from other bonuses» is scaled.
      const scaled = play(own, {
        ...geared,
        patch: (mods) => {
          mods[ENDMINISTRATOR]!.energyOn = mods[ENDMINISTRATOR]!.energyOn!.map(({ ignoreUge: _ignored, ...rule }) => rule);
        },
      });
      expect(scaled.frames.at(-1)!.energy[ENDMINISTRATOR]).toBeCloseTo(energy * (1 + UGE), 10);
    });

    it('below P3 there is no rule and no gain', () => {
      for (const potential of [0, 2]) {
        const { frames, modifiers } = play(own, { potentials: { [ENDMINISTRATOR]: potential }, charged: true });
        expect(modifiers[ENDMINISTRATOR]!.energyOn, `P${potential}`).toBeUndefined();
        expect(frames.at(-1)!.energy[ENDMINISTRATOR], `P${potential}`).toBe(0);
        expect(frames.flatMap((frame) => paidAt(frame, ENDMINISTRATOR))).toEqual([]);
      }
    });
  });

  // ---- Alesh ------------------------------------------------------------

  describe("Alesh's Flash-frozen for Freshness", () => {
    const e2 = aleshAt(ALESH_E2);
    const e1 = aleshAt(ALESH_E1);

    /**
     * His battle skill takes a Cryo Infliction and forces Solidification: Estella lays the Infliction first
     * (frame 0), his own cast is frame 1. Yvonne's takes Cryo or Nature: the same Infliction, her cast is frame 1.
     */
    const own = `team: ${ESTELLA}, ${ALESH}\n${ESTELLA}: BS\n${ALESH}: BS`;
    const byYvonne = `team: ${ALESH}, ${ESTELLA}, ${YVONNE}\n${ESTELLA}: BS\n${YVONNE}: BS`;
    const bySeal = `team: ${ALESH}, ${ENDMINISTRATOR}\n${ENDMINISTRATOR}: CS`;

    it('the records: the base for anyone\'s Solidification or crystals, the bonus for his own Solidification, one cooldown', () => {
      expect(e2.base).toBeGreaterThan(e1.base);
      expect(e2.bonus).toBeGreaterThan(e1.bonus);
      for (const [id, { base, bonus, cooldown }] of [[ALESH_E1, e1], [ALESH_E2, e2]] as const) {
        expect(rowsOf(id).map((row) => [row.trigger, row.value, row.cooldown, row.ignoreUge]), id).toEqual([
          ['team_applies:Solidification|team_applies:Originium Crystals', base, cooldown, undefined],
          ['applies:Solidification', bonus, cooldown, undefined],
        ]);
      }
    });

    it('his own Solidification: the base and the bonus, on the bar and in two verdicts', () => {
      const { frames } = play(own);
      // The Infliction was on the target, and his skill ate it.
      expect(frames[0]!.target.inflictions.Cryo).toBe(1);
      expect(frames[1]!.target.inflictions.Cryo).toBe(0);
      expect(frames[1]!.status).toContainEqual(expect.objectContaining({ term: 'Cryo Infliction', kind: 'consumesInfliction', by: ALESH }));
      expect(paidAt(frames[0]!, ALESH)).toEqual([]);
      const paid = paidAt(frames[1]!, ALESH);
      expect(paid.map((verdict) => verdict.energy).sort((a, b) => a - b)).toEqual([e2.base, e2.bonus]);
      expect(paid.every((verdict) => verdict.source === 'Flash-frozen for Freshness')).toBe(true);
      expect(gained(own, ALESH)).toBeCloseTo(e2.base + e2.bonus, 10);
    });

    it("a teammate's Solidification: the base only", () => {
      const { frames } = play(byYvonne);
      const applied = frames[1]!.applied;
      expect(applied).toContainEqual({ term: 'Solidification', by: YVONNE });
      expect(applied.some((item) => item.by === ALESH)).toBe(false);
      expect(paidAt(frames[1]!, ALESH).map((verdict) => verdict.energy)).toEqual([e2.base]);
      expect(gained(byYvonne, ALESH)).toBeCloseTo(e2.base, 10);
    });

    it("a natural Solidification, two Inflictions meeting: the base, whoever brought the second", () => {
      // Fluorite's Nature, then Estella's Cryo onto it: the reaction is hers.
      const script = `team: ${ALESH}, ${FLUORITE}, ${ESTELLA}\n${FLUORITE}: BS\n${ESTELLA}: BS`;
      const { frames } = play(script);
      expect(frames[1]!.status).toContainEqual(expect.objectContaining({ term: 'Solidification', kind: 'consumesInfliction', by: ESTELLA }));
      expect(paidAt(frames[1]!, ALESH).map((verdict) => verdict.energy)).toEqual([e2.base]);
      expect(gained(script, ALESH)).toBeCloseTo(e2.base, 10);
    });

    it("the Endministrator's crystals: the base only", () => {
      const { frames } = play(bySeal);
      expect(frames[0]!.applied).toContainEqual({ term: SEAL, by: ENDMINISTRATOR });
      expect(paidAt(frames[0]!, ALESH).map((verdict) => verdict.energy)).toEqual([e2.base]);
      expect(gained(bySeal, ALESH)).toBeCloseTo(e2.base, 10);
    });

    it('the bar of whoever applied it gets nothing: the energy is his alone', () => {
      expect(gained(byYvonne, YVONNE)).toBe(0);
      expect(gained(bySeal, ENDMINISTRATOR)).toBe(0);
    });

    it('one cooldown for the base and the bonus: a second trigger inside it pays nothing, after it both pay again', () => {
      const { cooldown } = e2;
      // The crystals at 0 pay the base. His own Solidification about a second
      // later (Estella's Infliction first, so that it is a real one) is inside
      // the cooldown: nothing, though it is the base and the bonus both, as
      // they are one effect. After the cooldown the pair pays whole.
      const script = [
        `team: ${ALESH}, ${ESTELLA}, ${ENDMINISTRATOR}`,
        `${ENDMINISTRATOR}: CS`,
        `${ESTELLA}: BS`,
        `${ALESH}: BS`,
        `${ALESH}: WAIT ${cooldown}s`,
        `${ESTELLA}: BS`,
        `${ALESH}: BS`,
      ].join('\n');
      const { frames } = play(script);
      const paid = frames.map((frame) => paidSum(frame, ALESH));
      const [crystals, , own1, wait, , own2] = frames;
      expect(crystals!.step.actor).toBe(ENDMINISTRATOR);
      expect(own1!.step.kind).toBe('BS');
      expect(wait!.step.kind).toBe('WAIT');
      // The cooldown is counted from the first payment, and it is not over yet at his first battle skill.
      expect(own1!.world - crystals!.world).toBeLessThan(cooldown);
      expect(own2!.world - crystals!.world).toBeGreaterThanOrEqual(cooldown);
      expect(paid).toEqual([e2.base, 0, 0, 0, 0, e2.base + e2.bonus]);
      // The blocked one did apply its term, and ate a real Infliction: it is the cooldown that stopped it.
      expect(own1!.applied).toContainEqual({ term: 'Solidification', by: ALESH });
      expect(own1!.status).toContainEqual(expect.objectContaining({ term: 'Cryo Infliction', kind: 'consumesInfliction', by: ALESH }));
    });

    it('Elite 1 against Elite 2: the smaller numbers, and nothing before Elite 1', () => {
      const at = (elite: number): Setup => ({ specs: { [ALESH]: { ...MAXED, elite } } });
      expect(gained(own, ALESH, at(1))).toBeCloseTo(e1.base + e1.bonus, 10);
      expect(gained(own, ALESH, at(2))).toBeCloseTo(e2.base + e2.bonus, 10);
      expect(gained(byYvonne, ALESH, at(1))).toBeCloseTo(e1.base, 10);
      expect(gained(byYvonne, ALESH, at(2))).toBeCloseTo(e2.base, 10);
      for (const elite of [3, 4]) expect(gained(own, ALESH, at(elite)), `Elite ${elite}`).toBeCloseTo(e2.base + e2.bonus, 10);
      // Elite 0: no talent, no rule.
      expect(play(own, at(0)).modifiers[ALESH]!.energyOn).toBeUndefined();
      expect(gained(own, ALESH, at(0))).toBe(0);
      // The two records never both apply: the tiers replace each other.
      expect(play(own, at(1)).modifiers[ALESH]!.energyOn!.map((rule) => rule.energy)).toEqual([e1.base, e1.base, e1.bonus]);
    });

    it("his own Ultimate Gain Efficiency scales it: (base + bonus) × (1 + UGE), the verdicts say the same", () => {
      const geared: Setup = { builds: { [ALESH]: gloved(ALESH) } };
      const { frames, modifiers } = play(own, geared);
      expect(modifiers[ALESH]!.ultGain).toBeCloseTo(UGE, 10);
      expect(modifiers[ALESH]!.energyOn!.some((rule) => rule.ignoreUge)).toBe(false);
      expect(gained(own, ALESH, geared)).toBeCloseTo((e2.base + e2.bonus) * (1 + UGE), 10);
      expect(paidSum(frames[1]!, ALESH)).toBeCloseTo((e2.base + e2.bonus) * (1 + UGE), 10);
      // The base alone, for a teammate's Solidification, is scaled the same way.
      expect(gained(byYvonne, ALESH, geared)).toBeCloseTo(e2.base * (1 + UGE), 10);
    });

    it("someone else's gear does not scale it", () => {
      const geared: Setup = { builds: { [YVONNE]: gloved(YVONNE) } };
      expect(gained(byYvonne, ALESH, geared)).toBeCloseTo(e2.base, 10);
    });

    describe('the showcase\'s talent nodes gate the tiers, as on the stat sheet', () => {
      const TALENT = 'Flash-frozen for Freshness';
      const operator = bundle.operators[ALESH]!;
      /**
       * `talentNodes.passive` lists the talents that are not the attribute one and not Outfitting, in the
       * operator's order (`talents.ts`): Alesh's are the talent here and Veteran Angler.
       */
      const passive = operator.talents!
        .filter((talent) => talent.name !== 'Forged' && talent.name !== 'Outfitting')
        .map((talent) => talent.name);
      const at = passive.indexOf(TALENT);
      /** Every talent's tiers open, but for the talent at `index`, which gets `open`. */
      const nodes = (open: number, index = at): Setup => ({
        builds: {
          [ALESH]: {
            ...emptyBuild(ALESH),
            talentNodes: { attribute: 4, passive: passive.map((_, i) => (i === index ? open : 2)) },
          },
        },
      });

      it('where the talent stands in `passive`: the first, and there is another after it', () => {
        expect(passive).toEqual([TALENT, 'Veteran Angler']);
        expect(at).toBe(0);
        // The oracle agrees: closing that index closes the talent's tier, closing the other does not.
        const gate = (index: number) => talentGate(operator, { attribute: 4, passive: passive.map((_, i) => (i === index ? 0 : 2)) });
        expect(gate(at)(TALENT, 1)).toBe(false);
        expect(gate(1)(TALENT, 1)).toBe(true);
      });

      it('both tiers open: the Elite 2 numbers, as without nodes', () => {
        expect(gained(own, ALESH, nodes(2))).toBeCloseTo(e2.base + e2.bonus, 10);
        expect(play(own, nodes(2)).modifiers[ALESH]!.energyOn!.map((rule) => rule.energy)).toEqual([e2.base, e2.base, e2.bonus]);
      });

      it('the node closed: no rules, no energy, even at Elite 4', () => {
        const { frames, modifiers } = play(own, nodes(0));
        expect(modifiers[ALESH]!.energyOn).toBeUndefined();
        expect(frames.flatMap((frame) => paidAt(frame, ALESH))).toEqual([]);
        expect(gained(own, ALESH, nodes(0))).toBe(0);
        expect(gained(byYvonne, ALESH, nodes(0))).toBe(0);
        expect(gained(bySeal, ALESH, nodes(0))).toBe(0);
      });

      it('one tier open: the Elite 1 numbers (3 and 6) at Elite 4', () => {
        const { modifiers } = play(own, nodes(1));
        expect(modifiers[ALESH]!.energyOn!.map((rule) => rule.energy)).toEqual([e1.base, e1.base, e1.bonus]);
        expect(gained(own, ALESH, nodes(1))).toBeCloseTo(e1.base + e1.bonus, 10);
        expect(gained(byYvonne, ALESH, nodes(1))).toBeCloseTo(e1.base, 10);
        expect(e1.base).toBeLessThan(e2.base);
      });

      it("another talent's node closed does not touch it", () => {
        const other = passive.indexOf('Veteran Angler');
        expect(gained(own, ALESH, nodes(0, other))).toBeCloseTo(e2.base + e2.bonus, 10);
      });

      it('a build without nodes: every tier the elite allows', () => {
        const bare: Setup = { builds: { [ALESH]: emptyBuild(ALESH) } };
        expect(gained(own, ALESH, bare)).toBeCloseTo(e2.base + e2.bonus, 10);
      });
    });

    it('the bar stops at the cost, and the verdict still says what the effect gave', () => {
      const { frames, members, modifiers } = play(own, { charged: true });
      const cost = ultimateCost(members.get(ALESH)!, modifiers[ALESH]);
      expect(frames[1]!.energy[ALESH]).toBe(cost);
      expect(paidSum(frames[1]!, ALESH)).toBeCloseTo(e2.base + e2.bonus, 10);
    });
  });

  // ---- Estella ----------------------------------------------------------

  describe("Estella's P5", () => {
    const energy = seenNumber(ESTELLA_P5, /gains (\d+) Ultimate Energy/);
    const cooldown = seenNumber(ESTELLA_P5, /once every (\d+)s/);
    const P5: Setup = { potentials: { [ESTELLA]: 5 } };
    /**
     * Her battle skill lays the Cryo Infliction (frame 0), Yvonne's takes it and forces Solidification (frame 1).
     * The wiki says «after applying Solidification»; the client's listener fires on anyone's (measurements, #77).
     */
    const byYvonne = `team: ${ESTELLA}, ${YVONNE}\n${ESTELLA}: BS\n${YVONNE}: BS`;
    const byAlesh = `team: ${ESTELLA}, ${ALESH}\n${ESTELLA}: BS\n${ALESH}: BS`;
    /** Fluorite's Nature Infliction, then her Cryo onto it: the reaction is natural, and hers. */
    const natural = `team: ${FLUORITE}, ${ESTELLA}\n${FLUORITE}: BS\n${ESTELLA}: BS`;

    it('the record: anyone\'s Solidification, with the wiki cooldown, scaled like any gain; one rule from P5', () => {
      expect(rowsOf(ESTELLA_P5)).toHaveLength(1);
      expect(rowsOf(ESTELLA_P5)[0]).toMatchObject({ stat: 'ult_energy', unit: 'energy', value: energy, trigger: 'team_applies:Solidification', cooldown });
      expect(rowsOf(ESTELLA_P5)[0]!.ignoreUge).toBeUndefined();
      expect(entryOf(ESTELLA_P5).confidence).toBe('inferred');
      expect(energy).toBeGreaterThan(0);
      expect(cooldown).toBeGreaterThan(0);
      const { modifiers } = play(byYvonne, P5);
      expect(modifiers[ESTELLA]!.energyOn).toEqual([
        { on: 'team_applies', term: 'Solidification', energy, cooldown, group: ESTELLA_P5, row: `${ESTELLA_P5}#0`, source: 'Survival is a Win' },
      ]);
    });

    it("anyone's Solidification pays her: Yvonne's, forced onto her Infliction, and not Yvonne", () => {
      const { frames } = play(byYvonne, P5);
      expect(frames[0]!.target.inflictions.Cryo).toBe(1);
      // The reaction is Yvonne's, not hers ...
      expect(frames[1]!.applied).toContainEqual({ term: 'Solidification', by: YVONNE });
      expect(frames[1]!.applied.some((item) => item.by === ESTELLA && item.term === 'Solidification')).toBe(false);
      // ... and it pays her, once, on the bar and in the verdict.
      expect(paidAt(frames[0]!, ESTELLA)).toEqual([]);
      expect(paidAt(frames[1]!, ESTELLA)).toEqual([{ code: 'effectEnergy', operator: ESTELLA, source: 'Survival is a Win', energy }]);
      expect(text(paidAt(frames[1]!, ESTELLA)[0])).toBe(`${ESTELLA}: +${energy} ultimate energy from Survival is a Win`);
      expect(gained(byYvonne, ESTELLA, P5)).toBe(energy);
      // The energy is hers alone.
      expect(gained(byYvonne, YVONNE, P5)).toBe(0);
    });

    it("Alesh's own Solidification pays her too: the squad's, not a partner's", () => {
      const { frames } = play(byAlesh, P5);
      expect(frames[1]!.applied).toContainEqual({ term: 'Solidification', by: ALESH });
      expect(paidSum(frames[1]!, ESTELLA)).toBe(energy);
      expect(gained(byAlesh, ESTELLA, P5)).toBe(energy);
    });

    it('her own Solidification pays too, the natural one: her Cryo onto Fluorite\'s Nature Infliction', () => {
      const { frames } = play(natural, P5);
      const cast = frames[1]!;
      // The reaction is on the target, made by her, from two Inflictions ...
      expect(cast.target.debuffs.some((debuff) => debuff.term === 'Solidification')).toBe(true);
      expect(cast.status).toContainEqual(expect.objectContaining({ term: 'Solidification', kind: 'consumesInfliction', by: ESTELLA }));
      // ... and it pays her.
      expect(paidAt(cast, ESTELLA)).toEqual([{ code: 'effectEnergy', operator: ESTELLA, source: 'Survival is a Win', energy }]);
      expect(gained(natural, ESTELLA, P5)).toBe(energy);
    });

    it('the cooldown: a second one inside it pays nothing, a second after it pays again', () => {
      // Yvonne's Solidification pays at frame 1. Tangtang's Cryo onto the Nature
      // Yvonne left is a natural Solidification: 0.26 s after hers, inside the
      // cooldown; the same one after a wait of the cooldown is outside it.
      const inside = `${byYvonne}\n${TANGTANG}: BS`;
      const after = `${byYvonne}\n${TANGTANG}: WAIT ${cooldown}s\n${TANGTANG}: BS`;
      const shut = play(inside, P5).frames;
      const open = play(after, P5).frames;
      for (const [frames, last] of [[shut, 2], [open, 3]] as const) {
        // It is a Solidification of its own, Tangtang's: the cooldown is all that differs.
        expect(frames[last]!.step.actor).toBe(TANGTANG);
        expect(frames[last]!.status, `frame ${last}`).toContainEqual(expect.objectContaining({ term: 'Solidification', kind: 'consumesInfliction', by: TANGTANG }));
      }
      expect(shut[2]!.world - shut[1]!.world).toBeLessThan(cooldown);
      expect(open[3]!.world - open[1]!.world).toBeGreaterThanOrEqual(cooldown);
      expect(shut.map((frame) => paidSum(frame, ESTELLA))).toEqual([0, energy, 0]);
      expect(open.map((frame) => paidSum(frame, ESTELLA))).toEqual([0, energy, 0, energy]);
      expect(gained(inside, ESTELLA, P5)).toBe(energy);
      expect(gained(after, ESTELLA, P5)).toBe(2 * energy);
    });

    it('nothing below P5: no rule, no gain', () => {
      for (const potential of [0, 1, 2, 3, 4]) {
        const setup: Setup = { potentials: { [ESTELLA]: potential } };
        expect(play(byYvonne, setup).modifiers[ESTELLA]!.energyOn, `P${potential}`).toBeUndefined();
        expect(gained(byYvonne, ESTELLA, setup), `P${potential}`).toBe(0);
        expect(gained(natural, ESTELLA, setup), `P${potential}`).toBe(0);
      }
    });

    it('her Ultimate Gain Efficiency scales it', () => {
      const geared: Setup = { ...P5, builds: { [ESTELLA]: gloved(ESTELLA) } };
      const { frames, modifiers } = play(byYvonne, geared);
      expect(modifiers[ESTELLA]!.ultGain).toBeCloseTo(UGE, 10);
      expect(modifiers[ESTELLA]!.energyOn!.some((rule) => rule.ignoreUge)).toBe(false);
      expect(gained(byYvonne, ESTELLA, geared)).toBeCloseTo(energy * (1 + UGE), 10);
      expect(paidSum(frames[1]!, ESTELLA)).toBeCloseTo(energy * (1 + UGE), 10);
      // Yvonne's gear, the applier's, does not.
      expect(gained(byYvonne, ESTELLA, { ...P5, builds: { [YVONNE]: gloved(YVONNE) } })).toBe(energy);
    });
  });

  // ---- Yvonne -----------------------------------------------------------

  describe("Yvonne's P1", () => {
    const energy = seenNumber(YVONNE_P1, /additional (\d+) Ultimate Energy/);
    /**
     * Her combo opens on a Final Strike against Solidification, which her battle skill forces on a Cryo or Nature
     * Infliction: Estella lays one first (frame 0).
     */
    const combo = `team: ${YVONNE}, ${ESTELLA}\n${ESTELLA}: BS\n${YVONNE}: BS\n${YVONNE}: FS\n${YVONNE}: CS`;

    it('the record: one rule on her combo cast, scaled like any gain', () => {
      expect(rowsOf(YVONNE_P1)).toHaveLength(1);
      expect(rowsOf(YVONNE_P1)[0]).toMatchObject({ value: energy, trigger: 'cast:Combo Skill', unit: 'energy' });
      expect(rowsOf(YVONNE_P1)[0]!.ignoreUge).toBeUndefined();
    });

    it('the combo pays the 15 on top of its own energy; the battle skill and the Final Strike pay nothing', () => {
      const { frames } = play(combo, { potentials: { [YVONNE]: 1 } });
      expect(frames.map((frame) => paidSum(frame, YVONNE))).toEqual([0, 0, 0, energy]);
      expect(frames.at(-1)!.step.kind).toBe('CS');
      expect(gained(combo, YVONNE, { potentials: { [YVONNE]: 1 } })).toBe(energy);
      expect(text(paidAt(frames.at(-1)!, YVONNE)[0])).toBe(`${YVONNE}: +${energy} ultimate energy from Flash Freezer`);
    });

    it('without P1 there is no rule and no gain', () => {
      const { frames, modifiers } = play(combo, { potentials: { [YVONNE]: 0 } });
      expect(modifiers[YVONNE]!.energyOn).toBeUndefined();
      expect(frames.flatMap((frame) => paidAt(frame, YVONNE))).toEqual([]);
    });

    it('her Ultimate Gain Efficiency scales it', () => {
      const setup: Setup = { potentials: { [YVONNE]: 1 }, builds: { [YVONNE]: gloved(YVONNE) } };
      expect(gained(combo, YVONNE, setup)).toBeCloseTo(energy * (1 + UGE), 10);
    });

    it("someone else's combo does not pay her: the rule is her own cast", () => {
      const script = `team: ${YVONNE}, ${CHEN}\n${CHEN}: BS > CS`;
      expect(gained(script, YVONNE, { potentials: { [YVONNE]: 1 } })).toBe(0);
    });
  });

  // ---- the rules ---------------------------------------------------------

  describe('energyRulesFor', () => {
    const effect = (id: string, apply: Array<Partial<EffectApply> & Pick<EffectApply, 'stat'>>, name = `name of ${id}`): Effect => ({
      id,
      operator: 'Anyone',
      source: { kind: 'talent', name, condition: null },
      group: id,
      groupMode: 'highest',
      tier: 1,
      requires: {},
      text: null,
      seen: null,
      stale: false,
      apply: apply.map((row) => ({ unit: 'energy', value: 1, rawValue: 1, target: 'self', trigger: null, ...row })),
      confidence: 'inferred',
    });

    it('a trigger list is a rule per alternative, sharing the value, the cooldown and the group', () => {
      const rules = energyRulesFor([
        effect('e', [{ stat: 'ult_energy', value: 4, cooldown: 3, trigger: 'team_applies:Solidification|team_applies:Originium Crystals' }], 'Talent'),
      ]);
      expect(rules).toEqual([
        { on: 'team_applies', term: 'Solidification', energy: 4, cooldown: 3, group: 'e', row: 'e#0', source: 'Talent' },
        // «Originium Crystals», as the effects say it, is «Originium Crystal», as the target holds it.
        // One row: it pays once a step, whichever alternative held.
        { on: 'team_applies', term: 'Originium Crystal', energy: 4, cooldown: 3, group: 'e', row: 'e#0', source: 'Talent' },
      ]);
    });

    it('the four kinds, with what each carries', () => {
      const rules = energyRulesFor([
        effect('e', [
          { stat: 'ult_energy', value: 15, trigger: 'consumes:Originium Crystals', skillType: 'Ultimate', ignoreUge: true },
          { stat: 'ult_energy', value: 6, trigger: 'applies:Solidification', cooldown: 3 },
          { stat: 'ult_energy', value: 3, trigger: 'applies:Solidification', skillType: 'Battle Skill' },
          { stat: 'ult_energy', value: 2, trigger: 'team_applies:Vulnerable' },
          { stat: 'ult_energy', value: 20, trigger: 'cast:Combo Skill' },
        ]),
      ]);
      expect(rules).toEqual([
        { on: 'consumes', term: 'Originium Crystal', skillType: 'Ultimate', energy: 15, ignoreUge: true, group: 'e', row: 'e#0', source: 'name of e' },
        { on: 'applies', term: 'Solidification', energy: 6, cooldown: 3, group: 'e', row: 'e#1', source: 'name of e' },
        { on: 'applies', term: 'Solidification', skillType: 'Battle Skill', energy: 3, group: 'e', row: 'e#2', source: 'name of e' },
        { on: 'team_applies', term: 'Vulnerable', energy: 2, group: 'e', row: 'e#3', source: 'name of e' },
        // `cast` names the skill type and no term.
        { on: 'cast', skillType: 'Combo Skill', energy: 20, group: 'e', row: 'e#4', source: 'name of e' },
      ]);
      // A flag and a cooldown that are not there are not keys with `undefined`.
      for (const rule of rules) {
        if (rule.ignoreUge == null) expect('ignoreUge' in rule).toBe(false);
        if (rule.cooldown == null) expect('cooldown' in rule).toBe(false);
      }
    });

    it('unknown kinds and half-written triggers are skipped, the good alternatives around them stay', () => {
      const rules = energyRulesFor([
        effect('e', [
          { stat: 'ult_energy', value: 1, trigger: 'dances:Solidification|applies:Solidification|reacts:Burning' },
          { stat: 'ult_energy', value: 2, trigger: 'applies' },
          { stat: 'ult_energy', value: 3, trigger: 'applies:' },
          { stat: 'ult_energy', value: 4, trigger: 'cast:' },
          { stat: 'ult_energy', value: 5, trigger: 'consumes:   ' },
          { stat: 'ult_energy', value: 6, trigger: ':Solidification' },
        ]),
      ]);
      expect(rules.map((rule) => [rule.on, rule.term, rule.energy])).toEqual([['applies', 'Solidification', 1]]);
    });

    it('rows of other stats and rows without a trigger make no rule', () => {
      const rules = energyRulesFor([
        effect('e', [
          { stat: 'sp_return', value: 10, trigger: 'cast:Battle Skill' },
          { stat: 'ult_gain_eff', value: 0.1, trigger: 'applies:Solidification' },
          { stat: 'ult_energy', value: 5, trigger: null },
        ]),
      ]);
      expect(rules).toEqual([]);
      expect(energyRulesFor([])).toEqual([]);
    });

    it('each effect is its own group, so cooldowns of different effects do not meet', () => {
      const rules = energyRulesFor([
        effect('first', [{ stat: 'ult_energy', value: 1, trigger: 'applies:Solidification', cooldown: 1 }]),
        effect('second', [{ stat: 'ult_energy', value: 2, trigger: 'applies:Solidification', cooldown: 1 }]),
      ]);
      expect(rules.map((rule) => rule.group)).toEqual(['first', 'second']);
    });

    it('the alternatives of one row, both met at one step, pay once, not once each', () => {
      // «After Solidification or Originium Crystals are applied …, gains 4»:
      // one row, two alternatives. Yvonne's battle skill applies a Nature
      // Infliction and forces Solidification on Estella's Cryo. `fired` lets
      // what is in one cooldown group pay together (the base and the bonus),
      // and the alternatives are of one row: 4 on the bar, one verdict, not 8.
      const row = effect('g', [{ stat: 'ult_energy', value: 4, cooldown: 3, trigger: 'team_applies:Solidification|team_applies:Nature Infliction' }]);
      const script = `team: ${YVONNE}, ${ESTELLA}\n${ESTELLA}: BS\n${YVONNE}: BS`;
      const setup: Setup = { patch: (modifiers) => void (modifiers[YVONNE]!.energyOn = energyRulesFor([row])) };
      expect(play(script).frames[1]!.applied.map((item) => item.term)).toEqual(expect.arrayContaining(['Solidification', 'Nature Infliction']));
      expect(gained(script, YVONNE, setup)).toBe(4);
    });

    it('the bundle\'s records, through the activation by elite and potential, give the rules the simulation plays', () => {
      const active = activeEffects(bundle.effects, { operator: ALESH, elite: 2, potential: 0 });
      const rules = energyRulesFor(active);
      expect(rules.map((rule) => [rule.on, rule.term, rule.energy])).toEqual([
        ['team_applies', 'Solidification', aleshAt(ALESH_E2).base],
        ['team_applies', 'Originium Crystal', aleshAt(ALESH_E2).base],
        ['applies', 'Solidification', aleshAt(ALESH_E2).bonus],
      ]);
      expect(new Set(rules.map((rule) => rule.group))).toEqual(new Set([ALESH_E2]));
    });
  });

  // ---- the rules, played --------------------------------------------------

  describe('rules the data does not hold yet, patched in', () => {
    const rule = (patch: Partial<EnergyRule>): EnergyRule => ({ on: 'cast', energy: 10, group: 'patched', row: 'patched#0', source: 'Patched', ...patch });
    const patched = (key: string, rules: EnergyRule[]): Setup => ({
      patch: (modifiers) => {
        modifiers[key]!.energyOn = rules;
      },
    });

    // The bundle holds no `applies` row whose holder has a hit in flight (Alesh,
    // the only one with an `applies` row, lands his own at the press), so the
    // rule is patched onto Chen, whose battle skill's Lift lands 0.43 s after it.
    it('an `applies` rule is paid at the step another operator presses, where its holder\'s hit lands', () => {
      const script = `team: ${CHEN}, ${ESTELLA}\n${CHEN}: BS\n${ESTELLA}: BS`;
      const setup = patched(CHEN, [rule({ on: 'applies', term: 'Lift', energy: 7 })]);
      const { frames } = play(script, setup);
      const [cast, other] = frames;
      expect(cast!.step.actor).toBe(CHEN);
      expect(other!.step.actor).toBe(ESTELLA);
      // His Lift is not there at his own step: it is in flight ...
      expect(cast!.applied.some((item) => item.term === 'Lift')).toBe(false);
      expect(paidAt(cast!, CHEN)).toEqual([]);
      // ... it lands during the next press, Estella's, and it is Chen it pays.
      expect(other!.applied).toContainEqual({ term: 'Lift', by: CHEN });
      expect([...other!.verdicts.values()]).toContainEqual(expect.objectContaining({ code: 'landsHere', operator: CHEN }));
      expect(paidAt(other!, CHEN)).toEqual([{ code: 'effectEnergy', operator: CHEN, source: 'Patched', energy: 7 }]);
      expect(paidAt(other!, ESTELLA)).toEqual([]);
      expect(gained(script, CHEN, setup)).toBe(7);
      expect(gained(script, ESTELLA, setup)).toBe(0);
    });

    it('a `team_applies` rule on a teammate takes the same landing', () => {
      const script = `team: ${CHEN}, ${ESTELLA}\n${CHEN}: BS\n${ESTELLA}: BS`;
      expect(gained(script, ESTELLA, patched(ESTELLA, [rule({ on: 'team_applies', term: 'Lift', energy: 3 })]))).toBe(3);
    });

    // A staged combo is one cast: Rossi's CS1 and CS2 are two stages of it.
    it('`cast:Combo Skill` on a staged combo pays once, at the first stage', () => {
      const script = `team: ${ROSSI}\n${ROSSI}: CS1 > CS2`;
      const setup = patched(ROSSI, [rule({ skillType: 'Combo Skill', energy: 10 })]);
      const { frames } = play(script, setup);
      expect(frames.map((frame) => frame.step.kind)).toEqual(['CS', 'CS']);
      expect(frames.map((frame) => frame.step.sequence)).toEqual([1, 2]);
      expect(frames.map((frame) => paidSum(frame, ROSSI))).toEqual([10, 0]);
      expect(gained(script, ROSSI, setup)).toBe(10);
      // A lone press of it is one cast, one payment.
      expect(gained(`team: ${ROSSI}\n${ROSSI}: CS`, ROSSI, setup)).toBe(10);
      // Two casts are two payments: one stage each.
      expect(gained(`team: ${ROSSI}\n${ROSSI}: CS1\n${ROSSI}: CS1`, ROSSI, setup)).toBe(20);
    });

    it("`cast:Ultimate` on a two-phase ultimate pays once, at the first phase", () => {
      const script = `team: ${ARCANE}\n${ARCANE}: ULT\n${ARCANE}: ULT`;
      const setup: Setup = { ...patched(ARCANE, [rule({ skillType: 'Ultimate', energy: 10 })]), charged: true };
      const { frames } = play(script, setup);
      // The second press is the second phase of the same ultimate.
      expect([...frames[1]!.verdicts.values()]).toContainEqual(expect.objectContaining({ code: 'secondPhase' }));
      expect(frames.map((frame) => frame.step.sequence)).toEqual([1, 2]);
      expect(frames.map((frame) => paidSum(frame, ARCANE))).toEqual([10, 0]);
      expect(gained(script, ARCANE, setup)).toBe(10);
    });
  });

  // ---- the message -------------------------------------------------------

  describe('the effectEnergy message', () => {
    const message: EffectEnergy = { code: 'effectEnergy', operator: ALESH, source: 'Flash-frozen for Freshness', energy: 12 };

    it('names the operator through the catalog, not by the key', () => {
      expect(formatMessage(message, { name: (key) => `«${key.toUpperCase()}»` })).toBe('«ALESH»: +12 ultimate energy from Flash-frozen for Freshness');
      // No context: the key is the name.
      expect(text(message)).toBe('Alesh: +12 ultimate energy from Flash-frozen for Freshness');
    });

    it('rounds to a tenth and drops a trailing zero', () => {
      expect(text({ ...message, energy: 12.34 })).toBe('Alesh: +12.3 ultimate energy from Flash-frozen for Freshness');
      expect(text({ ...message, energy: 12.0000001 })).toBe('Alesh: +12 ultimate energy from Flash-frozen for Freshness');
    });

    it('a verdict the simulation made renders through the catalog with the operator\'s display name', () => {
      const { frames } = play(`team: ${ALESH}, ${ESTELLA}\n${ESTELLA}: BS\n${ALESH}: BS`);
      const verdict = paidAt(frames[1]!, ALESH)[0]!;
      const name = (key: string) => bundle.operators[key]!.name;
      expect(formatMessage(verdict, { name })).toBe(`${name(ALESH)}: +${verdict.energy} ultimate energy from Flash-frozen for Freshness`);
    });
  });
});
