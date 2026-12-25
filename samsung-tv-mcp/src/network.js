// Finding TVs (SSDP), waking them (Wake-on-LAN) and setting an exact volume (UPnP).
import dgram from 'node:dgram';
import os from 'node:os';

const SEARCH_TARGETS = [
  'urn:samsung.com:device:RemoteControlReceiver:1',
  'urn:schemas-upnp-org:service:RenderingControl:1',
];
const RENDERING = 'urn:schemas-upnp-org:service:RenderingControl:1';

function localIPv4() {
  return Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal);
}

/** Ask the network for media devices. Returns [{ ip, location }]. Any brand can answer: callers must check. */
export async function ssdpSearch(waitMs = 3000) {
  const found = new Map();
  await Promise.all(localIPv4().map((iface) => new Promise((resolve) => {
    const socket = dgram.createSocket('udp4');
    const finish = () => { try { socket.close(); } catch { /* already closed */ } resolve(); };
    socket.on('error', finish);
    socket.on('message', (msg, from) => {
      const location = /^location:\s*(\S+)/im.exec(msg.toString())?.[1];
      // Only follow a link that points back at the device that sent it.
      if (location && URL.canParse(location) && new URL(location).hostname === from.address) {
        found.set(location, { ip: from.address, location });
      }
    });
    socket.bind(0, iface.address, () => {
      for (const st of SEARCH_TARGETS) {
        const text = `M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: "ssdp:discover"\r\nMX: 2\r\nST: ${st}\r\n\r\n`;
        socket.send(text, 1900, '239.255.255.250', () => {});
      }
    });
    setTimeout(finish, waitMs);
  })));
  return [...found.values()];
}

export function magicPacket(mac) {
  const bytes = Buffer.from(mac.replace(/[^0-9a-f]/gi, ''), 'hex');
  if (bytes.length !== 6) throw new Error(`"${mac}" is not a valid MAC address. It should look like 1c:2b:3d:4e:5f:60.`);
  return Buffer.concat([Buffer.alloc(6, 0xff), ...Array(16).fill(bytes)]);
}

export function broadcastAddress(address, netmask) {
  const mask = netmask.split('.').map(Number);
  return address.split('.').map((part, i) => (Number(part) | (~mask[i] & 255))).join('.');
}

export async function wakeOnLan(mac) {
  const packet = magicPacket(mac);
  await Promise.all(localIPv4().map((iface) => new Promise((resolve) => {
    const socket = dgram.createSocket('udp4');
    const finish = () => { try { socket.close(); } catch { /* already closed */ } resolve(); };
    socket.on('error', finish);
    socket.bind(0, iface.address, () => {
      socket.setBroadcast(true);
      for (const target of ['255.255.255.255', broadcastAddress(iface.address, iface.netmask)]) {
        for (const port of [7, 9]) socket.send(packet, port, target, () => {});
      }
      setTimeout(finish, 200);
    });
  })));
}

/** Read the device's description and return the web address of its volume control, or null. */
export async function volumeControlUrl(location) {
  try {
    const res = await fetch(location, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return null;
    const xml = await res.text();
    const service = xml.match(/<service>[\s\S]*?<\/service>/g)?.find((s) => s.includes(RENDERING));
    const path = service && /<controlURL>\s*(.*?)\s*<\/controlURL>/.exec(service)?.[1];
    if (!path) return null;
    const url = new URL(path, location);
    return url.hostname === new URL(location).hostname ? url.href : null;
  } catch {
    return null;
  }
}

/** Call one volume action. Returns a function that reads a value from the reply. */
export async function renderingAction(url, action, args = {}) {
  const fields = Object.entries({ InstanceID: 0, Channel: 'Master', ...args }).map(([k, v]) => `<${k}>${v}</${k}>`).join('');
  const body = `<?xml version="1.0" encoding="utf-8"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><s:Body><u:${action} xmlns:u="${RENDERING}">${fields}</u:${action}></s:Body></s:Envelope>`;
  const res = await fetch(url, {
    method: 'POST', body, signal: AbortSignal.timeout(4000),
    headers: { 'Content-Type': 'text/xml; charset="utf-8"', SOAPAction: `"${RENDERING}#${action}"` },
  });
  const xml = await res.text();
  if (!res.ok) throw new Error(`The TV refused the volume request (${action}, HTTP ${res.status}).`);
  return (name) => new RegExp(`<${name}[^>]*>([^<]*)</${name}>`).exec(xml)?.[1];
}
