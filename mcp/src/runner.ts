/**
 * Where a tool call's computation runs, and how much of it at once.
 *
 * The engine is synchronous: a long simulation cannot be interrupted on the
 * thread that runs it. So the public HTTP mode runs calls in worker threads
 * (`WorkerPool`) and terminates one that overruns its time limit; stdio, one
 * client on its own machine, runs them inline. Both admit only so many calls
 * at once and queue a few more; past that a call is refused as busy rather
 * than piling up on a one-CPU server.
 */

import { Worker } from 'node:worker_threads';

import type { ShowcasePayload } from '../../engine/src/index.js';

import { readShowcaseFor } from './builds.js';
import { dataFrom, type Data, type RawData } from './data.js';
import { InputError } from './names.js';
import { optimizeTool, type OptimizeArgs } from './optimize.js';
import { contextFor, damageTool, notationTool, operatorTool, searchTool, simulateTool, type DamageArgs, type SimulateArgs } from './tools.js';

export type ToolName = 'notation' | 'search' | 'operator' | 'simulate' | 'damage' | 'optimize';

export interface Job {
  tool: ToolName;
  args: Record<string, unknown>;
  /** The showcase fetched for this call, when it gave a UID. */
  showcase: { uid: string; payload: ShowcasePayload } | null;
}

export type Outcome = { ok: true; text: string } | { ok: false; error: string; input: boolean };

/** Runs one job on loaded data. Input errors come back as text for the caller; anything else is a bug. */
export function execute(data: Data, job: Job): Outcome {
  const context = contextFor(data);
  try {
    const showcase = job.showcase ? readShowcaseFor(data.bundle, job.showcase.uid, job.showcase.payload) : null;
    switch (job.tool) {
      case 'notation':
        return { ok: true, text: notationTool(context) };
      case 'search':
        return { ok: true, text: searchTool(context, job.args as Parameters<typeof searchTool>[1]) };
      case 'operator':
        return { ok: true, text: operatorTool(context, job.args as Parameters<typeof operatorTool>[1]) };
      case 'simulate':
        return { ok: true, text: simulateTool(context, job.args as unknown as SimulateArgs, showcase) };
      case 'damage':
        return { ok: true, text: damageTool(context, job.args as unknown as DamageArgs, showcase) };
      case 'optimize':
        return { ok: true, text: optimizeTool(context, job.args as unknown as OptimizeArgs, showcase) };
    }
  } catch (error) {
    if (error instanceof InputError) return { ok: false, error: error.message, input: true };
    return { ok: false, error: `internal error: ${(error as Error).message ?? String(error)}`, input: false };
  }
}

export class BusyError extends Error {}
export class TimeoutError extends Error {}

/** At most `concurrency` running, at most `queue` waiting. */
export class Limiter {
  private running = 0;
  private readonly waiting: Array<() => void> = [];

  constructor(
    private readonly concurrency: number,
    private readonly queue: number,
  ) {}

  async run<T>(task: () => Promise<T>): Promise<T> {
    if (this.running >= this.concurrency) {
      if (this.waiting.length >= this.queue) throw new BusyError('The server is busy; try again in a few seconds.');
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    }
    this.running += 1;
    try {
      return await task();
    } finally {
      this.running -= 1;
      this.waiting.shift()?.();
    }
  }
}

export interface Runner {
  run(job: Job): Promise<Outcome>;
  close(): Promise<void>;
}

/** In this thread. No time limit can interrupt it, so the limit is only measured. */
export class InlineRunner implements Runner {
  constructor(private readonly data: () => Data) {}

  async run(job: Job): Promise<Outcome> {
    return execute(this.data(), job);
  }

  async close(): Promise<void> {}
}

interface Slot {
  worker: Worker;
  busy: boolean;
}

/**
 * Worker threads that hold the bundle and run jobs. A job over `timeoutMs`
 * terminates its worker, and a fresh one takes the slot.
 */
export class WorkerPool implements Runner {
  private readonly slots: Slot[] = [];
  private readonly waiting: Array<(slot: Slot) => void> = [];
  private raw: RawData;
  private next = 0;

  constructor(
    private readonly script: URL,
    size: number,
    raw: RawData,
    private readonly timeoutMs: number,
  ) {
    this.raw = raw;
    for (let index = 0; index < size; index += 1) this.slots.push({ worker: this.spawn(), busy: false });
  }

  /** New data: every worker re-reads it before its next job (messages are ordered). */
  update(raw: RawData): void {
    this.raw = raw;
    for (const slot of this.slots) slot.worker.postMessage({ type: 'data', raw });
  }

  async run(job: Job): Promise<Outcome> {
    const slot = await this.acquire();
    const id = (this.next += 1);
    try {
      return await new Promise<Outcome>((resolve, reject) => {
        const timer = setTimeout(() => {
          slot.worker.removeAllListeners('message');
          slot.worker.removeAllListeners('error');
          void slot.worker.terminate();
          slot.worker = this.spawn();
          reject(new TimeoutError(`The computation took longer than ${(this.timeoutMs / 1000).toFixed(0)} s and was stopped; try a shorter rotation.`));
        }, this.timeoutMs);
        const onMessage = (message: { id: number; outcome: Outcome }): void => {
          if (message.id !== id) return;
          clearTimeout(timer);
          slot.worker.off('message', onMessage);
          slot.worker.off('error', onError);
          resolve(message.outcome);
        };
        const onError = (error: Error): void => {
          clearTimeout(timer);
          slot.worker.off('message', onMessage);
          slot.worker = this.spawn();
          reject(error);
        };
        slot.worker.on('message', onMessage);
        slot.worker.once('error', onError);
        slot.worker.postMessage({ type: 'job', id, job });
      });
    } finally {
      this.release(slot);
    }
  }

  async close(): Promise<void> {
    await Promise.all(this.slots.map((slot) => slot.worker.terminate()));
  }

  private spawn(): Worker {
    const worker = new Worker(this.script, { workerData: { role: 'andresbench-mcp-worker', raw: this.raw } });
    // An idle worker's crash must not take the process down; the next job on it times out and replaces it.
    worker.on('error', () => {});
    worker.unref();
    return worker;
  }

  private acquire(): Promise<Slot> {
    const free = this.slots.find((slot) => !slot.busy);
    if (free) {
      free.busy = true;
      return Promise.resolve(free);
    }
    return new Promise((resolve) => this.waiting.push(resolve));
  }

  private release(slot: Slot): void {
    const next = this.waiting.shift();
    if (next) next(slot);
    else slot.busy = false;
  }
}

/** The worker side: hold the data, answer jobs. Started by `main.ts` in a worker thread. */
export function workerMain(port: import('node:worker_threads').MessagePort, initial: RawData): void {
  let data = dataFrom(initial);
  port.on('message', (message: { type: 'data'; raw: RawData } | { type: 'job'; id: number; job: Job }) => {
    if (message.type === 'data') {
      try {
        data = dataFrom(message.raw);
      } catch {
        // The main thread checked it already; keep the old data if not.
      }
      return;
    }
    port.postMessage({ id: message.id, outcome: execute(data, message.job) });
  });
}
