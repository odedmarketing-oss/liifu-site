// Rules in src/lib/companies.mjs: alphabetical, quotes hold their numbers and stack names, price summary needs 3 companies.
import { counts, priceSummary, validateCompanies, COMPANIES, MIN_COMPANIES } from '../../src/lib/companies.mjs';
const fact = (q) => ({ quote: q, url: 'https://example.com', date: '2026-12-21' });
const co = (id, name, extra = {}) => ({ id, name, builds: fact('b'), price: null, stack: null, steps: null, ...extra });
const priced = (low) => ({ rows: [{ label: 'l', low, high: null, ...fact(`from $${low}`) }] });
export const companies = {
  name: 'companies',
  async run({ check }) {
    const d = (cs) => ({ companies: cs });
    check('minimum companies is 3', MIN_COMPANIES === 3);
    check('two priced companies are not computable', priceSummary(d([co('a', 'A', { price: priced(1) }), co('b', 'B', { price: priced(2) }), co('c', 'C')])).computable === false);
    const s = priceSummary(d([co('a', 'A', { price: priced(1000) }), co('b', 'B', { price: priced(3000) }), co('c', 'C', { price: priced(2000) })]));
    check('three priced companies make a summary', s.computable && s.lowest === 1000 && s.highest === 3000);
    check('a text-only price does not count as a figure', counts(d([co('a', 'A', { price: { rows: [], text: fact('tens of thousands') } })])).numericPrice === 0 && counts(d([co('a', 'A', { price: { rows: [], text: fact('x') } })])).statePrice === 1);
    check('real company data passes the guard', validateCompanies(COMPANIES).length === 0);
    check('guard fails out-of-order companies', validateCompanies(d([co('b', 'B'), co('a', 'A')])).length > 0);
    const wrong = JSON.parse(JSON.stringify(COMPANIES));
    wrong.companies.find((c) => c.price?.rows?.length).price.rows[0].low = 4999;
    check('guard fails a number that is not in its quote', validateCompanies(wrong).length > 0);
    const noTerm = JSON.parse(JSON.stringify(COMPANIES));
    noTerm.companies.find((c) => c.stack).stack.terms.push('Zzzz');
    check('guard fails a stack name that is not in its quote', validateCompanies(noTerm).length > 0);
    const http = JSON.parse(JSON.stringify(COMPANIES));
    http.companies[0].builds.url = 'http://x.com';
    check('guard fails a non-https source', validateCompanies(http).length > 0);
  },
};
