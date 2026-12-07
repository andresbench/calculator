/**
 * A rotation written with official Russian names simulates here and opens on
 * the site. The server parses with the site's own alias map (`buildAliases`
 * over the bundle, where `export.py` merges `locale_ru.json`), and the links
 * it prints are decoded and imported by the site's own code.
 */

import { expect, it } from 'vitest';

import { draftsFromText } from '../../engine/src/index.js';
import { rotationFromHash } from '../../app/src/share.js';
import { simulateTool } from '../src/tools.js';

import { describeWithData } from './support.js';

const ROT = 'team: Чэнь Цяньюй, Кей\nЧэнь Цяньюй: BS\nКей: BS\n';

describeWithData('official Russian names', (context) => {
  it('the bundle aliases resolve them: the very map the site parses with', () => {
    expect(context.data.aliases.get('чэньцяньюй')).toBe('Chen Qianyu');
    expect(context.data.aliases.get('кей')).toBe('Kay');
  });

  it('a rotation with them simulates, and both its links import on the site', async () => {
    const text = simulateTool(context, { rot: ROT }, null);
    expect(text).not.toContain('Parse warnings');
    expect(text).toMatch(/slot 01 Chen Qianyu:/);
    expect(text).toMatch(/slot 02 Kay:/);

    const compact = text.match(/https:\/\/andresbench\.moe\/(#track\?rot=[A-Za-z0-9_-]+)/)?.[1];
    const readable = text.match(/Readable form: https:\/\/andresbench\.moe\/(#track\?text=\S+)/)?.[1];
    expect(compact).toBeDefined();
    expect(readable).toBeDefined();
    for (const hash of [compact!, readable!]) {
      const opened = await rotationFromHash(hash);
      const { drafts, problems } = draftsFromText(context.data.bundle, opened, 'link');
      expect(problems, hash).toEqual([]);
      expect(drafts).toHaveLength(1);
      expect(drafts[0]!.team.slice(0, 2)).toEqual(['Chen Qianyu', 'Kay']);
    }
  });
});
