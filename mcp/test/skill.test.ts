/** The installable skill: reference files from the bundle, SKILL.md's example, the archives. */

import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';

import { expect, it } from 'vitest';

import { parseRot } from '../../engine/src/index.js';
import { textLink } from '../src/share.js';
import { referenceFiles, REFERENCE_FILES, SKILL_NAME, skillArchives, skillOperators, zip } from '../src/skill.js';
import { describeWithData } from './support.js';

const SKILL_DIR = fileURLToPath(new URL(`../../skills/${SKILL_NAME}/`, import.meta.url));
const SKILL_MD = readFileSync(`${SKILL_DIR}SKILL.md`, 'utf8');

/** Files in a ZIP, read through its central directory: name → content. */
function unzip(archive: Buffer): Map<string, string> {
  const end = archive.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = archive.readUInt16LE(end + 10);
  let at = archive.readUInt32LE(end + 16);
  const out = new Map<string, string>();
  for (let index = 0; index < count; index += 1) {
    expect(archive.readUInt32LE(at)).toBe(0x02014b50);
    const method = archive.readUInt16LE(at + 10);
    const size = archive.readUInt32LE(at + 20);
    const nameLength = archive.readUInt16LE(at + 28);
    const extra = archive.readUInt16LE(at + 30);
    const comment = archive.readUInt16LE(at + 32);
    const offset = archive.readUInt32LE(at + 42);
    const name = archive.subarray(at + 46, at + 46 + nameLength).toString('utf8');
    const local = offset + 30 + archive.readUInt16LE(offset + 26) + archive.readUInt16LE(offset + 28);
    const data = archive.subarray(local, local + size);
    out.set(name, (method === 8 ? inflateRawSync(data) : data).toString('utf8'));
    at += 46 + nameLength + extra + comment;
  }
  return out;
}

/** The fenced `.rot` block of the worked example, and the link after it. */
function workedExample(): { rot: string; link: string } {
  const section = SKILL_MD.slice(SKILL_MD.indexOf('## Worked example'));
  const rot = /```\n([\s\S]*?)```/.exec(section)![1]!;
  const link = /^https:\/\/andresbench\.moe\/#track\?text=\S+$/m.exec(section)![0];
  return { rot, link };
}

it('SKILL.md has the frontmatter Agent Skills clients require', () => {
  const front = /^---\nname: (.+)\ndescription: (.+)\n---\n/.exec(SKILL_MD);
  expect(front).not.toBeNull();
  expect(front![1]).toBe(SKILL_NAME);
  expect(front![1]).toMatch(/^[a-z0-9-]{1,64}$/);
  // claude.ai refuses a description over 200 characters (the specification allows 1024).
  expect(front![2]!.length).toBeLessThanOrEqual(200);
  for (const path of REFERENCE_FILES) expect(SKILL_MD).toContain(path);
});

it('the zip writer makes an archive its own reader and the format agree on', () => {
  const files = { 'a.txt': 'hello', 'dir/': '', 'dir/b.md': 'é'.repeat(1000) };
  const back = unzip(zip(files));
  expect(Object.fromEntries(back)).toEqual(files);
  // Same input, same bytes: no clock in the archive.
  expect(zip(files).equals(zip(files))).toBe(true);
});

