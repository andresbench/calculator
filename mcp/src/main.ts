/**
 * Entry point: `node dist/server.mjs [--http] [options]`.
 *
 * stdio (default) serves one client on this machine: Claude Code, Claude
 * Desktop, Cursor. `--http` serves stateless Streamable HTTP at `/mcp` for
 * hosting behind nginx: no sessions, every POST is a fresh server, a
 * capped body, calls in worker threads with a time limit.
 *
 * The same file is also the worker thread's script: a single-file deploy.
 */

import { createServer as createHttpServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { isMainThread, parentPort, workerData } from 'node:worker_threads';

import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';

import { DataStore, defaultBundlePath, fileSource, SITE_BUNDLE, urlSource, type RawData } from './data.js';
import { Enka, ENKA_PROXY } from './enka.js';
import { InlineRunner, Limiter, WorkerPool, workerMain, type Runner } from './runner.js';
import { createServer, VERSION } from './server.js';

/** The request body cap for HTTP: a 20 KB rotation fits with room for JSON escaping. */
export const MAX_BODY = 64 * 1024;

interface Options {
  http: boolean;
  host: string;
  port: number;
  bundle: string | null;
  workers: number | null;
  timeout: number;
  concurrency: number;
  queue: number;
  enkaUrl: string;
  refreshMinutes: number;
}

const HELP = `andresbench-mcp ${VERSION} — MCP server for the Andre's Bench Endfield engine

Usage: node dist/server.mjs [options]

  (no flag)              stdio transport, for a local client (Claude Code, Claude Desktop, Cursor)
  --http                 stateless Streamable HTTP at /mcp (and GET /health: JSON with version, bundle schema and date)
  --host <addr>          HTTP bind address (default 127.0.0.1)
  --port <n>             HTTP port (default 8787; 0 picks a free one)
  --bundle <path|url>    bundle.json to use (default: ../app/public/data/bundle.json if present,
                         else ${SITE_BUNDLE}); bundle.ru.json is read next to it
  --refresh-minutes <n>  re-check the bundle this often (default 60; 0 = never)
  --workers <n>          worker threads with a time limit (default: 2 with --http, 0 = inline with stdio)
  --concurrency <n>      calls computed at once (default: the worker count, or 1 inline)
  --queue <n>            calls allowed to wait (default 8); more are refused as busy
  --timeout <s>          time limit per call in a worker (default 15)
  --enka-url <url>       Enka showcase endpoint prefix (default ${ENKA_PROXY})
  --help                 this text
`;

function parseArgs(argv: string[]): Options {
  const options: Options = {
    http: false,
    host: '127.0.0.1',
    port: 8787,
    bundle: null,
    workers: null,
    timeout: 15,
    concurrency: 0,
    queue: 8,
    enkaUrl: ENKA_PROXY,
    refreshMinutes: 60,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]!;
    const value = (): string => {
      const next = argv[(index += 1)];
      if (next === undefined) throw new Error(`${arg} needs a value`);
      return next;
    };
    const number = (): number => {
      const parsed = Number(value());
      if (!Number.isFinite(parsed) || parsed < 0) throw new Error(`${arg} needs a non-negative number`);
      return parsed;
    };
    switch (arg) {
      case '--http': options.http = true; break;
      case '--host': options.host = value(); break;
      case '--port': options.port = number(); break;
      case '--bundle': options.bundle = value(); break;
      case '--workers': options.workers = number(); break;
      case '--timeout': options.timeout = number(); break;
      case '--concurrency': options.concurrency = number(); break;
      case '--queue': options.queue = number(); break;
      case '--enka-url': options.enkaUrl = value(); break;
      case '--refresh-minutes': options.refreshMinutes = number(); break;
      case '--help': case '-h':
        process.stdout.write(HELP);
        process.exit(0);
      default:
        throw new Error(`unknown option ${arg} (see --help)`);
    }
  }
  return options;
}

