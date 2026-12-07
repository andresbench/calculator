/**
 * An account with the male Endministrator: rotations name the Endministrator
 * (the female key), and the showcase holds him. His build is read through the
 * engine's twin lookup, so he is neither a starter nor "not on the showcase".
 */

import { expect, it } from 'vitest';

import { readShowcaseFor } from '../src/builds.js';
import { damageTool, simulateTool } from '../src/tools.js';

import { describeWithData, ENDMIN_CORE, showcasePayload } from './support.js';

describeWithData('the male Endministrator on the showcase', (context) => {
  const showcase = readShowcaseFor(context.data.bundle, '123456789', showcasePayload(['Chen Qianyu', 'Endministrator (male)']));

  it('the payload holds him, not her', () => {
    expect(Object.keys(showcase.entries).sort()).toEqual(['Chen Qianyu', 'Endministrator (male)']);
  });

  it('simulate plays his showcase build for "Endministrator"', () => {
    const text = simulateTool(context, { rot: ENDMIN_CORE }, showcase);
    expect(text).toMatch(/slot 04 Endministrator: from the Enka showcase of UID 123456789/);
    expect(text).toContain('not on the showcase: Lifeng, Pogranichnik\n');
    expect(text).not.toMatch(/not on the showcase:.*Endministrator/);
  });

  it('damage reads him too', () => {
    const text = damageTool(context, { operator: 'Endministrator' }, showcase);
    expect(text).toContain('from the Enka showcase of UID 123456789');
    expect(text).not.toContain('Not on the showcase');
  });
});
