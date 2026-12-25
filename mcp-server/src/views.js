// What each tool returns. The figures come from the pages' own calculations (pages.generated.js); this file only picks and names them.
const round = (x, dp = 2) => (typeof x === 'number' && Number.isFinite(x) ? Number(x.toFixed(dp)) : null);
const has = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(parseFloat(v));
const n = (v, dp = 2) => (has(v) ? round(parseFloat(v), dp) : null);
const or = (v, d = null) => (v === undefined || v === '' ? d : v);
const LEVEL = { good: 'good', warn: 'caution', bad: 'bad' };
export const today = () => { const d = new Date(), p = (x) => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };

/* ---------- production board ---------- */
const byDate = (S) => S.days.slice().sort((a, b) => (a.date < b.date ? -1 : 1));
const fullOee = (d) => has(d.avail) && has(d.perf) && has(d.qual);
const avg = (list) => (list.length ? list.reduce((s, x) => s + x, 0) / list.length : NaN);

export const BOARD = {
  performance({ S, P }, { from, to } = {}) {
    const T = S.targets, days = byDate(S).filter((d) => (!from || d.date >= from) && (!to || d.date <= to));
    const against = (key, target, gap, val) => { const v = days.filter((d) => val(d) !== null).map(val); return { latest: v.length ? round(v.at(-1), 1) : null, average: round(avg(v), 1), target: n(target), days_on_target: has(target) ? v.filter((x) => x >= parseFloat(target)).length : null, days_recorded: v.length, latest_status: v.length && has(target) ? LEVEL[P.vsTarget(v.at(-1), parseFloat(target), gap)] : null }; };
    const oee = (d) => (fullOee(d) ? P.oeeOf(d) : null);
    const out = days.filter((d) => has(d.actual) && has(d.target));
    return {
      period: days.length ? { from: days[0].date, to: days.at(-1).date, days: days.length } : null,
      oee_percent: against('oee', T.oee, 5, oee), first_pass_yield_percent: against('fpy', T.fpy, 1, (d) => n(d.fpy)), on_time_delivery_percent: against('otd', T.otd, 2, (d) => n(d.otd)),
      output: { made: out.reduce((s, d) => s + P.num(d.actual), 0), planned: out.reduce((s, d) => s + P.num(d.target), 0), days_on_target: out.filter((d) => P.num(d.actual) >= P.num(d.target)).length, days_recorded: out.length },
      daily: days.map((d) => ({ date: d.date, output: n(d.actual), output_target: n(d.target), availability: n(d.avail), performance: n(d.perf), quality: n(d.qual), oee: round(oee(d), 1), first_pass_yield: n(d.fpy), on_time_delivery: n(d.otd) })),
    };
  },
  losses({ S, P }) {
    const days = S.days.filter(fullOee), L = P.lossSums(), mins = S.downtime.reduce((s, r) => s + P.num(r.mins), 0);
    const factors = Object.values(P.FACTORS).map((f) => ({ factor: f.name, average_percent: round(avg(days.map((d) => P.num(d[f.key]))), 1), points_lost: round(100 - avg(days.map((d) => P.num(d[f.key]))), 1) }));
    return {
      average_oee_percent: round(avg(days.map(P.oeeOf)), 1),
      factors: factors.sort((a, b) => b.points_lost - a.points_lost),
      six_big_losses: Object.entries(P.LOSSES).map(([k, l]) => ({ loss: l.name, factor: P.FACTORS[l.f].name, minutes: L.by[k].mins, stops: L.by[k].stops, share_of_minutes_percent: mins ? round(L.by[k].mins / mins * 100, 0) : null, reasons: L.by[k].rows.map((r) => r.reason), countermeasure: l.fix })).sort((a, b) => b.minutes - a.minutes),
      not_classified: L.none.rows.length ? { minutes: L.none.mins, stops: L.none.stops, reasons: L.none.rows.map((r) => r.reason) } : null,
      downtime_log: S.downtime.slice().sort((a, b) => P.num(b.mins) - P.num(a.mins)).map((r) => ({ code: or(r.code), reason: r.reason, minutes: n(r.mins), stops: n(r.stops) })),
      note: 'The downtime log is one set of totals for the period on the board, so it cannot be split by day.',
    };
  },
  cost({ S, P }) {
    const rows = P.costRows(), a = rows.reduce((s, r) => s + r.a, 0), b = rows.reduce((s, r) => s + r.b, 0);
    return { currency: S.meta.currency || '£', categories: rows.map((r) => ({ category: r.cat, actual: r.a, budget: r.b, variance: round(r.v), variance_percent: round(r.pct, 1), status: LEVEL[r.level] })), total: { actual: round(a), budget: round(b), variance: round(a - b), variance_percent: b ? round((a - b) / b * 100, 1) : null }, note: 'A positive variance is over budget. Up to 5% over is good, up to 10% is caution, more is bad.' };
  },
  safety({ S, P }) {
    if (!S.safety) return { note: 'The backup has no safety records.' };
    const ss = P.safetyStats(), la = P.lastAccident(ss), run = P.accidentFreeRun();
    return {
      safety_cross: { month: S.safety.month, days_marked: { incident: ss.counts.incident, near_miss: ss.counts.near, observation: ss.counts.obs, no_incident: ss.counts.ok }, note: 'These count days marked on the cross, not events.' },
      last_accident: la ? { date: la.date, days_since: la.days, counted_to: S.meta.date, longest_run_days: la.longest, ...(la.recordsTo ? { caution: `The records end on ${la.recordsTo}, so a later accident may be missing.` } : {}), ...(la.laterMonth ? { caution_later: `The monthly figures show an accident in ${la.laterMonth}, after this date.` } : {}) } : null,
      accident_free_months: run ? { longest: run.best, current_run: run.current } : null,
      monthly_targets: { accidents_at_most: n(S.targets.accidents), near_misses_at_least: n(S.targets.nearMiss), observations_at_least: n(S.targets.obs) },
      monthly: P.monthlyRows().map((r) => ({ month: r.month, accidents: n(r.accidents), near_misses: n(r.near), observations: n(r.obs) })),
      note: 'null means not recorded, which is not the same as 0. More near misses reported is a good sign, not a bad one.',
    };
  },
  skills({ S, P }) {
    const sk = S.skills, min = P.num(S.meta.minQualified, 3);
    return { minimum_qualified_per_task: min, scale: '0 to 4; level 3 or more counts as qualified', tasks: P.skillCoverage().map((t, ti) => ({ task: t.task, qualified: t.q, enough_cover: t.ok, levels: Object.fromEntries(sk.people.map((p, pi) => [p, P.num(sk.levels[`${ti}|${pi}`])])) })) };
  },
  suggestions({ S, P }) {
    return { suggestions: S.suggestions.map((s) => ({ title: s.title, status: P.SUGG[s.status] || s.status, owner: or(s.owner), raised: or(s.raised), due: or(s.due), benefit: or(s.benefit) })) };
  },
  problem_solving({ S, P }) {
    return {
      root_cause_analyses: S.rca.items.map((r) => ({ id: or(r.id), problem: r.problem, pillar: P.PILLARS[r.pillar] || null, status: P.RCA_STATUS[r.status] || r.status, owner: or(r.owner), raised: or(r.raised), causes: list(r.causes).map((c) => ({ category: P.CATS[c.cat] || c.cat, cause: c.text, marked_likely: c.likely === 'y' })), five_whys: (r.whys || []).filter(Boolean), root_cause: or(r.root), action: or(r.action), action_owner: or(r.actionOwner), due: or(r.due) })),
      eight_d_reports: P.d8State().items.map((r) => { const s = P.d8Summary(r); return { id: r.id, title: r.title, pillar: P.PILLARS[r.pillar] || null, champion: or(r.champion), team: or(r.team), raised: or(r.raised), linked_analysis: or(r.rcaId), steps_done: s.done, steps_overdue: s.late, now_on: s.closed ? 'Closed' : `${P.D8_STEPS[s.cur][0]} ${P.D8_STEPS[s.cur][1]}`, steps: r.steps.map((x, i) => ({ step: `${P.D8_STEPS[i][0]} ${P.D8_STEPS[i][1]}`, status: P.D8_STATUS[x.status], overdue: !!P.d8Late(x), owner: or(x.owner), due: or(x.due), notes: or(x.notes) })) }; }),
      note: `8D steps are judged overdue against the board's date, ${S.meta.date}.`,
    };
  },
  ai_initiatives({ P }) {
    return { initiatives: P.aiState().items.map((r) => { const res = P.aiResult(r); return { name: r.name, pillar: P.PILLARS[r.pillar], stage: P.AI_STAGE[r.stage], change: P.AI_CHANGE[r.change], autonomy: P.AI_AUTONOMY[r.autonomy], owner: or(r.owner), approver: or(r.approver), risk_assessed: or(r.risk), output_checked_by: or(r.checker), measure: or(r.metric), unit: or(r.unit), baseline: n(r.baseline), target: n(r.target), actual: n(r.actual), result: res ? res[1] : null, in_use_since: or(r.since), finance_review: or(r.finance), next_review: or(r.review), flags: P.aiFlags(r).map((f) => ({ level: LEVEL[f[0]], flag: f[1] })), notes: or(r.notes) }; }) };
  },
};
function list(v) { return Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []; }

