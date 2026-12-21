// Rules in src/lib/consultants.mjs: one provider counts once per model, ranges need 3 providers, quotes must hold the numbers.
import { modelStats, validateConsultants, priceText, usd, amounts, CONSULTANTS, MIN_PROVIDERS } from '../../src/lib/consultants.mjs';
const src = { field: 'price', quote: 'from $100', url: 'https://example.com', date: '2026-12-20', method: 'read on the page' };
const row = (model, low, high = null, extra = {}) => ({ model, service: 's', low, high, unit: 'u', includes: 'i', in_range: true, source: { ...src, quote: `$${low}${high ? ` to $${high}` : ''}` }, ...extra });
export const consultants = {
  name: 'consultants',
  async run({ check }) {
    const d = (rows) => ({ providers: rows.map((r, i) => ({ id: `p${i}`, name: `P${i}`, rows: r })) });
    const three = d([[row('hourly', 100)], [row('hourly', 200, 300)], [row('hourly', 150)]]);
    const s = modelStats(three, 'hourly');
    check('three providers make a range', s.computable && s.lowest === 100 && s.median === 150 && s.highest === 200);
    check('two providers are not computable, with a reason', modelStats(d([[row('hourly', 100)], [row('hourly', 200)]]), 'hourly').computable === false);
    check('a provider counts once with its lowest start', modelStats(d([[row('hourly', 100), row('hourly', 900)], [row('hourly', 200)], [row('hourly', 300)]]), 'hourly').lowest === 100 && modelStats(d([[row('hourly', 100), row('hourly', 900)], [row('hourly', 200)], [row('hourly', 300)]]), 'hourly').providers === 3);
    check('rows left out of ranges are not counted', modelStats(d([[row('hourly', 100)], [row('hourly', 200)], [row('hourly', 300, null, { in_range: false, note: 'n' })]]), 'hourly').computable === false);
    check('median of an even count averages the middle two', modelStats(d([[row('project', 100)], [row('project', 200)], [row('project', 300)], [row('project', 400)]]), 'project').median === 250);
    check('minimum providers is 3', MIN_PROVIDERS === 3);
    check('price text: range, from, single', priceText({ low: 500, high: 5000 }) === '$500 to $5,000' && priceText({ low: 390, high: null }) === 'from $390' && priceText({ low: 150, high: 150 }) === '$150' && usd(1200) === '$1,200');
    check('amounts reads $5,000, $15-25K and $1.5K', JSON.stringify(amounts('from $5,000 or ($15-25K) plus $30-55K/year and $1.5K')) === JSON.stringify([5000, 15000, 25000, 30000, 55000, 1500]));
    check('real consultant data passes the guard', validateConsultants(CONSULTANTS).length === 0);
    const wrong = JSON.parse(JSON.stringify(CONSULTANTS));
    wrong.providers[0].rows[0].low = 2400;
    check('guard fails a number that is not in its quote', validateConsultants(wrong).length > 0);
    const noWhy = JSON.parse(JSON.stringify(CONSULTANTS));
    noWhy.providers.flatMap((p) => p.rows).find((r) => r.in_range === false).note = '';
    check('guard fails a left-out row with no reason', validateConsultants(noWhy).length > 0);
    const http = JSON.parse(JSON.stringify(CONSULTANTS));
    http.providers[1].rows[0].source.url = 'http://x.com';
    check('guard fails a non-https source', validateConsultants(http).length > 0);
  },
};
