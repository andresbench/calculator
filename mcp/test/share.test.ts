/**
 * The links must open on the site: decoded here by the site's own code
 * (`app/src/share.ts`), not by a copy of it.
 */

import { inflateRawSync } from 'node:zlib';

import { describe, expect, it } from 'vitest';

import { decodeRot, encodeRot as siteEncodeRot, rotationFromHash } from '../../app/src/share.js';
import { encodeRot, rotLink, textLink } from '../src/share.js';

import { ENDMIN_CORE } from './support.js';

const hashOf = (url: string): string => url.slice(url.indexOf('#'));

describe('share links', () => {
  const samples = [
    ENDMIN_CORE,
    'team: Rossi, Camille\nRossi: CS1 > CS2!   [perfect timing]\nCamille: BS?\n',
    // Russian names and a comment with characters a URL must escape: & # + % ?
    '# a & b # c + 50 % ?\nteam: Чэнь\nЧэнь: BS > CS~   [x & y = z]\n',
    // Characters a chat autolinker or a markdown link mishandles: the text ends in `CS2!`.
    "team: Rossi, Camille\nCamille: BS~   [it's (quick) *now*]\nRossi: CS1 > CS2!",
  ];

  it('rot= roundtrips through the site decoder', async () => {
    for (const text of samples) {
      expect(await decodeRot(encodeRot(text))).toBe(text);
      expect(await rotationFromHash(hashOf(rotLink(text)))).toBe(text);
      expect(inflateRawSync(Buffer.from(encodeRot(text), 'base64url')).toString('utf8')).toBe(text);
    }
  });

  it('rot= is base64url without padding, the same bytes as the site encoder', async () => {
    for (const text of samples) {
      const ours = encodeRot(text);
      expect(ours).toMatch(/^[A-Za-z0-9_-]+$/);
      // CompressionStream in Node is zlib too: the site's encoder writes the very same link.
      expect(ours).toBe(await siteEncodeRot(text));
    }
  });

  it('text= reads back to the same lines through the site decoder', async () => {
    for (const text of samples) {
      const link = textLink(text)!;
      expect(link).toMatch(/^https:\/\/andresbench\.moe\/#track\?text=/);
      const kept = text.split('\n').filter((line) => line.trim() !== '' && !line.trimStart().startsWith('#')).map((line) => line.trimEnd());
      expect(await rotationFromHash(hashOf(link))).toBe(kept.join('\n'));
    }
    expect(textLink('team: Chen\nChen: BS | CS\n')).toBeNull();
  });

  it('text= never leaves ! ~ * \' ( ) raw: a trailing ! or ~ would drop out of a chat link', () => {
    const link = textLink(samples[3]!)!;
    expect(link.slice(link.indexOf('text=') + 5)).not.toMatch(/[!~*'()]/);
    expect(link.endsWith('Rossi:+CS1+%3E+CS2%21')).toBe(true);
    expect(textLink('team: Rossi\nRossi: CS1 > CS2~')!.endsWith('CS2%7E')).toBe(true);
  });

  it('text= stays readable', () => {
    expect(textLink('team: Chen Qianyu, Lifeng\nChen Qianyu: BS > CS\n')).toBe(
      'https://andresbench.moe/#track?text=team:+Chen+Qianyu,+Lifeng|Chen+Qianyu:+BS+%3E+CS',
    );
  });
});
