/**
 * The official Russian names are in the bundle's aliases (`export.py` merges
 * `locale_ru.json`), so the site's parser reads a rotation written with them.
 * Fourteen of them were missing from `roster/aliases.yaml` before.
 */

import { expect, it } from 'vitest';

import { buildAliases, draftsFromText } from '../src/index.js';
import { describeWithBundle } from './support/bundle.js';

describeWithBundle('official Russian names', (bundle) => {
  it('resolve through buildAliases, the site parser map', () => {
    const aliases = buildAliases(bundle);
    expect(aliases.get('чэньцяньюй')).toBe('Chen Qianyu');
    expect(aliases.get('кей')).toBe('Kay');
    expect(aliases.get('лэватейн')).toBe('Laevatain');
    // The twins share one name; it means the default record, as "Endministrator" does.
    expect(aliases.get('эндминистратор')).toBe('Endministrator (female)');
  });

  it('a rotation written with them imports on the track', () => {
    const { drafts, problems } = draftsFromText(bundle, 'team: Чэнь Цяньюй, Кей, Лэватейн\nКей: BS\nЛэватейн: BS\n', 'x');
    expect(problems).toEqual([]);
    expect(drafts[0]?.team.slice(0, 3)).toEqual(['Chen Qianyu', 'Kay', 'Laevatain']);
  });
});
