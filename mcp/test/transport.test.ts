/**
 * The bundled server end to end: `dist/server.mjs` over stdio and over HTTP,
 * with worker threads, the body cap, the time limit, a showcase from a
 * stand-in Enka, and a log that never carries arguments.
 */

import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterAll, beforeAll, expect, it } from 'vitest';

import { Enka } from '../src/enka.js';
import { Limiter, type Outcome, type Runner } from '../src/runner.js';
import { createServer as createMcpServer, VERSION } from '../src/server.js';

import { BUNDLE_PATH, data, describeWithData, ENDMIN_CORE, showcasePayload } from './support.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SERVER = fileURLToPath(new URL('../dist/server.mjs', import.meta.url));

interface Running {
  child: ChildProcess;
  url: string;
  log: () => string;
}

function start(args: string[]): Promise<Running> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [SERVER, '--http', '--port', '0', '--bundle', BUNDLE_PATH, '--refresh-minutes', '0', ...args]);
    let log = '';
    child.stderr!.on('data', (chunk: Buffer) => {
      log += chunk.toString();
      const match = /listening on (http:\/\/[^\s]+)/.exec(log);
      if (match) resolve({ child, url: match[1]!, log: () => log });
    });
    child.on('exit', (code) => reject(new Error(`server exited with ${code}: ${log}`)));
  });
}

