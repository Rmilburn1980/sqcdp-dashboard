// A pretend Samsung TV on 127.0.0.1, using the real port numbers.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';
import { WebSocketServer } from 'ws';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fake-tv-'));
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=SmartViewSDK', '-keyout', `${dir}/k`, '-out', `${dir}/c`], { stdio: 'ignore' });
const cert = { key: fs.readFileSync(`${dir}/k`), cert: fs.readFileSync(`${dir}/c`) };

export async function startFakeTv(options = {}) {
  const tv = {
    id: 'uuid:tv-1', power: 'on', frame: false, tokenAuth: true, volume: 10, muted: false, upnp: true,
    allow: 'yes', // yes | no | ignore
    listApps: null, installed: { 11101200001: 'Netflix', 111299001912: 'YouTube' }, running: new Set(),
    received: [], tokensSeen: [], connections: 0, ...options,
  };

  const rest = (req, res) => {
    const reply = (code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
    if (req.url === '/api/v2/') {
      return reply(200, { device: { id: tv.id, name: '[TV] Lounge', modelName: 'QE55Q80', wifiMac: '1c:2b:3d:4e:5f:60', PowerState: tv.power, TokenAuthSupport: String(tv.tokenAuth), FrameTVSupport: String(tv.frame) } });
    }
    const id = decodeURIComponent(req.url.split('/applications/')[1] ?? '');
    if (!tv.installed[id]) return reply(404, { code: 404, message: 'Not Found Error' });
    if (req.method === 'POST') { tv.running.add(id); return reply(200, true); }
    if (req.method === 'DELETE') { tv.running.delete(id); return reply(200, true); }
    return reply(200, { id, name: tv.installed[id], running: tv.running.has(id), visible: tv.running.has(id) });
  };

  const upnp = (req, res) => {
    if (!tv.upnp) { res.writeHead(404); return res.end(); }
    if (req.url === '/dmr') return res.end('<root><device><serviceList><service><serviceType>urn:schemas-upnp-org:service:AVTransport:1</serviceType><controlURL>/upnp/control/AVTransport1</controlURL></service><service><serviceType>urn:schemas-upnp-org:service:RenderingControl:1</serviceType><controlURL>/upnp/control/RenderingControl1</controlURL></service></serviceList></device></root>');
    let body = '';
    req.on('data', (c) => { body += c; }).on('end', () => {
      const action = /#(\w+)"/.exec(req.headers.soapaction)[1];
      if (action === 'SetVolume') tv.volume = Number(/<DesiredVolume>(\d+)</.exec(body)[1]);
      if (action === 'SetMute') tv.muted = /<DesiredMute>1</.test(body);
      res.end(`<s:Envelope><s:Body><u:${action}Response><CurrentVolume>${tv.volume}</CurrentVolume><CurrentMute>${Number(tv.muted)}</CurrentMute></u:${action}Response></s:Body></s:Envelope>`);
    });
  };

  const onSocket = (ws, req) => {
    tv.connections += 1;
    const token = new URL(req.url, 'http://x').searchParams.get('token');
    tv.tokensSeen.push(token);
    const say = (event, data = {}) => ws.send(JSON.stringify({ event, data }));
    say('ms.remote.touchDisable');
    if (tv.allow === 'no') return say('ms.channel.unauthorized');
    if (tv.allow === 'ignore') return undefined;
    say('ms.channel.connect', tv.tokenAuth && token !== '12345' ? { token: '12345' } : {});
    ws.on('message', (raw) => {
      const { method, params } = JSON.parse(raw);
      tv.received.push({ method, ...params });
      if (params.event === 'ed.installedApp.get' && tv.listApps) say('ed.installedApp.get', { data: tv.listApps });
      if (params.DataOfCmd === 'KEY_POWER' && (params.Cmd === 'Release' || (params.Cmd === 'Click' && !tv.frame))) tv.power = tv.power === 'on' ? 'standby' : 'on';
    });
    return undefined;
  };

  const servers = [[http.createServer(rest), 8001], [https.createServer(cert, rest), 8002], [http.createServer(upnp), 9197]];
  for (const [server, port] of servers) {
    if (port !== 9197) new WebSocketServer({ server }).on('connection', onSocket);
    await new Promise((resolve, reject) => { server.on('error', reject).listen(port, '127.0.0.1', resolve); });
  }
  tv.keys = () => tv.received.filter((m) => m.TypeOfRemote === 'SendRemoteKey').map((m) => (m.Cmd === 'Click' ? m.DataOfCmd : `${m.Cmd}:${m.DataOfCmd}`));
  tv.stop = async () => {
    for (const [server] of servers) { server.closeAllConnections(); server.close(); }
    await new Promise((r) => setTimeout(r, 20));
  };
  return tv;
}