describeWithData('the skill reference', ({ data }) => {
  const files = referenceFiles(data);
  const operators = files['reference/operators.md'];

  it('has every released operator, and every unreleased one marked', () => {
    for (const operator of skillOperators(data.bundle)) {
      const head = new RegExp(`^## ${operator.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} — .*${operator.upcoming ? 'NOT RELEASED YET' : ''}`, 'm');
      expect(operators).toMatch(head);
    }
    const released = Object.values(data.bundle.operators).filter((operator) => !operator.upcoming).map((operator) => operator.name);
    for (const name of new Set(released)) expect(operators).toContain(`## ${name} — `);
  });

  it("parses every operator's name, aliases and actions as written there", () => {
    const entries = operators.split(/^## /m).slice(1);
    expect(entries.length).toBe(skillOperators(data.bundle).length);
    for (const entry of entries) {
      if (entry.includes('No skills in the data yet')) {
        expect(entry).toContain('NOT RELEASED YET');
        continue;
      }
      const write = /^Write `([^`]+)`(?: \(also: ([^)]+)\))?\. Actions: (.+)$/m.exec(entry);
      expect(write, entry.slice(0, 80)).not.toBeNull();
      const [, name, also, actions] = write!;
      const key = data.aliases.get(name!.replace(/[\s_'-]+/g, '').toLowerCase());
      expect(key, name).toBeDefined();
      const rot = [`team: ${name}`, ...actions!.split(' ').map((token) => `${name}: ${token}`)].join('\n');
      const rotation = parseRot(rot, data.aliases);
      expect(rotation.warnings, `${name}: ${rot}`).toEqual([]);
      expect(rotation.steps.length).toBe(actions!.split(' ').length);
      for (const alias of also?.split(', ') ?? []) {
        expect(parseRot(`team: ${alias}\n${alias}: BS`, data.aliases).warnings, alias).toEqual([]);
      }
    }
  });

  it("names Pogranichnik's own battle skill as a source of Breach for his combo", () => {
    expect(operators).toMatch(/^## Pogranichnik[\s\S]*?Breach ← Pogranichnik's own BS/m);
  });

  it("says how Mimino's device is planted and set off", () => {
    expect(operators).toMatch(/^## Mimino[\s\S]*?`BS1` sticks the Portable Defender on the enemy[\s\S]*?Lift\/Knock Down\/Solidification\/Immobilization applied AFTER/m);
  });

  it('stays small enough to read whole', () => {
    expect(Buffer.byteLength(operators)).toBeLessThan(50 * 1024);
  });

  it('the committed reference matches the bundle (cd mcp && npm run skill)', () => {
    for (const [path, text] of Object.entries(files)) {
      const committed = `${SKILL_DIR}${path}`;
      expect(existsSync(committed), path).toBe(true);
      expect(readFileSync(committed, 'utf8'), `${path} is stale: cd mcp && npm run skill`).toBe(text);
    }
  });

  it('the worked example in SKILL.md parses with no warnings, and its link opens the same rotation', () => {
    const { rot, link } = workedExample();
    const rotation = parseRot(rot, data.aliases);
    expect(rotation.warnings).toEqual([]);
    expect(rotation.steps.length).toBeGreaterThan(8);
    expect(link).toBe(textLink(rot));
    // What the site does with the fragment (app/src/share.ts, rotTextFromHash).
    const opened = new URLSearchParams(link.slice(link.indexOf('?') + 1)).get('text')!.replace(/\|/g, '\n');
    expect(parseRot(opened, data.aliases).steps.map((step) => `${step.actor} ${step.kind}`)).toEqual(
      rotation.steps.map((step) => `${step.actor} ${step.kind}`),
    );
  });

  it('packs both archives: SKILL.md at the root for Gemini, under the skill folder for Claude', () => {
    const { flat, folder } = skillArchives(data, SKILL_MD);
    const top = unzip(flat);
    expect([...top.keys()].sort()).toEqual(['SKILL.md', 'reference/', ...REFERENCE_FILES].sort());
    expect(top.get('SKILL.md')).toBe(SKILL_MD);
    expect(top.get('reference/operators.md')).toBe(operators);
    const nested = unzip(folder);
    expect([...nested.keys()].sort()).toEqual(
      [`${SKILL_NAME}/`, `${SKILL_NAME}/SKILL.md`, `${SKILL_NAME}/reference/`, ...REFERENCE_FILES.map((path) => `${SKILL_NAME}/${path}`)].sort(),
    );
    expect([...nested.keys()].every((name) => name.startsWith(`${SKILL_NAME}/`))).toBe(true);
  });
});