async function connect(url: string): Promise<Client> {
  const client = new Client({ name: 'test', version: '0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(url)));
  return client;
}

const text = (result: Awaited<ReturnType<Client['callTool']>>): string =>
  (result.content as Array<{ type: string; text: string }>).map((part) => part.text).join('');

describeWithData('transport', () => {
  let enka: Server;
  let enkaUrl: string;
  let enkaCalls = 0;
  const running: Running[] = [];

  beforeAll(async () => {
    execFileSync(process.execPath, ['build.mjs'], { cwd: ROOT, stdio: 'ignore' });
    enka = createServer((req, res) => {
      enkaCalls += 1;
      res.writeHead(req.url === '/api/ef/uid/987654321' ? 200 : 404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(showcasePayload(['Chen Qianyu', 'Lifeng'])));
    });
    await new Promise<void>((resolve) => enka.listen(0, '127.0.0.1', resolve));
    enkaUrl = `http://127.0.0.1:${(enka.address() as AddressInfo).port}/api/ef/uid/`;
  });

  afterAll(() => {
    for (const server of running) server.child.kill();
    enka.close();
  });

  it('serves the tools over stateless HTTP from worker threads', async () => {
    const server = await start(['--workers', '1', '--enka-url', enkaUrl]);
    running.push(server);
    const client = await connect(server.url);
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual(['damage', 'notation', 'operator', 'optimize', 'search', 'simulate']);
    const simulate = tools.find((tool) => tool.name === 'simulate')!;
    expect(Object.keys(simulate.inputSchema.properties ?? {}).sort()).toEqual(['builds', 'dummy', 'enemy', 'rot', 'strict', 'uid']);

    const result = await client.callTool({ name: 'simulate', arguments: { rot: ENDMIN_CORE, uid: '987654321' } });
    expect(result.isError).toBeFalsy();
    expect(text(result)).toMatch(/Damage [\d,]+ · DPS/);
    expect(text(result)).toContain('from the Enka showcase of UID 987654321');
    expect(enkaCalls).toBe(1);

    const bad = await client.callTool({ name: 'operator', arguments: { name: 'Nobody Atall' } });
    expect(bad.isError).toBe(true);
    expect(text(bad)).toMatch(/Unknown operator/);

    const invalid = await client.callTool({ name: 'simulate', arguments: { rot: 'x', dummy: 'Huge' } });
    expect(invalid.isError).toBe(true);
    await client.close();

    // The log: tool, time, status. No rotation, no UID.
    expect(server.log()).toMatch(/tool=simulate ms=\d+ ok/);
    expect(server.log()).toMatch(/tool=operator ms=\d+ input-error/);
    expect(server.log()).not.toContain('987654321');
    expect(server.log()).not.toContain('Lifeng: BS');
    expect(server.log()).not.toContain('Nobody');
  });

  it('refuses a big body, GET, and unknown paths', async () => {
    const server = running[0]!;
    const big = await fetch(server.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'simulate', arguments: { rot: 'x'.repeat(70_000) } } }),
    });
    expect(big.status).toBe(413);
    // Every refusal is a JSON-RPC error a client can show, not a bare status.
    expect(((await big.json()) as { error: { code: number } }).error.code).toBe(-32600);
    const get = await fetch(server.url);
    expect(get.status).toBe(405);
    expect(get.headers.get('allow')).toBe('POST');
    expect(((await get.json()) as { jsonrpc: string; error: { message: string } }).error.message).toMatch(/POST only/);
    expect((await fetch(server.url.replace('/mcp', '/other'))).status).toBe(404);
  });

  it('refuses a JSON-RPC batch with a JSON-RPC error', async () => {
    const server = running[0]!;
    const call = { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'notation', arguments: {} } };
    const response = await fetch(server.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify([call, { ...call, id: 2 }]),
    });
    expect(response.status).toBe(400);
    expect(response.headers.get('content-type')).toMatch(/application\/json/);
    const body = (await response.json()) as { jsonrpc: string; error: { code: number; message: string }; id: unknown };
    expect(body).toMatchObject({ jsonrpc: '2.0', id: null, error: { code: -32600 } });
    expect(body.error.message).toMatch(/batches are not supported/);
    expect(server.log()).not.toMatch(/tool=notation/);
  });

  it('/health says what is loaded: version, bundle schema and date', async () => {
    const server = running[0]!;
    const response = await fetch(server.url.replace('/mcp', '/health'));
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toMatch(/application\/json/);
    expect(await response.json()).toEqual({ status: 'ok', version: VERSION, schema: data!.bundle.schema, generatedAt: data!.generatedAt });
  });

  it('stops a call that overruns the time limit and keeps serving', async () => {
    const server = await start(['--workers', '1', '--timeout', '0.001']);
    running.push(server);
    const client = await connect(server.url);
    const result = await client.callTool({ name: 'simulate', arguments: { rot: ENDMIN_CORE } });
    expect(result.isError).toBe(true);
    expect(text(result)).toMatch(/took longer than/);
    expect(server.log()).toMatch(/tool=simulate ms=\d+ timeout/);
    expect((await fetch(server.url.replace('/mcp', '/health'))).status).toBe(200);
    await client.close();
  });

  it('answers a call past the queue with a tool error the client can show', async () => {
    // One running, none may wait: the second call is refused while the first is held.
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const runner: Runner = {
      async run(): Promise<Outcome> {
        await held;
        return { ok: true, text: 'done' };
      },
      async close() {},
    };
    const server = createMcpServer({ runner, limiter: new Limiter(1, 0), enka: new Enka(), log: () => {} });
    const [serverSide, clientSide] = InMemoryTransport.createLinkedPair();
    await server.connect(serverSide);
    const client = new Client({ name: 'test', version: '0' });
    await client.connect(clientSide);
    const first = client.callTool({ name: 'notation', arguments: {} });
    await new Promise((resolve) => setTimeout(resolve, 50));
    const second = await client.callTool({ name: 'notation', arguments: {} });
    expect(second.isError).toBe(true);
    expect(text(second)).toMatch(/busy; try again/);
    release();
    expect(text(await first)).toBe('done');
    await client.close();
  });

  it('serves stdio', async () => {
    const client = new Client({ name: 'test', version: '0' });
    await client.connect(new StdioClientTransport({ command: process.execPath, args: [SERVER, '--bundle', BUNDLE_PATH, '--refresh-minutes', '0'], stderr: 'ignore' }));
    const result = await client.callTool({ name: 'notation', arguments: {} });
    expect(text(result)).toContain('order, not time');
    const search = await client.callTool({ name: 'search', arguments: { query: 'Chen', kind: 'operator' } });
    expect(text(search)).toContain('key `Chen Qianyu`');
    await client.close();
  });
});