/* ---------- the other pages ---------- */
export function fmea({ S, P }, { only = 'all' } = {}) {
  const rows = S.rows.map((r, i) => ({ r, i, a: P.assess(r) }));
  const pick = { all: () => true, needs_action: (x) => x.a.need, open: (x) => x.a.need && x.r.act !== 'done', overdue: (x) => !!x.a.late }[only];
  const RANK = { H: 0, M: 1, L: 2, '': 3 };
  const order = P.useAP() ? (x, y) => RANK[x.a.ap] - RANK[y.a.ap] || y.a.rpn - x.a.rpn : (x, y) => y.a.rpn - x.a.rpn;
  return {
    process: or(S.meta.process), item: or(S.meta.item), revision: or(S.meta.rev), date: or(S.meta.date), owner: or(S.meta.owner), team: or(S.meta.team),
    rule: P.useAP() ? 'Action Priority High needs an action (AIAG and VDA)' : `RPN of ${P.threshold()} or more, or severity 9 or 10, needs an action`,
    totals: { failure_modes: rows.length, need_action: rows.filter((x) => x.a.need).length, not_finished: rows.filter((x) => x.a.need && x.r.act !== 'done').length, overdue: rows.filter((x) => x.a.late).length },
    items: rows.filter(pick).sort(order).map(({ r, i, a }) => ({ row: i + 1, step: or(r.step), function: or(r.func), failure_mode: or(r.mode), effect: or(r.effect), cause: or(r.cause), severity: n(r.s), occurrence: n(r.o), detection: n(r.d), rpn: a.rpn || null, action_priority: a.ap || null, needs_action: a.need, status: a.word, prevention: or(r.prev), detection_control: or(r.det), action: or(r.action), action_owner: or(r.owner), due: or(r.due), action_status: P.ACT[r.act] || null, overdue: !!a.late, revised_rpn: a.revised || null, revised_action_priority: a.revisedAp || null })),
  };
}

