// Lifts the calculations out of the project's pages, so the server gives the same figures the pages show.
// For each page it takes the functions named below, plus everything at the top level of the page's script that they use,
// and writes them to src/pages.generated.js as one function per page that is given the page's saved data (S).
import * as acorn from 'acorn';
import { full } from 'acorn-walk';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const WANTED = {
  board: ['KEY', 'num', 'oeeOf', 'vsTarget', 'FACTORS', 'LOSSES', 'lossSums', 'safetyStats', 'lastAccident', 'accidentFreeRun', 'monthlyRows', 'costRows', 'skillCoverage',
    'PILLARS', 'RCA_STATUS', 'CATS', 'SUGG', 'D8_STEPS', 'D8_STATUS', 'd8State', 'd8Summary', 'd8Late', 'AI_STAGE', 'AI_CHANGE', 'AI_AUTONOMY', 'aiState', 'aiFlags', 'aiResult', 'aiActive'],
  fmea: ['KEY', 'assess', 'threshold', 'useAP', 'rowLabel', 'ACT'],
  fta: ['KEY', 'valid', 'norm', 'analyse', 'fmtP', 'oneIn', 'okP', 'root', 'gateName'],
  'red-x': ['KEY', 'valid', 'normIso', 'isoplot', 'multiVari', 'endCount', 'confidence', 'sizeWarn', 'bvc'],
  bowtie: ['KEY', 'valid', 'normalise', 'TYPES', 'STATES', 'lab', 'pathInfo', 'allBarriers', 'needsAttention', 'efOpen', 'risk'],
  dmaic: ['KEY', 'valid', 'normalise', 'PHASES', 'PSTAT', 'lab', 'analysis', 'capability', 'grrVerdict', 'currentPhase'],
  moc: ['KEY', 'IMPACTS', 'KINDS', 'RISK', 'STAGE', 'normaliseState', 'stageOf', 'nextStep', 'TILES', 'registerOrder', 'blocked', 'liveBlockers', 'closeMissing', 'missingApprovals', 'mustReverse'],
};
// The page itself: a calculation that reaches one of these cannot run outside a browser, so the build stops.
const BROWSER = new Set(['document', 'window', 'localStorage', '$', 'el', 'sv', 'location']);

/* The top-level declarations of a page's main script: name -> { start, end, uses }. */
function declarations(src, page) {
  const scripts = [...src.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const code = scripts.find((s) => /\bvar KEY = "/.test(s));
  if (!code) throw new Error(`${page}.html: the script with "var KEY" was not found`);
  const out = new Map();
  let body = acorn.parse(code, { ecmaVersion: 'latest' }).body;
  // Some pages may wrap everything in one function.
  if (body.length === 1 && body[0].type === 'ExpressionStatement' && body[0].expression.callee?.body) body = body[0].expression.callee.body.body;
  const usesOf = (node) => { const names = new Set(); full(node, (n) => { if (n.type === 'Identifier') names.add(n.name); }); return names; };
  for (const node of body) {
    if (node.type === 'FunctionDeclaration') out.set(node.id.name, { text: code.slice(node.start, node.end), uses: usesOf(node), at: node.start });
    else if (node.type === 'VariableDeclaration') for (const d of node.declarations) if (d.id.type === 'Identifier') out.set(d.id.name, { text: `var ${code.slice(d.start, d.end)};`, uses: d.init ? usesOf(d.init) : new Set(), at: d.start });
    // Something added to a function after it is declared, such as exactP.TOO_BIG = {}
    else if (node.type === 'ExpressionStatement' && node.expression.type === 'AssignmentExpression' && node.expression.left.type === 'MemberExpression' && node.expression.left.object.type === 'Identifier') {
      const d = out.get(node.expression.left.object.name);
      if (d) { d.text += `\n${code.slice(node.start, node.end)}`; usesOf(node).forEach((n) => d.uses.add(n)); }
    }
  }
  return out;
}

export function extract(wantedByPage = WANTED) {
  const parts = ['// Made by scripts/extract.mjs from the pages in the folder above. Do not edit: change the page, then run npm run extract.'];
  for (const [page, wanted] of Object.entries(wantedByPage)) {
    const decl = declarations(fs.readFileSync(path.join(ROOT, `${page}.html`), 'utf8'), page), take = new Set();
    const add = (name, from) => {
      if (name === 'S' || take.has(name)) return;
      if (!decl.has(name)) { if (!from) throw new Error(`${page}.html no longer has "${name}", which the server uses`); if (BROWSER.has(name)) throw new Error(`${page}.html: ${from} uses ${name}, so it only works in a browser`); return; }
      if (BROWSER.has(name)) throw new Error(`${page}.html: ${from} uses ${name}, so it only works in a browser`);
      take.add(name);
      decl.get(name).uses.forEach((n) => add(n, name));
    };
    wanted.forEach((n) => add(n));
    const code = [...take].sort((a, b) => decl.get(a).at - decl.get(b).at).map((n) => decl.get(n).text).join('\n');
    parts.push(`export function ${page.replace(/-(\w)/, (_, c) => c.toUpperCase())}(S) {\n${code}\nreturn { ${wanted.join(', ')} };\n}`);
  }
  return parts.join('\n\n') + '\n';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fs.writeFileSync(path.join(HERE, '../src/pages.generated.js'), extract());
}
