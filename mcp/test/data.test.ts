/** The bundle source: conditional re-reads, a broken deploy refused, no roster ever. */

import { readFileSync } from 'node:fs';

import { expect, it } from 'vitest';

import { DataStore, urlSource } from '../src/data.js';

import { BUNDLE_PATH, describeWithData } from './support.js';

describeWithData('bundle source', () => {
  it('re-reads by ETag, keeps the old data on a bad bundle, drops a roster', async () => {
    const good = JSON.parse(readFileSync(BUNDLE_PATH, 'utf8')) as Record<string, unknown>;
    const withRoster = JSON.stringify({ ...good, roster: { operators: {}, defaults: {} } });
    const seen: Array<string | null> = [];
    let answer: 'first' | 'same' | 'broken' = 'first';
    const fake = (async (url: string, init?: RequestInit) => {
      if (url.endsWith('bundle.ru.json')) return new Response('', { status: 404 });
      seen.push(new Headers(init?.headers).get('if-none-match'));
      if (answer === 'same') return new Response(null, { status: 304 });
      if (answer === 'broken') return new Response(JSON.stringify({ ...good, schema: 1 }), { status: 200, headers: { etag: '"v2"' } });
      return new Response(withRoster, { status: 200, headers: { etag: '"v1"' } });
    }) as typeof fetch;
    const store = new DataStore(urlSource('https://site.test/data/bundle.json', fake));
    const first = await store.load();
    expect(first.bundle.roster).toBeUndefined();
    answer = 'same';
    expect(await store.refresh()).toBe(false);
    expect(seen).toEqual([null, '"v1"']);
    answer = 'broken';
    const log: string[] = [];
    expect(await store.refresh((line) => log.push(line))).toBe(false);
    expect(store.data).toBe(first);
    expect(log.join('\n')).toMatch(/refresh failed, keeping/);
  });
});
