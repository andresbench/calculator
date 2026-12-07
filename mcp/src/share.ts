/**
 * Links that open a rotation on the site's track.
 *
 * Two forms, both read by `app/src/share.ts`:
 *
 * * `#track?rot=<deflate-raw, base64url, no padding>` — what the site's own
 *   "copy link" writes (`encodeRot`). Node's zlib makes the same raw DEFLATE
 *   stream the browser's `CompressionStream('deflate-raw')` reads.
 * * `#track?text=<the .rot text>` — readable: URL-encoded, lines joined by
 *   `|`, spaces as `+` (`rotTextFromHash`). `|` means nothing in `.rot`, so a
 *   text that has one cannot take this form. `! ~ * ' ( )` are encoded too,
 *   though a URL may carry them raw: chat autolinkers drop a trailing `!` or
 *   `~` (`CS2!`, `CS~`) from the link, and a raw `)` ends a markdown link.
 *
 * The fragment never reaches a server: the site promises that, and these
 * links keep it.
 */

import { deflateRawSync } from 'node:zlib';

import { SITE } from './data.js';

export function encodeRot(text: string): string {
  return deflateRawSync(Buffer.from(text, 'utf8')).toString('base64url');
}

export function rotLink(text: string, site: string = SITE): string {
  return `${site}#track?rot=${encodeRot(text)}`;
}

/** `encodeURIComponent` leaves `! ~ * ' ( )` raw; here they are percent-encoded, and `: ,` stay raw for reading. */
function readable(line: string): string {
  return encodeURIComponent(line)
    .replace(/[!~*'()]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%20/g, '+')
    .replace(/%3A/g, ':')
    .replace(/%2C/g, ',');
}

/**
 * The readable link, or `null` when the text has a `|`. Blank lines and
 * whole-line comments are left out to keep it short; a comment after a step
 * stays.
 */
export function textLink(text: string, site: string = SITE): string | null {
  if (text.includes('|')) return null;
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter((line) => line.trim() !== '' && !line.trimStart().startsWith('#'));
  return `${site}#track?text=${lines.map(readable).join('|')}`;
}
