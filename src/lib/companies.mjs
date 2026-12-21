// AI agent development company ledger helpers (page 3). Rules (brief ai-agent-development-companies, Plan 2026-12-20):
// only a company's own page is a source; a price summary needs at least MIN_COMPANIES companies with comparable figures;
// every count on a page is computed here from data/companies.json, never typed.
import file from '../../data/companies.json' with { type: 'json' };

export const COMPANIES = file;
export const MIN_COMPANIES = 3;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const FIELDS = ['builds', 'price', 'stack', 'steps'];

export function counts(data = COMPANIES) {
  const cs = data.companies;
  return {
    total: cs.length,
    statePrice: cs.filter((c) => c.price).length,
    numericPrice: cs.filter((c) => c.price?.rows?.length).length,
    nameStack: cs.filter((c) => c.stack).length,
    stateSteps: cs.filter((c) => c.steps).length,
  };
}

// Price summary only when at least MIN_COMPANIES companies state figures; each company counts once, by its lowest starting figure.
export function priceSummary(data = COMPANIES) {
  const per = data.companies.filter((c) => c.price?.rows?.length).map((c) => ({ name: c.name, start: Math.min(...c.price.rows.map((r) => r.low)) }));
  if (per.length < MIN_COMPANIES) return { computable: false, companies: per.length, reason: `only ${per.length} compan${per.length === 1 ? 'y states' : 'ies state'} dollar figures (at least ${MIN_COMPANIES} needed)` };
  const s = per.map((x) => x.start).sort((a, b) => a - b);
  return { computable: true, companies: per.length, lowest: s[0], highest: s.at(-1) };
}

export const usd = (n) => '$' + n.toLocaleString('en-US');

function checkFact(w, x, bad) {
  if (!x?.quote) { bad.push(`${w}: quote required`); return; }
  if (!/^https:\/\//.test(x.url ?? '')) bad.push(`${w}: source url must be https`);
  if (!ISO.test(x.date ?? '')) bad.push(`${w}: date must be YYYY-MM-DD`);
}

export function validateCompanies(data = COMPANIES) {
  const bad = [];
  const ids = new Set();
  const names = data.companies.map((c) => c.name.toLowerCase());
  if (names.join('|') !== [...names].sort().join('|')) bad.push('companies must be in alphabetical order (no ranking)');
  for (const c of data.companies) {
    if (ids.has(c.id)) bad.push(`${c.id}: duplicate company`);
    ids.add(c.id);
    if (!FIELDS.some((f) => c[f])) bad.push(`${c.id}: no stated fact`);
    for (const f of ['builds', 'steps']) if (c[f]) checkFact(`${c.id} ${f}`, c[f], bad);
    if (c.stack) {
      checkFact(`${c.id} stack`, c.stack, bad);
      if (!c.stack.terms?.length) bad.push(`${c.id} stack: terms required`);
      for (const t of c.stack.terms ?? []) if (!c.stack.quote.toLowerCase().includes(t.toLowerCase())) bad.push(`${c.id} stack: "${t}" is not in its quote`);
    }
    if (c.price) {
      if (!c.price.rows?.length && !c.price.text) bad.push(`${c.id} price: needs rows or text`);
      if (c.price.text) checkFact(`${c.id} price text`, c.price.text, bad);
      for (const [i, r] of (c.price.rows ?? []).entries()) {
        const w = `${c.id} price row ${i + 1}`;
        checkFact(w, r, bad);
        if (!r.label) bad.push(`${w}: label required`);
        if (!(r.low >= 0) || (r.high != null && !(r.high >= r.low))) bad.push(`${w}: low/high invalid`);
        const nums = [...(r.quote ?? '').matchAll(/\$\s?([\d,]+)/g)].map((m) => Number(m[1].replace(/,/g, '')));
        if (!nums.includes(r.low)) bad.push(`${w}: low ${r.low} is not an amount in its quote`);
        if (r.high != null && !nums.includes(r.high)) bad.push(`${w}: high ${r.high} is not an amount in its quote`);
      }
    }
  }
  return bad;
}