export function fta({ S, P }) {
  const A = P.analyse(), name = (k) => { const e = A.ev.map[k]; return e ? `${e.code ? `${e.code} ` : ''}${e.label}` : k; }, kids = (id) => S.nodes.filter((x) => x.parent === id), seen = new Set();
  const tree = (x) => { if (seen.has(x.id)) return null; seen.add(x.id); return x.kind === 'basic' ? { event: `${x.code ? `${x.code} ` : ''}${x.label}`, probability: P.okP(Number(x.p)) ? Number(x.p) : null, source: or(x.src) } : { event: x.label, gate: P.gateName(x), probability: A.nodeP[x.id] ?? null, inputs: kids(x.id).map(tree).filter(Boolean) }; };
  const problems = [...A.incomplete.map((x) => `"${x.label}" has no inputs yet`), ...A.badP.map((e) => `${name(e.key)} has no valid probability`), ...A.ev.clash.map((k) => `${k} is used with two different probabilities`), ...(A.capped ? ['The tree has too many combinations, so some were left out'] : [])];
  return {
    system: or(S.meta.system), probabilities_are: or(S.meta.unit), date: or(S.meta.date), owner: or(S.meta.owner),
    top_event: P.root().label, probability: A.top.p, probability_text: [P.fmtP(A.top.p), P.oneIn(A.top.p)].filter(Boolean).join(', '), method: A.top.exact ? 'exact' : 'upper bound',
    cut_sets_total: A.sets.length, cut_sets: A.sets.slice(0, 20).map((s) => ({ events: s.keys.map(name), probability: s.p })),
    contributors: A.imp.slice(0, 20).map((x) => ({ event: name(x.e.key), probability: P.okP(x.e.p) ? x.e.p : null, share_of_risk_percent: round(x.share * 100, 1), in_every_cut_set: x.all })),
    problems, tree: tree(P.root()),
  };
}