const log = (line: string): void => {
  process.stderr.write(`andresbench-mcp: ${line}\n`);
};

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const where = options.bundle ?? defaultBundlePath() ?? SITE_BUNDLE;
  const store = new DataStore(/^https?:\/\//.test(where) ? urlSource(where) : fileSource(where));
  const data = await store.load();
  log(`bundle ${data.generatedAt} (schema ${data.bundle.schema}) from ${where}`);
  if (options.refreshMinutes > 0) store.every(options.refreshMinutes * 60_000, log);

  const workers = options.workers ?? (options.http ? 2 : 0);
  let runner: Runner;
  if (workers > 0) {
    const pool = new WorkerPool(new URL(import.meta.url), workers, store.rawData, options.timeout * 1000);
    store.onChange((raw) => pool.update(raw));
    runner = pool;
  } else {
    runner = new InlineRunner(() => store.data);
  }
  const limiter = new Limiter(options.concurrency || Math.max(1, workers), options.queue);
  const deps = { runner, limiter, enka: new Enka(options.enkaUrl), log };

  if (!options.http) {
    const server = createServer(deps);
    await server.connect(new StdioServerTransport());
    log('ready on stdio');
    return;
  }

  const health = (): unknown => ({ status: 'ok', version: VERSION, schema: store.data.bundle.schema, generatedAt: store.data.generatedAt });
  const http = createHttpServer((req, res) => {
    void handle(req, res, deps, health).catch((error: unknown) => {
      log(`http error: ${(error as Error).message}`);
      if (!res.headersSent) jsonError(res, 500, -32603, 'Internal error');
    });
  });
  // Slow clients must not hold a worker-less connection forever.
  http.requestTimeout = 30_000;
  http.headersTimeout = 10_000;
  http.listen(options.port, options.host, () => {
    const address = http.address();
    const port = typeof address === 'object' && address ? address.port : options.port;
    log(`listening on http://${options.host}:${port}/mcp`);
  });
  const stop = (): void => {
    http.close();
    store.stop();
    void runner.close().then(() => process.exit(0));
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}

function jsonError(res: ServerResponse, status: number, code: number, message: string): void {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ jsonrpc: '2.0', error: { code, message }, id: null }));
}

async function readBody(req: IncomingMessage): Promise<string | null> {
  const declared = Number(req.headers['content-length'] ?? 0);
  if (declared > MAX_BODY) return null;
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function handle(
  req: IncomingMessage,
  res: ServerResponse,
  deps: Parameters<typeof createServer>[0],
  health: () => unknown,
): Promise<void> {
  const path = new URL(req.url ?? '/', 'http://localhost').pathname;
  if (path === '/health' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(`${JSON.stringify(health())}\n`);
    return;
  }
  if (path !== '/mcp') {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('not found\n');
    return;
  }
  if (req.method !== 'POST') {
    // Stateless: no server-initiated stream (GET) and no session to end (DELETE).
    res.setHeader('Allow', 'POST');
    jsonError(res, 405, -32000, 'Method not allowed: this server is stateless, POST only.');
    return;
  }
  const text = await readBody(req);
  if (text === null) {
    jsonError(res, 413, -32600, `Request body over ${MAX_BODY / 1024} KB.`);
    req.resume();
    return;
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    jsonError(res, 400, -32700, 'Parse error: the body is not JSON.');
    return;
  }
  // MCP dropped JSON-RPC batching (2025-06-18): one message per request. A batch
  // would also be many calls for one request, past the rate limit's eye.
  if (Array.isArray(body)) {
    jsonError(res, 400, -32600, 'Invalid Request: JSON-RPC batches are not supported; send one message per request.');
    return;
  }
  const server = createServer(deps);
  const transport = new StreamableHTTPServerTransport({ enableJsonResponse: true }) // no sessionIdGenerator: stateless;
  res.on('close', () => {
    void transport.close();
    void server.close();
  });
  await server.connect(transport);
  await transport.handleRequest(req, res, body);
}

if (isMainThread) {
  main().catch((error: unknown) => {
    log((error as Error).message);
    process.exit(1);
  });
} else if ((workerData as { role?: string } | null)?.role === 'andresbench-mcp-worker' && parentPort) {
  workerMain(parentPort, (workerData as { raw: RawData }).raw);
}
