/**
 * An Enka.Network showcase, fetched for one call.
 *
 * The site fetches it in the browser through the project's proxy
 * (`enka.andresbench.moe`, an nginx proxy), and so does the server by
 * default: the proxy sends Enka the project's User-Agent and caches a UID
 * for 60 s. Reading the payload is the engine's (`readShowcase`); fetching
 * lives here, because the engine has no network.
 *
 * Repeats within a minute are answered from memory: an agent re-runs
 * `simulate` with the same UID while it fixes a rotation, and the proxy
 * limits each address to 12 requests a minute (this server is one address
 * for all its callers). So the upstream is also guarded here:
 *
 * * calls for one UID that overlap share one request;
 * * at most `CONCURRENT` requests are in flight, a few more wait, the rest
 *   are refused as busy;
 * * a failure is remembered for `FAILURE_TTL_MS`, so a wrong or private UID
 *   does not get hammered while an agent retries.
 *
 * Nothing else is kept, and the UID is never logged.
 */

import { uidFromSource, type ShowcasePayload } from '../../engine/src/index.js';

import { USER_AGENT } from './data.js';
import { InputError } from './names.js';
import { Limiter } from './runner.js';

export const ENKA_PROXY = 'https://enka.andresbench.moe/api/ef/uid/';

const TTL_MS = 60_000;
const FAILURE_TTL_MS = 10_000;
const MAX_CACHED = 64;
/** Requests to the proxy at once, and how many more may wait for a turn. */
const CONCURRENT = 2;
const WAITING = 16;

/** Adds a key, dropping the oldest when the map is full. */
function remember<T>(map: Map<string, T>, key: string, value: T): void {
  map.delete(key);
  if (map.size >= MAX_CACHED) map.delete(map.keys().next().value!);
  map.set(key, value);
}

export class Enka {
  private readonly cache = new Map<string, { at: number; payload: ShowcasePayload }>();
  private readonly failures = new Map<string, { at: number; message: string }>();
  private readonly inflight = new Map<string, Promise<ShowcasePayload>>();
  private readonly limiter = new Limiter(CONCURRENT, WAITING);

  constructor(
    private readonly base: string = ENKA_PROXY,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  /** The UID a caller gave (a number or a showcase link), or an `InputError`. */
  static uid(source: string): string {
    const parsed = uidFromSource(source);
    if ('uid' in parsed) return parsed.uid;
    throw new InputError(
      parsed.failure === 'account_link'
        ? 'That is an Enka account link; give the Endfield showcase UID (6-12 digits) or a link like https://enka.network/ef/<UID>/.'
        : `"${source}" is not an Endfield UID: give 6-12 digits or a link like https://enka.network/ef/<UID>/.`,
    );
  }

  async fetch(uid: string): Promise<ShowcasePayload> {
    const now = Date.now();
    const hit = this.cache.get(uid);
    if (hit && now - hit.at < TTL_MS) return hit.payload;
    const failed = this.failures.get(uid);
    if (failed && now - failed.at < FAILURE_TTL_MS) throw new InputError(failed.message);
    let pending = this.inflight.get(uid);
    if (!pending) {
      pending = this.load(uid).finally(() => this.inflight.delete(uid));
      this.inflight.set(uid, pending);
    }
    return pending;
  }

  /** One request through the limiter; its outcome, success or an upstream failure, is remembered. */
  private async load(uid: string): Promise<ShowcasePayload> {
    try {
      const payload = await this.limiter.run(() => this.request(uid));
      remember(this.cache, uid, { at: Date.now(), payload });
      return payload;
    } catch (error) {
      // Only what the upstream said: being busy here says nothing about the UID.
      if (error instanceof InputError) remember(this.failures, uid, { at: Date.now(), message: error.message });
      throw error;
    }
  }

  private async request(uid: string): Promise<ShowcasePayload> {
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.base}${uid}`, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(20_000),
      });
    } catch {
      throw new InputError('Could not reach the Enka showcase service; try again in a minute, or give builds explicitly.');
    }
    if (!response.ok) {
      const reason: Record<number, string> = {
        400: 'Enka rejected the UID',
        404: 'no such UID on Enka',
        424: 'Enka could not reach the game servers (maintenance?)',
        429: 'too many showcase requests; wait a minute',
        500: 'Enka had an error',
        503: 'Enka is unavailable',
      };
      throw new InputError(`Enka showcase for UID ${uid}: ${reason[response.status] ?? `HTTP ${response.status}`}. Builds can be given explicitly instead.`);
    }
    try {
      return (await response.json()) as ShowcasePayload;
    } catch {
      throw new InputError(`Enka showcase for UID ${uid}: the answer was not JSON.`);
    }
  }
}