export function redx({ S, P }) {
  const I = P.isoplot(), M = P.multiVari(), B = P.bvc(), m = S.meta;
  const pc = list(S.pc).map((p) => ({ p, e: P.endCount(p.good, p.bad) })).sort((a, b) => b.e.n - a.e.n), clues = pc.filter((x) => x.e.n >= 6);
  return {
    problem: or(m.problem), green_y: or(m.greenY), unit: or(m.unit), target: n(m.target, 6), lower_limit: n(m.lsl, 6), upper_limit: n(m.usl, 6), owner: or(m.owner), date: or(m.date),
    measurement_check: I.ok ? { parts: I.n, ratio: round(I.ratio, 1), trusted: I.ratio >= 6, guide: 'A ratio of 6 or more, on at least 30 parts' } : null,
    multi_vari: M.top ? { largest_family: M.top.name, families: M.fam.map((f) => ({ family: f.name, average_range: round(f.v, 4), share_percent: round(f.share * 100, 0) })) } : null,
    red_x_candidate: clues[0]?.p.name ?? null,
    paired_comparisons: pc.map(({ p, e }) => ({ parameter: p.name, unit: or(p.unit), end_count: e.n, confidence_percent: P.confidence(e.n) || null, direction: e.dir || e.why || null, note: or(p.note), ...(P.sizeWarn(p.good, p.bad) ? { caution: P.sizeWarn(p.good, p.bad) } : {}) })),
    b_vs_c: B.ok ? { b: or(S.bc.bLabel), c: or(S.bc.cLabel), b_results: B.B, c_results: B.C, every_b_beats_every_c: B.allBetter, c_results_as_good_as_a_b: B.overlap, confidence_percent: B.allBetter ? round(B.conf, 1) : null } : null,
    note: 'An end count of 6 gives 90% confidence, 7 gives 95%, 10 gives 99% and 13 gives 99.9%.',
  };
}

export function bowtie({ S, P }, { only = 'all' } = {}) {
  const R = (s, l) => { const r = P.risk(s, l); return r ? { score: r.s, band: r.band[1] } : null; };
  const barrier = (b) => ({ barrier: b.name, type: P.lab(P.TYPES, b.type), status: P.lab(P.STATES, b.status), needs_attention: P.needsAttention(b), owner: or(b.owner), last_checked: or(b.checked), note: or(b.note), escalation_factors: b.esc.map((e) => ({ factor: e.text, open: P.efOpen(e), controls: e.controls.map((c) => `${c.name} (${P.lab(P.STATES, c.status).toLowerCase()})`) })) });
  const way = (p) => { const i = P.pathInfo(p); return { name: p.text, status: LEVEL[i.lvl], why: i.why, effective: i.n.effective, degraded: i.n.degraded, failed: i.n.failed, barriers: p.barriers.filter((b) => only === 'all' || P.needsAttention(b)).map(barrier) }; };
  const all = P.allBarriers().map((x) => x.b);
  return {
    hazard: or(S.meta.hazard), top_event: or(S.meta.topEvent), scope: or(S.meta.scope), owner: or(S.meta.owner), date: or(S.meta.date), minimum_effective_barriers: P.pathInfo({ barriers: [] }).min,
    totals: { barriers: all.length, effective: all.filter((b) => b.status === 'effective').length, need_attention: all.filter(P.needsAttention).length },
    threats: S.threats.map(way), consequences: S.cons.map((c) => ({ ...way(c), risk_before_barriers: R(c.sev, c.lik), risk_today: R(c.rsev, c.rlik) })),
  };
}

