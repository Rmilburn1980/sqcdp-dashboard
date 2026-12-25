// Finds and reads the newest "Back up everything" file. It only ever reads: nothing here writes to disk.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import * as pages from './pages.generated.js';

const NAME = /^sqcdp-backup-(\d{4}-\d{2}-\d{2}).*\.json$/i;
const MAX_BYTES = 100 * 1024 * 1024;
const EVIDENCE_KEY = 'sqcdp_richard_milburn_v1';
const HOW = 'To make one, open the Production board, select "Back up everything", then "Save the backup".';

export const PAGE_NAMES = { board: 'Production board', moc: 'Management of Change', fmea: 'Process FMEA', fta: 'Fault tree analysis', redx: 'Red X search', bowtie: 'Bowtie', dmaic: 'DMAIC project', evidence: 'Evidence dashboard' };

/* Where to look: the folder or file in SQCDP_BACKUP, or the Downloads folder. */
export function backupPath() {
  const p = (process.env.SQCDP_BACKUP || '').trim();
  if (!p || p.includes('${')) return path.join(os.homedir(), 'Downloads');
  return p === '~' || /^~[\\/]/.test(p) ? path.join(os.homedir(), p.slice(1)) : p;
}

async function newestIn(folder) {
  const names = (await fs.readdir(folder)).filter((n) => NAME.test(n));
  if (!names.length) throw new Error(`No SQCDP backup file was found in ${folder}. ${HOW} If your backups are kept somewhere else, change the backup folder in this extension's settings (or set SQCDP_BACKUP).`);
  // The date in the name first; for several made on one day, such as "… (1).json", the one written last.
  const day = names.map((n) => NAME.exec(n)[1]).sort().at(-1);
  const same = await Promise.all(names.filter((n) => NAME.exec(n)[1] === day).map(async (n) => ({ file: path.join(folder, n), at: (await fs.stat(path.join(folder, n))).mtimeMs })));
  return same.sort((a, b) => b.at - a.at)[0].file;
}

function list(v) { return Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []; }
function record(v) { return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }

/* The board page fills a missing part with its example. Here it stays empty, so example figures are never given as the user's own. */
function boardData(d) {
  if (!d.meta || typeof d.meta !== 'object' || !Array.isArray(d.days)) return null;
  const sk = record(d.skills), sf = record(d.safety);
  return { ...d, targets: record(d.targets), days: list(d.days).filter((x) => x.date), downtime: list(d.downtime), cost: list(d.cost), suggestions: list(d.suggestions), rca: { items: list(record(d.rca).items) }, d8: { items: list(record(d.d8).items) }, ai: { items: list(record(d.ai).items) },
    safety: sf.month ? { ...sf, days: record(sf.days), monthly: list(sf.monthly) } : null,
    skills: { people: Array.isArray(sk.people) ? sk.people : [], tasks: Array.isArray(sk.tasks) ? sk.tasks : [], levels: record(sk.levels) } };
}
/* For each page: its data made complete the way the page does it, or null if it cannot be read. */
const PREPARE = {
  board: (d) => boardData(d),
  moc: (d) => pages.moc(null).normaliseState(d),
  fmea: (d) => (d.meta && Array.isArray(d.rows) ? { ...d, rows: list(d.rows) } : null),
  fta: (d) => { const P = pages.fta(d); return P.valid(d) ? P.norm(d) : null; },
  redx: (d) => (pages.redX(d).valid(d) ? { ...d, iso: pages.redX(d).normIso(d.iso) } : null),
  bowtie: (d) => { const P = pages.bowtie(d); return P.valid(d) ? P.normalise(d) : null; },
  dmaic: (d) => { const P = pages.dmaic(d); return P.valid(d) ? P.normalise(d) : null; },
  evidence: (d) => record(d),
};
const CODE = { board: pages.board, moc: pages.moc, fmea: pages.fmea, fta: pages.fta, redx: pages.redX, bowtie: pages.bowtie, dmaic: pages.dmaic };

export async function loadBackup() {
  const at = backupPath();
  let file = at, text;
  try {
    if ((await fs.stat(at)).isDirectory()) file = await newestIn(at);
    if ((await fs.stat(file)).size > MAX_BYTES) throw new Error(`${file} is larger than 100 MB, so it was not read.`);
    text = await fs.readFile(file, 'utf8');
  } catch (e) {
    if (e.code === 'ENOENT') throw new Error(`Nothing was found at ${file}. Check the backup folder in this extension's settings (or SQCDP_BACKUP). ${HOW}`);
    if (e.code === 'EACCES' || e.code === 'EPERM') throw new Error(`This computer did not allow ${file} to be read. Allow access to that folder, or keep the backups in another folder and choose it in this extension's settings.`);
    throw e;
  }
  let d;
  try { d = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { throw new Error(`${file} cannot be read: it is damaged or only partly downloaded. ${HOW}`); }
  if (!d || d.app !== 'sqcdp-backup' || !d.data || typeof d.data !== 'object') throw new Error(`${file} is not a file made with "Back up everything". ${HOW}`);
  if (d.version !== 1) throw new Error(`${file} was made by a newer version of the board (backup version ${d.version}) than this server can read. The server needs updating.`);

  const out = { pages: {}, unreadable: [] };
  for (const id of Object.keys(PREPARE)) {
    const raw = d.data[id === 'evidence' ? EVIDENCE_KEY : CODE[id](null).KEY];
    if (raw === undefined) continue;
    let data = null;
    try { data = raw && typeof raw === 'object' ? PREPARE[id](raw) : null; } catch { /* reported as unreadable below */ }
    if (data) out.pages[id] = { S: data, P: CODE[id] ? CODE[id](data) : null };
    else out.unreadable.push(PAGE_NAMES[id]);
  }
  const saved = Date.parse(d.saved), age = Number.isNaN(saved) ? null : Math.max(0, Math.floor((Date.now() - saved) / 864e5));
  out.info = { file: path.basename(file), saved: Number.isNaN(saved) ? 'unknown' : new Date(saved).toISOString(), age_days: age };
  if (age > 14) out.info.warning = `This backup is ${age} days old, so it may be out of date. Say so, and suggest making a new one.`;
  return out;
}
