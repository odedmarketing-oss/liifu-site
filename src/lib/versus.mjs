// Shared helpers for the comparison pages. Figures only come from the ledger.
import { LEDGER, vendorCost, range, money } from './ledger.mjs';

export const fmt = (n) => n.toLocaleString('en-US');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const longDate = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${MONTHS[m - 1]} ${d}, ${y}`; };
export const vendor = (id) => LEDGER.vendors.find((v) => v.id === id);
export const cost = (id, runs, steps, billing = 'annual') => vendorCost(vendor(id), runs, billing, steps);
export const show = (id, c) => range(c, vendor(id).currency);
export const sourcesOf = (ids) => ids.map(vendor).map((v) => ({
  v,
  rows: [{ field: 'unit rule', ...v.unit_rule, method: 'read on the page' }, ...v.plans.flatMap((p) => p.sources.map((s) => ({ ...s, plan: p.plan })))],
}));
export const checkedSpan = (ids) => {
  const d = ids.map(vendor).flatMap((v) => v.plans.map((p) => p.checked_on)).sort();
  const [a, b] = [longDate(d[0]), longDate(d.at(-1))];
  return { first: a, text: a === b ? b : `${a} to ${b}`, lastIso: d.at(-1) };
};
// The page declares its own breadcrumb item literally: articles.mjs reads the name from the page source.
export const articleLd = (headline, published, modified, crumb) => ({ '@context': 'https://schema.org', '@graph': [
  { '@type': 'Article', '@id': `${crumb.item}#article`, headline, datePublished: published, dateModified: modified, inLanguage: 'en-US', mainEntityOfPage: crumb.item, author: { '@type': 'Person', name: 'Oded Vilner', url: 'https://liifu.com/author/oded-vilner/' }, publisher: { '@id': 'https://liifu.com/#organization' } },
  { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Liifu', item: 'https://liifu.com/' }, { '@type': 'ListItem', position: 2, name: 'Software', item: 'https://liifu.com/software/' }, crumb] },
] });