export function dmaic({ S, P }) {
  const A = P.analysis(), C = S.cap, M = S.meta, at = P.currentPhase(), t = A.t;
  const cap = (g) => { const c = P.capability(g, C.lsl, C.usl); return c.ok ? { measurements: c.n, mean: round(c.mean, 4), cp: round(c.cp), cpk: round(c.cpk), pp: round(c.pp), ppk: round(c.ppk), expected_ppm_out: round(c.ppm, 0), out_of_limits: c.actual, normal: c.ad ? c.ad.p >= 0.05 : null, meets_target: Number.isFinite(c.cpk) ? c.cpk >= C.target : null } : null; };
  const g = P.grrVerdict(C.grr);
  return {
    project: or(M.project), problem: or(M.problem), goal: or(M.goal), measure: or(M.metric), unit: or(M.unit), scope_in: or(M.scopeIn), scope_out: or(M.scopeOut), business_case: or(M.business), champion: or(M.champion), lead: or(M.lead), team: or(M.team), start: or(M.start), due: or(M.due),
    current_phase: at < 5 ? P.PHASES[at][1] : 'Closed',
    phases: S.phases.map((p, i) => ({ phase: P.PHASES[i][1], status: P.lab(P.PSTAT, p.status), passed_on: or(p.date), notes: or(p.notes), done: p.items.filter((x) => x.done).map((x) => x.text), still_to_do: p.items.filter((x) => !x.done).map((x) => x.text) })),
    result: { baseline_mean: round(A.mb, 3), after_mean: round(A.ma, 3), goal: round(A.goal, 3), better_is: A.lower ? 'lower' : 'higher', goal_met: A.met, improved: A.better, test: t.ok ? { method: "Welch's t-test", p_value: Number(t.p.toPrecision(3)), real_change: t.p < 0.05, difference: round(t.diff, 3), difference_95_percent_interval: [round(t.lo, 3), round(t.hi, 3)] } : { not_run: t.why }, data: S.data },
    capability: { characteristic: or(C.name), unit: or(C.unit), lower_limit: C.lsl, upper_limit: C.usl, target_cpk: C.target, baseline: cap(C.base), after: cap(C.after), gauge: g ? { grr_percent: C.grr.pct, categories: C.grr.ndc, verdict: g.word, date: or(C.grr.date) } : null },
    control_plan: S.control.map((c) => ({ what: c.what, how: or(c.how), specification: or(c.spec), frequency: or(c.freq), owner: or(c.owner), reaction: or(c.react) })),
  };
}

export function changes({ S, P }, { id, stage, only = 'all' } = {}) {
  const now = new Date(), tile = Object.fromEntries(P.TILES.map((t) => [t[0], t]));
  const short = (c) => { const s = P.nextStep(c, now); return { id: c.id, title: c.title, stage: P.STAGE[P.stageOf(c)], kind: c.kind, type: or(c.type), area: or(c.area), risk: P.RISK[c.risk] || 'Not rated', owner: or(c.owner), next_step: s.text, next_step_due: or(s.due), overdue: s.late, blocked: P.blocked(c) }; };
  if (id) {
    const c = S.changes.find((x) => x.id.toLowerCase() === id.trim().toLowerCase());
    if (!c) throw new Error(`There is no change ${id} in the backup. It has: ${S.changes.map((x) => x.id).join(', ') || 'none'}.`);
    const st = P.stageOf(c);
    return { ...short(c), description: or(c.desc), reason: or(c.reason), raised_by: or(c.raisedBy), raised: or(c.raised), wanted_by: or(c.wanted), temporary_until: or(c.end), impacts: P.IMPACTS.map(([k, name]) => ({ area: name, affected: or(c.impacts[k].a, 'not assessed'), note: or(c.impacts[k].note) })),
      customer_approval_needed: c.customer, customer_note: or(c.customerNote), approvals: c.approvals.map((a) => ({ role: a.role, name: or(a.name), decision: or(a.decision, 'waiting'), conditions: or(a.conditions), date: or(a.date) })), actions: c.actions.map((a) => ({ action: a.text, owner: or(a.owner), due: or(a.due), before_going_live: a.pre, done: or(a.done) })),
      stops_it_going_live: ['raised', 'assessed', 'await', 'approved'].includes(st) ? P.liveBlockers(c) : [], live_since: or(c.live), reversed: or(c.reversed), withdrawn: or(c.withdrawn), withdrawn_why: or(c.withdrawnWhy), review: c.review.worked ? { worked: c.review.worked, lessons: or(c.review.lessons), date: or(c.review.date) } : { due: or(c.review.due) } };
  }
  const test = { all: () => true, open: tile.open[3], awaiting_approval: tile.await[3], overdue: tile.overdue[3], blocked: P.blocked }[only];
  return {
    site: or(S.meta.site), totals: Object.fromEntries(P.TILES.map((t) => [t[1], S.changes.filter(t[3]).length])),
    items: P.registerOrder(S.changes, 'due').map((x) => x.c).filter((c) => test(c) && (!stage || P.stageOf(c) === stage)).map(short),
    note: 'Give an id for the full record of one change.',
  };
}

