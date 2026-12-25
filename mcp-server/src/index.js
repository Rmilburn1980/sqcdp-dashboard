import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { createServer } from './server.js';
import { backupPath } from './backup.js';

serveStdio(createServer);
console.error(`SQCDP data server ready. Reading backups from ${backupPath()}`);   // stdout carries the protocol
