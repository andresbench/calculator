/**
 * Where the server's game data comes from, and how it stays current.
 *
 * The bundle is the one the site serves: `--bundle <path>`, the vault's
 * `app/public/data/bundle.json` when the server runs from a checkout, or the
 * site's own copy fetched over HTTPS. Its Russian names (`bundle.ru.json`)
 * come from the same place and only feed name lookup; rotations parse with
 * the bundle's aliases, as on the site.
 *
 * A roster is never attached. `roster.json` next to a local bundle is one
 * player's private account; here every build is either given, read from an
 * Enka showcase for this call, or a starter stand-in.
 */

import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { assertBundle, buildAliases, SCHEMA, type Bundle } from '../../engine/src/index.js';

/** The site: links point here, and its bundle is the fallback source. */
export const SITE = 'https://andresbench.moe/';
export const SITE_BUNDLE = `${SITE}data/bundle.json`;
export const USER_AGENT = "AndresBench-MCP/0.1 (+https://andresbench.moe)";

export interface RuNames {
  operators: Record<string, string>;
  weapons: Record<string, string>;
  gear: Record<string, string>;
  sets: Record<string, string>;
  enemies: Record<string, string>;
  skills: Record<string, string>;
  talents: Record<string, string>;
  potentials: Record<string, string>;
  terms: Record<string, string>;
}

/** Everything a tool reads. Built once per bundle version, then shared. */
export interface Data {
  bundle: Bundle;
  ru: RuNames | null;
  /**
   * Normalised name → operator key, exactly the site's map (`buildAliases`):
   * keys, names, `aliases.yaml` and the official Russian names `export.py`
   * merges in. Rotations parse with it alone, so one the server accepts opens
   * on the site; other Russian spellings reach name lookup through `ru`.
   */
  aliases: Map<string, string>;
  /** Where it came from, for the server log and `notation`. */
  source: string;
  generatedAt: string;
}

/** The raw texts a `Data` is built from: what a worker thread receives. */
export interface RawData {
  bundle: string;
  ru: string | null;
  source: string;
}

const EMPTY_RU: RuNames = {
  operators: {},
  weapons: {},
  gear: {},
  sets: {},
  enemies: {},
  skills: {},
  talents: {},
  potentials: {},
  terms: {},
};

function readRu(text: string | null): RuNames | null {
  if (!text) return null;
  try {
    const payload = JSON.parse(text) as Partial<RuNames> & { schema?: number };
    if (payload.schema !== SCHEMA) return null;
    return { ...EMPTY_RU, ...payload };
  } catch {
    return null;
  }
}

/** Parses and checks the texts. Throws on a bundle of another schema. */
export function dataFrom(raw: RawData): Data {
  const payload: unknown = JSON.parse(raw.bundle);
  assertBundle(payload);
  // Never anyone's account, even if a file carried one.
  delete (payload as { roster?: unknown }).roster;
  const ru = readRu(raw.ru);
  // No names of our own on top: a rotation the site cannot parse must not
  // pass here either. Russian display names still resolve in `NameIndex`.
  const aliases = buildAliases(payload);
  return { bundle: payload, ru, aliases, source: raw.source, generatedAt: payload.generatedAt };
}

