// Consultant price ledger helpers (page 2). Rules (Plan 2026-12-20, consultants-3): only a provider's own published
// price enters a row; a pricing model gets a range only when at least MIN_PROVIDERS different providers state it;
// every figure on a page is computed here from data/consultants.json, never typed.
import file from '../../data/consultants.json' with { type: 'json' };

export const CONSULTANTS = file;
export const MIN_PROVIDERS = 3;
export const MODELS = [
  { id: 'hourly', label: 'Hourly', unit: 'per hour' },
  { id: 'project', label: 'Fixed-price project', unit: 'one-time' },
  { id: 'monthly', label: 'Monthly retainer or subscription', unit: 'per month' },
];
const ISO = /^\d{4}-\d{2}-\d{2}$/;

// Dollar amounts in a quote. Handles "$5,000", "$15-25K" (both ends in thousands) and "$1.5K".
export function amounts(quote) {
  const out = [];
  for (const m of quote.matchAll(/\$\s?(\d[\d,]*(?:\.\d+)?)(?:\s?[-\u2013]\s?\$?(\d[\d,]*(?:\.\d+)?))?\s?([Kk])?\b/g)) {
    const mult = m[3] ? 1000 : 1;
    for (const v of [m[1], m[2]]) if (v) out.push(Math.round(Number(v.replace(/,/g, '')) * mult));
  }
  return out;
}

const median = (a) => {
  const s = [...a].sort((x, y) => x - y), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

// Stats for one model. Each provider counts once, with its lowest counted starting price in that model.
export function modelStats(data, model) {
  const per = [];
  for (const p of data.providers) {
    const rows = p.rows.filter((r) => r.model === model && r.in_range);
    if (!rows.length) continue;
    per.push({ name: p.name, start: Math.min(...rows.map((r) => r.low)) });
  }
  if (per.length < MIN_PROVIDERS) return { model, providers: per.length, computable: false, reason: `only ${per.length} provider${per.length === 1 ? '' : 's'} state${per.length === 1 ? 's' : ''} this model (at least ${MIN_PROVIDERS} needed)` };
  const starts = per.map((x) => x.start);
  return { model, providers: per.length, computable: true, lowest: Math.min(...starts), median: median(starts), highest: Math.max(...starts) };
}

export const usd = (n) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
export const priceText = (r) => (r.high == null ? `from ${usd(r.low)}` : r.low === r.high ? usd(r.low) : `${usd(r.low)} to ${usd(r.high)}`);

export function validateConsultants(data = CONSULTANTS) {
  const bad = [];
  const ids = new Set();
  for (const p of data.providers) {
    if (ids.has(p.id)) bad.push(`${p.id}: duplicate provider`);
    ids.add(p.id);
    if (!p.rows?.length) bad.push(`${p.id}: no rows`);
    for (const [i, r] of (p.rows ?? []).entries()) {
      const w = `${p.id} row ${i + 1}`;
      if (!(r.low >= 0)) bad.push(`${w}: low must be a number >= 0`);
      if (r.high != null && !(r.high >= r.low)) bad.push(`${w}: high must be null or >= low`);
      if (!r.model || !r.service || !r.unit || !r.includes) bad.push(`${w}: model, service, unit and includes are required`);
      if (r.in_range === false && !r.note) bad.push(`${w}: a row left out of ranges needs a note saying why`);
      const s = r.source;
      if (!s?.quote || !s?.field) bad.push(`${w}: source needs field and quote`);
      else if (!/^https:\/\//.test(s.url ?? '')) bad.push(`${w}: source url must be https`);
      if (!ISO.test(s?.date ?? '')) bad.push(`${w}: source date must be YYYY-MM-DD`);
      // The quote must hold the number the row claims, so a typo in either shows up.
      if (s?.quote) {
        const nums = amounts(s.quote);
        if (!nums.includes(r.low)) bad.push(`${w}: low ${r.low} is not an amount in its quote`);
        if (r.high != null && !nums.includes(r.high)) bad.push(`${w}: high ${r.high} is not an amount in its quote`);
      }
    }
  }
  return bad;
}
