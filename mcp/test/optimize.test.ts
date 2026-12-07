/** The `optimize` tool on the real bundle: what it prints, how long it takes, and what it refuses. */

import { expect, it } from 'vitest';

import { optimizeBuild, parseRot, starterBuild } from '../../engine/src/index.js';
import { InputError } from '../src/names.js';
import { optimizeTool } from '../src/optimize.js';
import { execute } from '../src/runner.js';

import { describeWithData, ENDMIN_CORE, showcasePayload } from './support.js';
import { readShowcaseFor } from '../src/builds.js';

const fmt = (value: number): string => Math.round(value).toLocaleString('en-US');
const EM = 'Endministrator (female)';

describeWithData('optimize', ({ data, names }) => {
  const context = { data, names };

  it('prints the top builds with their changes, sets, assumptions and the link, the engine numbers unchanged', () => {
    const started = performance.now();
    const text = optimizeTool(context, { operator: 'Endministrator', rot: ENDMIN_CORE }, null);
    const seconds = (performance.now() - started) / 1000;
    // One operator on endmin-core: ~2 s on the development machine; the server's limit is 15 s.
    expect(seconds).toBeLessThan(10);

    // The same search in the engine: starter builds for everyone, the budget the tool uses but without its clock.
    const rotation = parseRot(ENDMIN_CORE, data.aliases);
    const result = optimizeBuild(data.bundle, { operator: EM, rotation, base: starterBuild(EM, data.bundle), budget: { evaluations: 600 } });
    expect(result.stoppedAtBudget).toBe(false);
    const best = result.candidates[0]!;
    // A machine slow enough to hit the tool's time cap gets a shorter search: then only the shape is the same.
    const capped = text.includes('SEARCH STOPPED AT THE TIME BUDGET');
    expect(text).toContain('# Best weapon and gear for Endministrator — rotation "Endmin core"');
    expect(text).toContain("Searched over ALL items in the game data, not the player's inventory");
    expect(text).toContain(`Team damage ${fmt(result.baseline.damage)} (Endministrator ${fmt(result.baseline.operatorDamage)}) · PROBLEMS: 0`);
    if (!capped) expect(text).toContain(`1. +${(best.delta * 100).toFixed(1)} % · team damage ${fmt(best.damage)} (Endministrator ${fmt(best.operatorDamage)},`);
    expect(text).toMatch(/\n {3}Change: weapon .+ → /);
    expect(text).toMatch(/\n {3}Set bonus: /);
    expect(text).toContain('To check it in full: `builds` → {"Endministrator":{');
    expect(text).toContain('## Assumptions');
    expect(text).toContain('every component at skill level 9/9');
    expect(text).toContain('replayed whole');
    expect(text).toMatch(/https:\/\/andresbench\.moe\/#track\?rot=[A-Za-z0-9_-]+\n/);
    expect(text.match(/^\d\. /gm)?.length).toBe(Math.min(5, result.candidates.length));
  });

  it('labels the proxy without a rotation, and applies exclusions by weapon, set and piece', () => {
    const text = optimizeTool(context, { operator: 'Chen', exclude: ['Grand Vision', 'Swordmancer', 'Redeemer Gloves'], keep_gear: ['armor'] }, null);
    expect(text).toContain('PROXY (no rotation given)');
    expect(text).toContain('NO ROTATION: the objective is a PROXY, not rotation damage');
    const builds = text.split('\n').filter((line) => line.startsWith('   Build: '));
    expect(builds.length).toBeGreaterThan(0);
    for (const line of builds) {
      expect(line).not.toContain('Grand Vision');
      expect(line).not.toContain('Swordmancer');
      expect(line).not.toContain('Redeemer Gloves');
      // The starter's armor stays.
      expect(line).toContain('AIC Fieldwork CQB Armor');
    }
    expect(text).not.toContain('## Open on the track');
  });

  it('starts from the showcase build when given a uid', () => {
    const showcase = readShowcaseFor(data.bundle, '123456789', showcasePayload(['Chen Qianyu']));
    const text = optimizeTool(context, { operator: 'Chen', rot: ENDMIN_CORE }, showcase);
    expect(text).toContain('from the Enka showcase of UID 123456789');
  });

  it('refuses an operator who does not play in the rotation and an unknown exclusion', () => {
    expect(() => optimizeTool(context, { operator: 'Laevatain', rot: ENDMIN_CORE }, null)).toThrow(/does not play in the rotation/);
    expect(() => optimizeTool(context, { operator: 'Chen', exclude: ['Nothing Like This At All'] }, null)).toThrow(InputError);
    const outcome = execute(data, { tool: 'optimize', args: { operator: 'Laevatain', rot: ENDMIN_CORE }, showcase: null });
    expect(outcome).toMatchObject({ ok: false, input: true });
  });
});