/** The engine's `.rot` name rule: case, spaces, hyphens and apostrophes do not matter. */
export function normaliseName(name: string): string {
  return name.replace(/[\s_'-]+/g, '').toLowerCase();
}

/** The vault's bundle, when the server runs from a checkout. */
export function defaultBundlePath(): string | null {
  // `src/data.ts` under tsx, `dist/server.mjs` when bundled: both are one level below `mcp/`.
  const here = dirname(fileURLToPath(import.meta.url));
  const path = resolve(here, '..', '..', 'app', 'public', 'data', 'bundle.json');
  return existsSync(path) ? path : null;
}

// ------------------------------------------------------------------ sources

/** A source that can say whether it changed since the last read. */
export interface Source {
  describe(): string;
  /** The texts, or `null` when nothing changed since the last successful read. */
  read(): Promise<RawData | null>;
}

export function fileSource(path: string): Source {
  const absolute = resolve(path);
  let stamp: string | null = null;
  return {
    describe: () => absolute,
    async read() {
      const ruPath = join(dirname(absolute), 'bundle.ru.json');
      const now = [absolute, ruPath].map((file) => (existsSync(file) ? `${statSync(file).mtimeMs}:${statSync(file).size}` : '-')).join('|');
      if (now === stamp) return null;
      const raw: RawData = {
        bundle: readFileSync(absolute, 'utf8'),
        ru: existsSync(ruPath) ? readFileSync(ruPath, 'utf8') : null,
        source: absolute,
      };
      stamp = now;
      return raw;
    },
  };
}

/**
 * The site's bundle over HTTPS. A re-read sends the ETag and Last-Modified
 * of the last copy, so an unchanged bundle costs a 304 and no parsing.
 */
export function urlSource(url: string, fetchImpl: typeof fetch = fetch): Source {
  let etag: string | null = null;
  let modified: string | null = null;
  const ruUrl = new URL('bundle.ru.json', url).toString();
  return {
    describe: () => url,
    async read() {
      const headers: Record<string, string> = { 'User-Agent': USER_AGENT };
      if (etag) headers['If-None-Match'] = etag;
      if (modified) headers['If-Modified-Since'] = modified;
      const response = await fetchImpl(url, { headers, signal: AbortSignal.timeout(60_000) });
      if (response.status === 304) return null;
      if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
      const bundle = await response.text();
      let ru: string | null = null;
      try {
        const answer = await fetchImpl(ruUrl, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(60_000) });
        if (answer.ok) ru = await answer.text();
      } catch {
        // Russian names are a convenience: English ones still resolve.
      }
      etag = response.headers.get('etag');
      modified = response.headers.get('last-modified');
      return { bundle, ru, source: url };
    },
  };
}

/**
 * Holds the current data and swaps it when the source changes. A new copy
 * that fails `assertBundle` is refused and the old one stays: a broken
 * deploy must not take the server down with it.
 */
export class DataStore {
  private current: Data | null = null;
  private raw: RawData | null = null;
  private timer: NodeJS.Timeout | null = null;
  private readonly listeners: Array<(raw: RawData) => void> = [];

  constructor(private readonly source: Source) {}

  async load(): Promise<Data> {
    const raw = await this.source.read();
    if (raw) this.install(raw);
    if (!this.current) throw new Error(`no bundle from ${this.source.describe()}`);
    return this.current;
  }

  get data(): Data {
    if (!this.current) throw new Error('the bundle is not loaded yet');
    return this.current;
  }

  get rawData(): RawData {
    if (!this.raw) throw new Error('the bundle is not loaded yet');
    return this.raw;
  }

  /** Called with the new texts whenever the data changes (worker threads re-read them). */
  onChange(listener: (raw: RawData) => void): void {
    this.listeners.push(listener);
  }

  /** Re-reads the source; true when the data changed. Errors keep the old data. */
  async refresh(log: (line: string) => void = () => {}): Promise<boolean> {
    try {
      const raw = await this.source.read();
      if (!raw) return false;
      this.install(raw);
      log(`bundle updated: ${this.current!.generatedAt}`);
      return true;
    } catch (error) {
      log(`bundle refresh failed, keeping ${this.current?.generatedAt ?? 'none'}: ${(error as Error).message}`);
      return false;
    }
  }

  every(ms: number, log: (line: string) => void): void {
    this.timer = setInterval(() => void this.refresh(log), ms);
    this.timer.unref();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private install(raw: RawData): void {
    const data = dataFrom(raw);
    this.current = data;
    this.raw = raw;
    for (const listener of this.listeners) listener(raw);
  }
}
