// Cost engine for the price-and-limits ledger (Liifu's own; Site A's engine is receptionist-specific).
// Rules (Plan 2026-12-20): every number a page shows comes from here, computed from data/ledger.json and
// data/assumptions.json. A price that was not read gives null with a reason, never a guess. A vendor is called
// cheaper than another only in the same currency and only when the high end is below the other's low end.
import ledgerFile from '../../data/ledger.json' with { type: 'json' };
import assumptionsFile from '../../data/assumptions.json' with { type: 'json' };

export const LEDGER = ledgerFile;
export const ASSUMPTIONS = assumptionsFile;

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const CURRENCIES = new Set(['USD', 'EUR']);

// Units one workflow run uses at the low and high end of what the vendor's own rule allows.
export function unitsPerRun(vendor, steps) {
  const u = vendor.units_per_run;
  if (u.kind === 'per_run') return { low: 1, high: 1 };
  if (u.kind === 'per_step') return { low: steps + (u.low_extra ?? 0), high: steps + (u.high_extra ?? 0) };
  throw new Error(`ledger: unknown units_per_run kind for ${vendor.id}`);
}

// Cost of one plan for `need` units a month under one billing view; { cost, tier, floor } or { reason }.
// plan.extra: the vendor sells extra units at a published markup over the plan's own unit price (block, factor).
// plan.extra_unpriced: the vendor sells extra units at a higher rate it does not publish. The cost shown is then
// the next plan size, marked "up to": `floor` is the least a smaller size plus extras could cost.
export function planCost(plan, need, billing) {
  const tiers = [...plan.tiers].sort((a, b) => a.units - b.units);
  const cents = (n) => Math.round(n * 100) / 100;
  const n = (x) => x.toLocaleString('en-US');
  const covering = tiers.find((t) => t.units >= need);
  let best = covering && covering[billing] != null ? { cost: covering[billing], tier: `${plan.plan}, up to ${n(covering.units)}` } : null;
  const below = tiers.filter((t) => t.units < need && t[billing] != null);
  if (plan.extra) {
    for (const t of below) {
      const units = Math.ceil((need - t.units) / plan.extra.block) * plan.extra.block;
      const cost = cents(t[billing] + units * (t[billing] / t.units) * plan.extra.factor);
      if (!best || cost < best.cost) best = { cost, tier: `${plan.plan}, ${n(t.units)} included plus ${n(units)} extra` };
    }
  }
  if (best) {
    const floors = plan.extra_unpriced ? below.map((t) => cents((t[billing] * need) / t.units)) : [];
    return { ...best, floor: Math.min(best.cost, ...floors) };
  }
  if (covering) return { reason: `${plan.plan}: ${billing} price at ${n(covering.units)} units not read` };
  const top = tiers.at(-1);
  if (top.overage_per_unit != null && top[billing] != null) {
    const cost = cents(top[billing] + (need - top.units) * top.overage_per_unit);
    return { cost, floor: cost, tier: `${plan.plan}, ${n(top.units)} included plus overage` };
  }
  if (top[billing] == null) return { reason: `${plan.plan}: ${billing} price not read` };
  return { reason: `${plan.plan}: more than ${n(top.units)} units, no extra-usage price` };
}

function cheapest(plans, need, billing, steps) {
  let best = null;
  let floor = Infinity;
  const reasons = [];
  // Self-hosted licences are not cloud prices (hosting cost is extra), so they never enter a cloud cost.
  // A plan with a step limit (plan.max_steps: action steps per workflow) cannot run a longer workflow at any price.
  for (const p of plans.filter((x) => (x.hosting ?? 'cloud') === 'cloud' && !(x.max_steps < steps))) {
    const r = planCost(p, need, billing);
    if (r.cost == null) { reasons.push(r.reason); continue; }
    floor = Math.min(floor, r.floor);
    if (!best || r.cost < best.cost) best = r;
  }
  return best ? { ...best, floor } : { reasons };
}

