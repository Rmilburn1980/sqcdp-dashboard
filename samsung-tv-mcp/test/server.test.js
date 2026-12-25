// Runs the real server as Claude would, against the pretend TV. SERVER_ENTRY can point at the packaged build.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { startFakeTv } from './fake-tv.js';

test('Claude can use the TV through the server', async () => {
  const fake = await startFakeTv();
  const client = new Client({ name: 'test', version: '1.0.0' });
  const stateFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tv-e2e-')), 'state.json');
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [process.env.SERVER_ENTRY ?? 'src/index.js'],
    env: { ...process.env, SAMSUNG_TV_IP: '127.0.0.1', SAMSUNG_TV_MAC: '${user_config.tv_mac}', SAMSUNG_TV_STATE_FILE: stateFile },
  }));
  const call = async (name, args = {}) => {
    const r = await client.callTool({ name, arguments: args });
    return { error: Boolean(r.isError), text: r.content[0].text };
  };
  try {
    assert.equal((await client.listTools()).tools.length, 10);
    assert.deepEqual(JSON.parse((await call('tv_status')).text).volume, { level: 10, muted: false });
    assert.equal((await call('tv_set_volume', { level: 15 })).text, 'Volume is 15.');
    assert.equal((await call('tv_open_app', { app: 'YouTube' })).text, 'Opening YouTube.');
    assert.equal((await call('tv_press_keys', { keys: ['home', '1'] })).text, 'Pressed: home, 1.');
    assert.equal((await call('tv_open_web_page', { url: 'https://example.com' })).error, false);
    for (const [name, args] of [['tv_set_volume', {}], ['tv_set_volume', { level: 1, change: 1 }], ['tv_set_volume', { level: 101 }], ['tv_press_keys', { keys: ['explode'] }], ['tv_open_web_page', { url: 'file:///etc/passwd' }]]) {
      assert.equal((await call(name, args)).error, true, `${name} ${JSON.stringify(args)}`);
    }
    assert.equal((await call('tv_power', { state: 'off' })).text, 'The TV is off.');
  } finally {
    await client.close();
    await fake.stop();
  }
});
