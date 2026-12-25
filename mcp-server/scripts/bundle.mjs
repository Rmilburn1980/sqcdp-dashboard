// Puts the server and what it needs into one file, then packs it as a Claude Desktop extension.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
await build({ absWorkingDir: ROOT, entryPoints: ['src/index.js'], outfile: 'dist/extension/server.mjs', bundle: true, platform: 'node', format: 'esm', target: 'node20', legalComments: 'inline',
  banner: { js: 'import { createRequire as __cr } from "node:module"; const require = __cr(import.meta.url);' } });
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
fs.writeFileSync(path.join(ROOT, 'dist/extension/manifest.json'), JSON.stringify({ ...manifest, version: pkg.version }, null, 2));
