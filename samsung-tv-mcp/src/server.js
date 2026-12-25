import { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';
import { KEYS } from './constants.js';

const text = (value) => ({ content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }] });
const reads = { readOnlyHint: true, openWorldHint: false };
const acts = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };

export function createServer(tv) {
  const server = new McpServer({ name: 'samsung-tv-mcp-server', version: '1.0.0' }, {
    instructions: 'Controls one Samsung TV on the local network. The first command that needs the remote shows an "Allow" request on the TV: tell the user to accept it with the TV remote. You cannot see the screen, so after moving through menus say what you sent instead of claiming what is showing.',
  });

  server.registerTool('tv_status', {
    title: 'TV status',
    description: 'Find the TV and report whether it is on, its name, model and address, and its volume. Use first if anything goes wrong. "found": false means the TV is off or not on this network.',
    annotations: { ...reads, idempotentHint: true },
  }, async () => text(await tv.status()));

  server.registerTool('tv_find', {
    title: 'Find TVs',
    description: 'List every Samsung TV that is switched on and on this network, with its address. Takes about 5 seconds.',
    annotations: { ...reads, idempotentHint: true },
  }, async () => text((await tv.find()).map(({ ip, device }) => ({ name: device.name, model: device.modelName, ip }))));

  server.registerTool('tv_power', {
    title: 'Turn TV on or off',
    description: 'Turn the TV on or off. Checks first, so it never turns the TV the wrong way. Turning on can take up to 25 seconds.',
    inputSchema: z.strictObject({ state: z.enum(['on', 'off']) }),
    annotations: { ...acts, idempotentHint: true },
  }, async ({ state }) => text(await (state === 'on' ? tv.turnOn() : tv.turnOff())));

  server.registerTool('tv_set_volume', {
    title: 'Set volume',
    description: 'Set the volume to a level ("volume to 15" -> level=15), move it ("a bit louder" -> change=3), or mute and unmute. Give level or change, not both.',
    inputSchema: z.strictObject({
      level: z.number().int().min(0).max(100).optional().describe('Exact volume, 0 to 100'),
      change: z.number().int().min(-20).max(20).refine((n) => n !== 0, 'must not be 0').optional().describe('Steps up (positive) or down (negative)'),
      muted: z.boolean().optional().describe('true to mute, false to unmute'),
    }),
    annotations: acts,
  }, async (args) => {
    if (args.level !== undefined && args.change !== undefined) throw new Error('Give level or change, not both.');
    if (Object.values(args).every((v) => v === undefined)) throw new Error('Give a level, a change or muted.');
    return text(await tv.setVolume(args));
  });

  server.registerTool('tv_press_keys', {
    title: 'Press remote buttons',
    description: 'Press buttons on the TV remote, in order. Use for menus, play and pause, channels and inputs. Example: ["home"], ["down","down","ok"], ["1","0","1"]. The hdmi1 to hdmi4 keys are ignored by some models: if so, use "source" and then the arrows. For power use tv_power, and for volume use tv_set_volume.',
    inputSchema: z.strictObject({ keys: z.array(z.enum(Object.keys(KEYS))).min(1).max(30) }),
    annotations: acts,
  }, async ({ keys }) => {
    await tv.press(keys);
    return text(`Pressed: ${keys.join(', ')}.`);
  });

  server.registerTool('tv_type_text', {
    title: 'Type text',
    description: 'Type into the text box currently selected on the TV, such as a search box with the on-screen keyboard open. It replaces what is already in the box. Some apps ignore it.',
    inputSchema: z.strictObject({ text: z.string().min(1).max(500) }),
    annotations: acts,
  }, async (args) => {
    await tv.typeText(args.text);
    return text('Sent the text. The TV does not confirm it, so check the screen.');
  });

  server.registerTool('tv_list_apps', {
    title: 'List apps',
    description: 'List apps installed on the TV. If "complete" is false, the TV would not give its full list, so only popular apps were checked and others may be installed.',
    annotations: { ...reads, idempotentHint: true },
  }, async () => text(await tv.apps()));

  const app = z.strictObject({ app: z.string().min(1).max(100).describe('App name such as "Netflix", or an ID from tv_list_apps') });
  server.registerTool('tv_open_app', {
    title: 'Open app', description: 'Open an app on the TV by name.', inputSchema: app, annotations: { ...acts, idempotentHint: true },
  }, async (args) => text(await tv.openApp(args.app)));
  server.registerTool('tv_close_app', {
    title: 'Close app', description: 'Close an app on the TV by name.', inputSchema: app, annotations: { ...acts, idempotentHint: true },
  }, async (args) => text(await tv.closeApp(args.app)));

  server.registerTool('tv_open_web_page', {
    title: 'Open web page',
    description: "Open a web page in the TV's browser, for example to show a dashboard.",
    inputSchema: z.strictObject({ url: z.url({ protocol: /^https?$/ }).describe('Full address starting http:// or https://') }),
    annotations: acts,
  }, async ({ url }) => text(await tv.openUrl(url)));

  return server;
}