export function evidence({ S }, { tab, dataset } = {}) {
  const sets = Object.entries(S).flatMap(([t, d]) => (d && typeof d === 'object' && !Array.isArray(d) ? Object.entries(d).filter(([, h]) => Array.isArray(h) && h.length && h.at(-1) && Array.isArray(h.at(-1).rows)).map(([k, h]) => ({ tab: t, dataset: k, latest: h.at(-1), versions: h.length })) : []));
  const note = 'Only figures uploaded to the evidence dashboard are in the backup. The ones built into the page are not.';
  if (!dataset) return { datasets: sets.map((x) => ({ tab: x.tab, dataset: x.dataset, label: or(x.latest.label), uploaded: or(x.latest.ts), rows: x.latest.rows.length, versions: x.versions })), note };
  const found = sets.filter((x) => x.dataset === dataset && (!tab || x.tab === tab));
  if (!found.length) throw new Error(`There is no uploaded "${dataset}" dataset${tab ? ` on tab ${tab}` : ''} in the backup. It has: ${sets.map((x) => `${x.tab} ${x.dataset}`).join(', ') || 'none'}. ${note}`);
  if (found.length > 1) throw new Error(`"${dataset}" is on more than one tab. Also give tab: ${found.map((x) => x.tab).join(' or ')}.`);
  const x = found[0];
  return { tab: x.tab, dataset: x.dataset, uploaded: or(x.latest.ts), items: x.latest.rows };
}

/* ---------- every open action, from every page ---------- */
export function openActions(pages, { source, owner, overdue_only = false } = {}) {
  const now = today(), out = [];
  const add = (src, ref, action, who, due, status) => out.push({ source: src, ref, action, owner: or(who), due: /^\d{4}-\d{2}-\d{2}$/.test(due || '') ? due : null, status });
  if (pages.board) {
    const { S, P } = pages.board;
    S.rca.items.filter((r) => r.status !== 'closed').forEach((r) => add('board', `5 Whys: ${r.problem}`, r.action || 'Find the root cause and choose an action', r.actionOwner || r.owner, r.due, P.RCA_STATUS[r.status] || r.status));
    P.d8State().items.forEach((r) => r.steps.forEach((s, i) => { if (s.status !== 'done') add('board', `8D: ${r.title}`, `${P.D8_STEPS[i][0]} ${P.D8_STEPS[i][1]}`, s.owner || r.champion, s.due, P.D8_STATUS[s.status]); }));
    S.suggestions.filter((s) => !['implemented', 'closed', 'rejected'].includes(s.status)).forEach((s) => add('board', 'Suggestion', s.title, s.owner, s.due, P.SUGG[s.status] || s.status));
    P.aiState().items.filter((r) => r.stage !== 'stopped').forEach((r) => P.aiFlags(r).forEach((f) => add('board', `AI initiative: ${r.name}`, f[1], r.owner, /^Review overdue/.test(f[1]) ? r.review : '', LEVEL[f[0]])));
  }
  if (pages.fmea) {
    const { S, P } = pages.fmea;
    S.rows.forEach((r) => { const a = P.assess(r); if (['open', 'progress'].includes(r.act)) add('fmea', P.rowLabel(r), r.action || 'Action not described', r.owner, r.due, P.ACT[r.act]); else if (a.need && r.act !== 'done') add('fmea', P.rowLabel(r), r.action || `No action chosen yet (RPN ${a.rpn})`, r.owner, r.due, a.word); });
  }
  if (pages.moc) {
    const { S, P } = pages.moc, t = new Date();
    S.changes.forEach((c) => {
      const st = P.stageOf(c), ref = `${c.id}: ${c.title}`, open = c.actions.filter((a) => !a.done);
      if (['rejected', 'withdrawn'].includes(st)) return;
      open.forEach((a) => add('moc', ref, a.text, a.owner, a.due, a.pre ? 'Before going live' : 'Open'));
      // The change's own next step, worked out without its actions as those are listed above.
      const own = P.nextStep({ ...c, actions: [] }, t);
      if (st === 'closed' ? own.late : !(st !== 'live' && /^Ready/.test(own.text) && open.some((a) => a.pre))) add('moc', ref, own.text, c.owner, own.due, P.STAGE[st]);
    });
  }
  if (pages.bowtie) {
    const { P } = pages.bowtie;
    P.allBarriers().filter((x) => P.needsAttention(x.b)).forEach((x) => { const e = x.b.esc.filter(P.efOpen); add('bowtie', x.path.text, `${x.b.status === 'effective' ? 'Protect' : 'Restore'} barrier: ${x.b.name}` + (x.b.note ? `. ${x.b.note}` : '') + (e.length ? ` Open escalation factor: ${e.map((y) => y.text).join('; ')}` : ''), x.b.owner, '', P.lab(P.STATES, x.b.status)); });
  }
  if (pages.dmaic) {
    const { S, P } = pages.dmaic, at = P.currentPhase();
    if (at < 5) S.phases.forEach((p, i) => { if (i <= at) p.items.filter((x) => !x.done).forEach((x) => add('dmaic', `${S.meta.project || 'DMAIC project'}: ${P.PHASES[i][1]}`, x.text, S.meta.lead, S.meta.due, 'Checklist item, due with the project')); });
  }
  const who = owner?.trim().toLowerCase();
  const items = out.map((x) => ({ ...x, overdue: !!x.due && x.due < now })).filter((x) => (!source || x.source === source) && (!who || (x.owner || '').toLowerCase().includes(who)) && (!overdue_only || x.overdue))
    .sort((a, b) => ((a.due || '9999') < (b.due || '9999') ? -1 : (a.due || '9999') > (b.due || '9999') ? 1 : 0));
  return { judged_on: now, totals: { open: items.length, overdue: items.filter((x) => x.overdue).length, no_due_date: items.filter((x) => !x.due).length }, items, note: "Overdue is judged against today's date. The oldest due date is first and items with no date are last. Bowtie barriers have no due dates." };
}

