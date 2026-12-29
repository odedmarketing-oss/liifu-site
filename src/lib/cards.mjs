// Usage cards and the runs-by-billing table, built from the ledger for any set of tools (Finder.astro, RunsTable.astro).
// Cards: per tool and picker choice, the price, how it adds up, and its place in cost order. Dollar tools come first
// by cost, then euro prices (never ranked against dollars), then tools with no computable price.
import { affOf } from './affiliate.mjs';
import { LEDGER, ASSUMPTIONS, costTable, range, lowestGroup } from './ledger.mjs';

export const runs = ASSUMPTIONS.scenarios_runs_per_month;
export const views = ASSUMPTIONS.billing_views;
const fmt = (n) => n.toLocaleString('en-US');
export const rowsFor = (ids) => costTable().filter((r) => !ids || ids.includes(r.vendor.id));
export const tierText = (x) => (x.lowTier === x.highTier ? x.lowTier : `${x.lowTier} to ${x.highTier}`);

export function cardsFor(ids) {
  const rows = rowsFor(ids);
  const cardBy = (row) => Object.fromEntries(runs.flatMap((r, i) => views.map((b) => {
    const x = row.cells[i][b];
    const usd = rows.filter((o) => o.vendor.currency === 'USD').map((o) => ({ name: o.vendor.name, currency: 'USD', cost: o.cells[i][b] }));
    // a "lowest" mark needs at least two dollar prices to choose between
    const lowest = row.vendor.currency === 'USD' && usd.filter((o) => o.cost.computable).length > 1 && (lowestGroup(usd).USD ?? []).includes(row.vendor.name);
    const rank = (o) => { const c = o.cells[i][b]; return [!c.computable ? 2 : o.vendor.currency === 'USD' ? 0 : 1, c.computable ? c.high : 0, c.computable ? c.low : 0]; };
    const sorted = [...rows].sort((a, c) => { const A = rank(a), C = rank(c); return A[0] - C[0] || A[1] - C[1] || A[2] - C[2]; });
    // price bar, as on Site A: dollar prices against the dearest one at the same runs and billing; euros get none
    const top = Math.max(0, ...usd.filter((o) => o.cost.computable).map((o) => o.cost.high));
    const pct = (n) => Math.round((n / top) * 1000) / 10;
    const bar = row.vendor.currency === 'USD' && x.computable && top > 0 && usd.filter((o) => o.cost.computable).length > 1 ? { solid: pct(x.low), span: Math.max(0, Math.round((pct(x.high) - pct(x.low)) * 10) / 10) } : null;
    return [`${r}-${b}`, {
      bar,
      order: sorted.indexOf(row),
      ribbon: lowest ? 'Lowest dollar price we could compute' : null,
      computable: x.computable,
      amount: range(x, row.vendor.currency),
      suffix: x.computable ? `a month at ${fmt(r)} runs, billed ${b === 'annual' ? 'annually' : 'monthly'}` : `at ${fmt(r)} runs, billed ${b === 'annual' ? 'annually' : 'monthly'}`,
      how: x.computable ? `Plan: ${tierText(x)}` : x.reasons.join('; '),
    }];
  })));
  return rows.map((row) => {
    const v = row.vendor;
    const freePlan = v.plans.find((p) => p.plan === 'Free');
    const free = freePlan?.tiers[0];
    return {
      id: v.id, name: v.name, by: cardBy(row),
      aff: affOf(v.id),
      url: v.plans[0]?.sources[0]?.url ?? v.unit_rule.url,
      facts: [
        ...(v.not_computable_reason ? [] : [{ label: 'Counts', text: `${v.unit}s` }]),
        // only when the ledger has a free cloud plan row; nothing is said about tools without one
        ...(free ? [{ label: 'Free plan', text: `${fmt(free.units)} ${v.unit}s a month${freePlan.max_steps === 1 ? ', two-step Zaps only' : ''}` }] : []),
        { label: 'Currency', text: v.currency === 'EUR' ? 'euros, not converted' : 'US dollars' },
      ],
    };
  });
}
export const ledgerDates = (ids) => LEDGER.vendors.filter((v) => !ids || ids.includes(v.id)).flatMap((v) => [v.unit_rule.date, ...v.plans.flatMap((p) => [p.checked_on, ...p.sources.map((s) => s.date)])]).sort();
