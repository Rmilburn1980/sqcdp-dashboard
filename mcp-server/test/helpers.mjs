import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { fileURLToPath } from 'node:url';
import { extract } from '../scripts/extract.mjs';

const SERVER = fileURLToPath(new URL('../dist/extension/server.mjs', import.meta.url));
export const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sqcdp-'));

/* A backup holding each page's own example, as if every page had been saved with it. */
export async function exampleData() {
  const f = path.join(tmp(), 'examples.mjs');
  fs.writeFileSync(f, extract(Object.fromEntries(['board', 'moc', 'fmea', 'fta', 'red-x', 'bowtie', 'dmaic'].map((p) => [p, ['KEY', 'example']]))));
  return Object.fromEntries(Object.values(await import(f)).map((make) => { const p = make(null); return [p.KEY, JSON.parse(JSON.stringify(p.example()))]; }));
}
export const backup = (data, over = {}) => JSON.stringify({ app: 'sqcdp-backup', version: 1, saved: new Date().toISOString(), data, ...over });

export async function connect(where, extraEnv = {}) {
  const transport = new StdioClientTransport({ command: process.execPath, args: [SERVER], env: { PATH: process.env.PATH, HOME: where, USERPROFILE: where, SQCDP_BACKUP: where, ...extraEnv }, stderr: 'ignore' });
  const client = new Client({ name: 'test', version: '1.0.0' });
  await client.connect(transport);
  const call = async (name, args = {}) => { const r = await client.callTool({ name, arguments: args }); return { error: !!r.isError, text: r.content[0].text, data: r.structuredContent }; };
  return { client, call, close: () => client.close() };
}