/* ---------- overview and search ---------- */
export function overview(pages) {
  const o = {}, b = pages.board;
  if (b) {
    const p = BOARD.performance(b), s = BOARD.safety(b), c = BOARD.cost(b), l = BOARD.losses(b);
    o.board = { line: or(b.S.meta.line), shift: or(b.S.meta.shift), board_date: or(b.S.meta.date), days_since_last_accident: s.last_accident?.days_since ?? null, first_pass_yield_percent: p.first_pass_yield_percent, cost_variance_percent: c.total.variance_percent, on_time_delivery_percent: p.on_time_delivery_percent, oee_percent: p.oee_percent, largest_loss_by_minutes: l.six_big_losses[0].minutes ? l.six_big_losses[0].loss : null, tasks_short_of_cover: BOARD.skills(b).tasks.filter((t) => !t.enough_cover).map((t) => t.task) };
  }
  if (pages.moc) o.moc = changes(pages.moc).totals;
  if (pages.fmea) { const f = fmea(pages.fmea); o.fmea = { ...f.totals, highest: f.items[0] ? { failure_mode: f.items[0].failure_mode, rpn: f.items[0].rpn, action_priority: f.items[0].action_priority } : null }; }
  if (pages.fta) { const f = fta(pages.fta); o.fta = { top_event: f.top_event, probability: f.probability_text }; }
  if (pages.redx) { const r = redx(pages.redx); o.redx = { problem: r.problem, red_x_candidate: r.red_x_candidate }; }
  if (pages.bowtie) { const w = bowtie(pages.bowtie); o.bowtie = { top_event: w.top_event, ...w.totals }; }
  if (pages.dmaic) { const d = dmaic(pages.dmaic); o.dmaic = { project: d.project, current_phase: d.current_phase, due: d.due, goal_met: d.result.goal_met }; }
  if (pages.evidence) o.evidence = { uploaded_datasets: evidence(pages.evidence).datasets.length };
  const a = openActions(pages).totals;
  return { open_actions: a, pages: o };
}

export function search(pages, query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean), items = [];
  const walk = (page, v, where, label) => {
    if (typeof v === 'string') { if (!v.startsWith('data:') && words.every((w) => v.toLowerCase().includes(w))) items.push({ page, where, in: label && label !== v ? label : null, text: v.length > 600 ? `${v.slice(0, 600)}…` : v }); return; }
    if (!v || typeof v !== 'object') return;
    const own = Array.isArray(v) ? label : v.title || v.problem || v.name || v.mode || v.text || v.label || label;
    for (const [k, x] of Object.entries(v)) walk(page, x, Array.isArray(v) ? `${where}[${Number(k) + 1}]` : where ? `${where}.${k}` : k, own);
  };
  for (const [id, p] of Object.entries(pages)) walk(id, p.S, '', null);
  return { items };
}
