// Talks to a Samsung Tizen TV (2016 onwards) over its local network API.
import fs from 'node:fs';
import path from 'node:path';
import WebSocket from 'ws';
import { KEYS, KNOWN_APPS } from './constants.js';
import * as network from './network.js';

const REMOTE_NAME = 'Claude';
const PAIR_WAIT_MS = 40_000; // MCP clients commonly give up on a call after 60 seconds
const IDLE_CLOSE_MS = 60_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class SamsungTV {
  /** @param {{ip?: string, mac?: string, stateFile: string, net?: object, timing?: object}} options */
  constructor({ ip, mac, stateFile, net = network, timing = {} }) {
    this.configuredIp = ip || undefined;
    this.configuredMac = mac || undefined;
    this.stateFile = stateFile;
    this.net = net;
    this.timing = { pairWait: PAIR_WAIT_MS, wakeWait: 25_000, poll: 1000, keyGap: 250, hold: 3000, listWait: 3000, ...timing };
    this.state = this.#load();
  }

  // ---- What we remember between runs: the TV's address, MAC and pairing token ----

  #load() {
    try { return JSON.parse(fs.readFileSync(this.stateFile, 'utf8')); } catch { return {}; }
  }

  #save(changes) {
    this.state = { ...this.state, ...changes };
    fs.mkdirSync(path.dirname(this.stateFile), { recursive: true, mode: 0o700 });
    fs.writeFileSync(this.stateFile, JSON.stringify(this.state, null, 2), { mode: 0o600 });
  }

  get ip() { return this.configuredIp ?? this.state.ip; }
  get mac() { return this.configuredMac ?? this.state.mac; }

  // ---- Finding the TV ----

  async #infoAt(ip, timeout = 2500) {
    try {
      const res = await fetch(`http://${ip}:8001/api/v2/`, { signal: AbortSignal.timeout(timeout) });
      return res.ok ? (await res.json()).device ?? null : null;
    } catch {
      return null;
    }
  }

  async find() {
    const ips = [...new Set((await this.net.ssdpSearch()).map((d) => d.ip))];
    const tvs = await Promise.all(ips.map(async (ip) => ({ ip, device: await this.#infoAt(ip) })));
    return tvs.filter((t) => t.device);
  }

  /** The TV's details, or null when it can't be reached (usually: it is off). */
  async info() {
    if (this.ip) {
      const device = await this.#infoAt(this.ip);
      if (device) return this.#remember(this.ip, device);
      if (this.configuredIp) return null;
    }
    const tvs = await this.find();
    if (this.state.id) { // The router may have given our TV a new address. Never switch to a different TV.
      const ours = tvs.find((t) => t.device.id === this.state.id);
      return ours ? this.#remember(ours.ip, ours.device) : null;
    }
    if (tvs.length > 1) {
      const list = tvs.map((t) => `${t.device.name} at ${t.ip}`).join('; ');
      throw new Error(`Found more than one Samsung TV: ${list}. Put the address of the one to control in the "TV IP address" setting (SAMSUNG_TV_IP).`);
    }
    return tvs.length ? this.#remember(tvs[0].ip, tvs[0].device) : null;
  }

  #remember(ip, device) {
    const sameTv = !this.state.id || this.state.id === device.id;
    const next = { ip, id: device.id, mac: device.wifiMac || (sameTv ? this.state.mac : undefined) };
    if (!sameTv) { next.token = undefined; this.close(); }
    if (Object.entries(next).some(([k, v]) => this.state[k] !== v)) this.#save(next);
    return device;
  }

  async #reachable() {
    const device = await this.info();
    if (device) return device;
    throw new Error(this.ip
      ? `The TV at ${this.ip} isn't answering. It is probably off: use tv_power to turn it on. If it is on, check this computer is on the same network as the TV.`
      : 'No Samsung TV found. Turn it on with its remote and check this computer is on the same network. If it still can\'t be found, put its address in the "TV IP address" setting (on the TV: Settings > General > Network > Network Status > IP Settings).');
  }

  static isOn(device) {
    return Boolean(device) && (device.PowerState ?? 'on') === 'on';
  }

  // ---- The remote control connection ----

  async #connect() {
    if (this.socket?.readyState === WebSocket.OPEN) return this.socket;
    this.connecting ??= this.#open().finally(() => { this.connecting = undefined; });
    return this.connecting;
  }

  async #open() {
    const device = await this.#reachable();
    const secure = String(device.TokenAuthSupport) === 'true';
    const url = new URL(`${secure ? 'wss' : 'ws'}://${this.ip}:${secure ? 8002 : 8001}/api/v2/channels/samsung.remote.control`);
    url.searchParams.set('name', Buffer.from(REMOTE_NAME).toString('base64'));
    if (secure && this.state.token) url.searchParams.set('token', this.state.token);
    // Samsung TVs use a self-signed certificate, so there is nothing to check it against.
    const socket = new WebSocket(url, { rejectUnauthorized: false, handshakeTimeout: 8000 });

    await new Promise((resolve, reject) => {
      const fail = (message) => { clearTimeout(timer); socket.terminate(); reject(new Error(message)); };
      const timer = setTimeout(() => fail('The TV is waiting for permission. Look at its screen, choose "Allow" for "Claude" with the TV remote, then try again.'), this.timing.pairWait);
      socket.on('error', (e) => fail(`Couldn't open the remote control connection to the TV (${e.message}).`));
      socket.on('close', () => fail('The TV closed the connection. Try again in a few seconds.'));
      socket.on('message', (raw) => {
        const msg = parse(raw);
        if (msg.event === 'ms.channel.connect') {
          clearTimeout(timer);
          if (msg.data?.token) this.#save({ token: String(msg.data.token) });
          resolve();
        } else if (msg.event === 'ms.channel.unauthorized') {
          this.#save({ token: undefined });
          fail('The TV refused the connection. On the TV open Settings > General > External Device Manager > Device Connection Manager > Device List, allow or delete "Claude", then try again and choose "Allow" on screen.');
        } else if (msg.event === 'ms.channel.timeOut') {
          fail('Nobody accepted the request on the TV in time. Try again and choose "Allow" on the TV screen.');
        }
      });
    });

    socket.removeAllListeners();
    socket.on('error', () => {});
    socket.on('close', () => { if (this.socket === socket) this.socket = undefined; });
    this.socket = socket;
    return socket;
  }

  async #send(method, params) {
    const socket = await this.#connect();
    await new Promise((resolve, reject) => {
      socket.send(JSON.stringify({ method, params }), (e) => (e ? reject(e) : resolve()));
    });
    clearTimeout(this.idle);
    this.idle = setTimeout(() => this.close(), IDLE_CLOSE_MS);
    this.idle.unref();
    return socket;
  }

  close() {
    clearTimeout(this.idle);
    this.socket?.close();
    this.socket = undefined;
  }

  #key(code, cmd = 'Click') {
    return this.#send('ms.remote.control', { Cmd: cmd, DataOfCmd: code, Option: 'false', TypeOfRemote: 'SendRemoteKey' });
  }

  async press(names) {
    for (const name of names) {
      await this.#key(KEYS[name]);
      await sleep(this.timing.keyGap);
    }
  }

  async typeText(text) {
    await this.#send('ms.channel.emit', { event: 'custom.remote.textReceived', to: 'broadcast' });
    await this.#send('ms.remote.control', { Cmd: Buffer.from(text, 'utf8').toString('base64'), DataOfCmd: 'base64', TypeOfRemote: 'SendInputString' });
    await this.#send('ms.remote.control', { TypeOfRemote: 'SendInputEnd' });
  }

  // ---- Power ----

  async #waitFor(on) {
    const deadline = Date.now() + this.timing.wakeWait;
    do {
      const device = this.ip ? await this.#infoAt(this.ip, 1500) : null;
      if (SamsungTV.isOn(device) === on) return true;
      await sleep(this.timing.poll);
    } while (Date.now() < deadline);
    return false;
  }

  async turnOn() {
    const device = await this.info();
    if (SamsungTV.isOn(device)) return 'The TV is already on.';
    if (device) {
      await this.#key('KEY_POWER'); // In standby but still listening
    } else {
      if (!this.mac) throw new Error("I can't wake this TV yet because I haven't connected to it before. Turn it on with its remote once and run tv_status, and I'll be able to wake it from then on.");
      await this.net.wakeOnLan(this.mac);
    }
    if (await this.#waitFor(true)) return 'The TV is on.';
    throw new Error('I sent the wake-up signal but the TV hasn\'t come on. On the TV, turn on Settings > General > Network > Expert Settings > Power On with Mobile. If the TV is wired, put its wired MAC address in the "TV MAC address" setting.');
  }

  async turnOff() {
    const device = await this.info();
    if (!SamsungTV.isOn(device)) return "The TV is already off, or it isn't on the network.";
    if (String(device.FrameTVSupport) === 'true') { // On The Frame a short press only switches to Art Mode
      await this.#key('KEY_POWER', 'Press');
      await sleep(this.timing.hold);
      await this.#key('KEY_POWER', 'Release');
    } else {
      await this.#key('KEY_POWER');
    }
    const off = await this.#waitFor(false);
    this.close();
    // Older models keep answering for a while after they switch off, and don't report their power state.
    return off ? 'The TV is off.' : "I sent the power-off command, but the TV hasn't confirmed it. Check the screen before sending it again, because the same button also turns it on.";
  }

  // ---- Volume ----

  async #volumeUrl() {
    if (this.volume?.ip === this.ip) return this.volume.url;
    let url = await this.net.volumeControlUrl(`http://${this.ip}:9197/dmr`);
    if (!url) {
      for (const d of (await this.net.ssdpSearch()).filter((x) => x.ip === this.ip)) {
        url = await this.net.volumeControlUrl(d.location);
        if (url) break;
      }
    }
    if (url) this.volume = { ip: this.ip, url };
    return url;
  }

  async getVolume() {
    try {
      const url = await this.#volumeUrl();
      if (!url) return null;
      const level = Number((await this.net.renderingAction(url, 'GetVolume'))('CurrentVolume') ?? NaN);
      const muted = (await this.net.renderingAction(url, 'GetMute'))('CurrentMute');
      return Number.isFinite(level) ? { level, muted: muted === '1' || muted === 'true' } : null;
    } catch {
      return null;
    }
  }

  async setVolume({ level, change, muted }) {
    const device = await this.#reachable();
    if (!SamsungTV.isOn(device)) throw new Error('The TV is off. Turn it on with tv_power first.');
    const now = await this.getVolume();
    if (!now) {
      if (change === undefined || muted !== undefined) throw new Error("This TV doesn't allow exact volume or mute control right now (this is common with a soundbar connected). Use change to step it up or down, or press the mute key with tv_press_keys.");
      await this.press(Array(Math.abs(change)).fill(change > 0 ? 'volume_up' : 'volume_down'));
      return `Moved the volume ${change > 0 ? 'up' : 'down'} ${Math.abs(change)}. This TV doesn't report its level.`;
    }
    const url = await this.#volumeUrl();
    const target = level ?? (change === undefined ? undefined : Math.min(100, Math.max(0, now.level + change)));
    if (target !== undefined) await this.net.renderingAction(url, 'SetVolume', { DesiredVolume: target });
    if (muted !== undefined) await this.net.renderingAction(url, 'SetMute', { DesiredMute: muted ? 1 : 0 });
    const after = await this.getVolume();
    return after ? `Volume is ${after.level}${after.muted ? ', muted' : ''}.` : 'Sent, but the TV did not confirm the new volume.';
  }

  // ---- Apps ----

  /** GET reads an app's status, POST opens it, DELETE closes it. Returns null when the TV doesn't have it. */
  async #app(id, method = 'GET') {
    let res;
    try {
      res = await fetch(`http://${this.ip}:8001/api/v2/applications/${encodeURIComponent(id)}`, { method, signal: AbortSignal.timeout(5000) });
    } catch {
      throw new Error("The TV didn't answer the app request. Check it is on with tv_status, then try again.");
    }
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`The TV refused the app request (HTTP ${res.status}).`);
    const body = await res.json().catch(() => ({}));
    return body?.code === 404 ? null : body ?? {};
  }

  async apps() {
    await this.#reachable();
    const listed = await this.#listedApps();
    if (listed.length) return { complete: true, apps: listed };
    const probed = await Promise.all(Object.entries(KNOWN_APPS).map(async ([name, ids]) => {
      for (const id of ids) {
        const app = await this.#app(id).catch(() => null);
        if (app) return { name, id, running: Boolean(app.visible ?? app.running) };
      }
      return null;
    }));
    return { complete: false, apps: probed.filter(Boolean) };
  }

  async #listedApps() {
    const socket = await this.#connect();
    let listener;
    const reply = new Promise((resolve) => {
      listener = (raw) => {
        const msg = parse(raw);
        if (msg.event === 'ed.installedApp.get') resolve(msg.data?.data ?? []);
      };
      socket.on('message', listener);
      setTimeout(resolve, this.timing.listWait, []).unref();
    });
    await this.#send('ms.channel.emit', { event: 'ed.installedApp.get', to: 'host' });
    const apps = await reply;
    socket.off('message', listener);
    return apps.map((a) => ({ name: a.name, id: String(a.appId) }));
  }

  async #findApp(wanted) {
    const simple = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}+]/gu, '');
    const { apps } = await this.apps();
    const want = simple(wanted);
    const app = apps.find((a) => a.id === wanted) ?? apps.find((a) => simple(a.name) === want)
      ?? (want.length >= 3 ? apps.find((a) => simple(a.name).includes(want)) : undefined);
    if (app) return app;
    if (/^(\d{8,}|[\w-]+(\.[\w-]+)+)$/.test(wanted) && await this.#app(wanted)) return { name: wanted, id: wanted };
    throw new Error(`"${wanted}" isn't an app I can find on this TV. Found: ${apps.map((a) => a.name).join(', ') || 'none'}. You can also give the app's ID, or go to it from the home screen with tv_press_keys.`);
  }

  async openApp(wanted) {
    const app = await this.#findApp(wanted);
    if (!await this.#app(app.id, 'POST')) throw new Error(`The TV couldn't open ${app.name}.`);
    return `Opening ${app.name}.`;
  }

  async closeApp(wanted) {
    const app = await this.#findApp(wanted);
    if (!await this.#app(app.id, 'DELETE')) throw new Error(`The TV couldn't close ${app.name}.`);
    return `Closing ${app.name}.`;
  }

  async openUrl(url) {
    await this.#send('ms.channel.emit', {
      event: 'ed.apps.launch', to: 'host',
      data: { action_type: 'NATIVE_LAUNCH', appId: 'org.tizen.browser', metaTag: url },
    });
    return `Asked the TV's browser to open ${url}. The TV doesn't confirm this, and some newer models open the browser without loading the page, so check the screen.`;
  }

  async status() {
    const device = await this.info();
    if (!device) return { found: false, on: false, ip: this.ip ?? null };
    const on = SamsungTV.isOn(device);
    return { found: true, on, name: device.name, model: device.modelName, ip: this.ip, paired: Boolean(this.state.token) || String(device.TokenAuthSupport) !== 'true', volume: on ? await this.getVolume() : null };
  }
}

function parse(raw) {
  try { return JSON.parse(raw.toString()) ?? {}; } catch { return {}; }
}
