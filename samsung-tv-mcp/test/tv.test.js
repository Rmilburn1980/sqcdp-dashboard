import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import * as network from '../src/network.js';
import { SamsungTV } from '../src/tv.js';
import { startFakeTv } from './fake-tv.js';

let fake; let stateFile; let made;
const timing = { pairWait: 300, wakeWait: 500, poll: 30, keyGap: 5, hold: 30, listWait: 80 };
const make = (options = {}, net = {}) => {
  const tv = new SamsungTV({ ip: '127.0.0.1', stateFile, timing, net: { ...network, ssdpSearch: async () => [], ...net }, ...options });
  made.push(tv);
  return tv;
};
const start = async (options) => { fake = await startFakeTv(options); };

beforeEach(() => { made = []; stateFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tv-state-')), 'a', 'state.json'); });
afterEach(async () => { made.forEach((t) => t.close()); await fake?.stop(); fake = undefined; });

test('pairs once, then reuses the saved token', async () => {
  await start();
  await make().press(['home', 'down', 'ok']);
  assert.deepEqual(fake.keys(), ['KEY_HOME', 'KEY_DOWN', 'KEY_ENTER']);
  assert.equal(fake.connections, 1);
  await make().press(['back']);
  assert.deepEqual(fake.tokensSeen, [null, '12345']);
  if (process.platform !== 'win32') assert.equal(fs.statSync(stateFile).mode & 0o777, 0o600);
});

test('simultaneous commands share one connection', async () => {
  await start();
  const tv = make();
  await Promise.all([tv.press(['up']), tv.press(['down'])]);
  assert.equal(fake.connections, 1);
});

test('explains what to do when the request is ignored or refused', async () => {
  await start({ allow: 'ignore' });
  await assert.rejects(make().press(['home']), /choose "Allow"/);
  fake.allow = 'no';
  await assert.rejects(make().press(['home']), /Device Connection Manager/);
});

test('works with 2016 models that have no pairing token', async () => {
  await start({ tokenAuth: false });
  await make().press(['home']);
  assert.deepEqual(fake.keys(), ['KEY_HOME']);
});

test('power never toggles the wrong way', async () => {
  await start();
  const tv = make();
  assert.match(await tv.turnOn(), /already on/);
  assert.deepEqual(fake.keys(), []);
  assert.equal(await tv.turnOff(), 'The TV is off.');
  assert.match(await tv.turnOff(), /already off/);
  assert.equal(fake.power, 'standby');
  assert.equal(await tv.turnOn(), 'The TV is on.');
});

test('holds the power button on a Frame TV', async () => {
  await start({ frame: true });
  assert.equal(await make().turnOff(), 'The TV is off.');
  assert.deepEqual(fake.keys(), ['Press:KEY_POWER', 'Release:KEY_POWER']);
});

test('wakes an unreachable TV using the remembered MAC address', async () => {
  await start();
  const woken = [];
  const tv = make({}, { wakeOnLan: async (mac) => { woken.push(mac); await start(); } });
  await tv.status();
  await fake.stop();
  assert.equal(await tv.turnOn(), 'The TV is on.');
  assert.deepEqual(woken, ['1c:2b:3d:4e:5f:60']);
});

test('says why it cannot wake a TV it has never seen', async () => {
  await assert.rejects(make().turnOn(), /haven't connected to it before/);
});

test('sets, changes, clamps and mutes the volume', async () => {
  await start();
  const tv = make();
  assert.equal(await tv.setVolume({ level: 15 }), 'Volume is 15.');
  assert.equal(await tv.setVolume({ change: -20 }), 'Volume is 0.');
  assert.equal(await tv.setVolume({ level: 8, muted: true }), 'Volume is 8, muted.');
});

test('falls back to volume keys when exact volume is unavailable', async () => {
  await start({ upnp: false });
  const tv = make();
  await tv.setVolume({ change: 2 });
  assert.deepEqual(fake.keys(), ['KEY_VOLUP', 'KEY_VOLUP']);
  await assert.rejects(tv.setVolume({ level: 5 }), /soundbar/);
});

test('opens and closes apps on a TV that will not list them', async () => {
  await start();
  const tv = make();
  assert.deepEqual((await tv.apps()).apps.map((a) => a.name), ['Netflix', 'YouTube']);
  assert.equal(await tv.openApp('netflix'), 'Opening Netflix.');
  assert.ok(fake.running.has('11101200001'));
  await tv.closeApp('11101200001');
  assert.equal(fake.running.size, 0);
  await assert.rejects(tv.openApp('Spotify'), /Found: Netflix, YouTube/);
  await assert.rejects(tv.openApp('../../x'), /isn't an app/);
});

test("uses the TV's own app list when it gives one", async () => {
  await start({ installed: { 999999999: 'ITVX' }, listApps: [{ appId: '999999999', name: 'ITVX' }] });
  const tv = make();
  assert.equal((await tv.apps()).complete, true);
  assert.equal(await tv.openApp('itvx'), 'Opening ITVX.');
});

test('types text and opens web pages', async () => {
  await start();
  const tv = make();
  await tv.typeText('café');
  const typed = fake.received.find((m) => m.TypeOfRemote === 'SendInputString');
  assert.equal(Buffer.from(typed.Cmd, 'base64').toString(), 'café');
  await tv.openUrl('https://example.com/');
  assert.equal(fake.received.at(-1).data.metaTag, 'https://example.com/');
});

test('finds the TV by itself, and asks when there are two', async () => {
  await start();
  const one = async () => [{ ip: '127.0.0.1', location: 'http://127.0.0.1:9197/dmr' }];
  assert.equal((await make({ ip: undefined }, { ssdpSearch: one }).status()).ip, '127.0.0.1');
  fs.rmSync(stateFile);
  const two = make({ ip: undefined });
  two.find = async () => [{ ip: '10.0.0.2', device: { name: 'Lounge' } }, { ip: '10.0.0.3', device: { name: 'Bedroom' } }];
  await assert.rejects(two.status(), /Lounge at 10\.0\.0\.2; Bedroom at 10\.0\.0\.3/);
});

test('never swaps to a different TV when ours is off', async () => {
  fs.mkdirSync(path.dirname(stateFile), { recursive: true });
  fs.writeFileSync(stateFile, JSON.stringify({ id: 'uuid:other', ip: '127.0.0.9', mac: '00:00:00:00:00:01' }));
  await start();
  const tv = make({ ip: undefined }, { ssdpSearch: async () => [{ ip: '127.0.0.1', location: '' }] });
  assert.equal((await tv.status()).found, false);
});

test('builds wake-up packets', () => {
  const p = network.magicPacket('1C-2B-3D-4E-5F-60');
  assert.equal(p.length, 102);
  assert.equal(p.subarray(96).toString('hex'), '1c2b3d4e5f60');
  assert.throws(() => network.magicPacket('nope'), /not a valid MAC/);
  assert.equal(network.broadcastAddress('192.168.1.20', '255.255.255.0'), '192.168.1.255');
});
