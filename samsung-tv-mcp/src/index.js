#!/usr/bin/env node
import os from 'node:os';
import path from 'node:path';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { createServer } from './server.js';
import { SamsungTV } from './tv.js';

// Claude Desktop passes a blank optional setting as empty text or as its unfilled placeholder.
const setting = (name) => {
  const value = process.env[name]?.trim();
  return value && !value.startsWith('${') ? value : undefined;
};

const tv = new SamsungTV({
  ip: setting('SAMSUNG_TV_IP'),
  mac: setting('SAMSUNG_TV_MAC'),
  stateFile: setting('SAMSUNG_TV_STATE_FILE') ?? path.join(os.homedir(), '.samsung-tv-mcp', 'state.json'),
});

serveStdio(() => createServer(tv));
console.error('samsung-tv-mcp-server running'); // stdout carries the protocol