// Cost of one vendor at `runs` workflow runs a month: { low, high, lowTier, highTier, computable, reasons }.
export function vendorCost(vendor, runs, billing, steps = ASSUMPTIONS.steps_per_run) {
  if (vendor.not_computable_reason) return { low: null, high: null, computable: false, reasons: [vendor.not_computable_reason] };
  const per = unitsPerRun(vendor, steps);
  const lo = cheapest(vendor.plans, runs * per.low, billing, steps);
  const hi = cheapest(vendor.plans, runs * per.high, billing, steps);
  if (lo.cost == null || hi.cost == null) return { low: null, high: null, computable: false, reasons: [...new Set([...(lo.reasons ?? []), ...(hi.reasons ?? [])])] };
  return { low: lo.floor, high: hi.cost, lowTier: lo.tier, highTier: hi.tier, upTo: lo.floor < lo.cost || hi.floor < hi.cost, computable: true, reasons: [] };
}

// 'cheaper' only if same currency, both computable and a.high < b.low; otherwise 'similar' or 'not comparable'.
export function compare(a, aCur, b, bCur) {
  if (!a.computable || !b.computable || aCur !== bCur) return 'not comparable';
  if (a.high < b.low) return 'cheaper';
  if (b.high < a.low) return 'dearer';
  return 'similar';
}

// Names whose cost range nobody beats (A beats B only when A.high < B.low), per currency.
// entries: [{ name, currency, cost }]; only computable costs take part.
export function lowestGroup(entries) {
  const out = {};
  for (const cur of new Set(entries.map((e) => e.currency))) {
    const c = entries.filter((e) => e.currency === cur && e.cost.computable);
    out[cur] = c.filter((e) => !c.some((o) => o !== e && o.cost.high < e.cost.low)).map((e) => e.name);
  }
  return out;
}

export const money = (n, cur) => {
  if (n == null) return 'not read';
  const sym = cur === 'EUR' ? '€' : '$';
  const dec = Number.isInteger(n) ? 0 : 2;
  return sym + n.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
};
export const range = (c, cur) => (!c.computable ? 'not computable' : c.upTo ? `up to ${money(c.high, cur)}` : c.low === c.high ? money(c.low, cur) : `${money(c.low, cur)} to ${money(c.high, cur)}`);

// Table for a page: one row per vendor, one cell per scenario and billing view.
export function costTable(ledger = LEDGER, assumptions = ASSUMPTIONS) {
  return ledger.vendors.map((v) => ({
    vendor: v,
    cells: assumptions.scenarios_runs_per_month.map((runs) => Object.fromEntries(assumptions.billing_views.map((b) => [b, vendorCost(v, runs, b, assumptions.steps_per_run)]))),
  }));
}

// Data guard: returns a list of problems (empty = fine). Run by tests on the real data.
export function validateLedger(ledger = LEDGER) {
  const bad = [];
  const src = (s, where) => {
    if (!s || !s.quote || !s.field) bad.push(`${where}: source needs field and quote`);
    else if (!/^https:\/\//.test(s.url ?? '')) bad.push(`${where}: source url must be https`);
    if (!ISO.test(s?.date ?? '')) bad.push(`${where}: source date must be YYYY-MM-DD`);
  };
  for (const v of ledger.vendors) {
    const w = v.id;
    if (!CURRENCIES.has(v.currency)) bad.push(`${w}: currency must be USD or EUR`);
    src({ field: 'unit rule', ...v.unit_rule }, `${w} unit rule`);
    if (!v.unit_rule?.text) bad.push(`${w}: unit rule text missing`);
    if (!v.not_computable_reason && !v.plans.length) bad.push(`${w}: no plans and no not_computable_reason`);
    for (const p of v.plans) {
      const pw = `${w}/${p.plan}`;
      if (!ISO.test(p.checked_on ?? '')) bad.push(`${pw}: checked_on must be YYYY-MM-DD`);
      if (!p.sources?.length) bad.push(`${pw}: no sources`);
      p.sources?.forEach((s, i) => src(s, `${pw} source ${i + 1}`));
      if (!p.tiers?.length) bad.push(`${pw}: no tiers`);
      let prev = 0;
      for (const t of p.tiers ?? []) {
        if (!(t.units > prev)) bad.push(`${pw}: tiers must ascend (units ${t.units})`);
        prev = t.units;
        for (const k of ['monthly', 'annual', 'overage_per_unit']) if (t[k] != null && !(t[k] >= 0)) bad.push(`${pw}: ${k} must be a number >= 0 or null`);
      }
    }
  }
  return bad;
}
