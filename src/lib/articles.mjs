// Every page with an author byline, read from the page sources at build time, so the author page's list and the 404 page
// can never miss a new page (copied from Site A, Plan 213ip-174). The label is the page's own breadcrumb name.
const BYLINE = /class="byline">By <a href="\/author\/oded-vilner\/">/;

// sources: { '../pages/<slug>.astro': '<file text>' } -> [{ href, label }], A to Z
export function articlesFrom(sources) {
  const out = [];
  for (const [file, text] of Object.entries(sources)) {
    if (!BYLINE.test(text)) continue;
    const href = `/${file.split('/').pop().replace(/\.astro$/, '')}/`;
    const names = [...text.matchAll(/'@type': 'ListItem', position: \d+, name: '([^']+)', item: url\b/g)].map((m) => m[1]);
    if (names.length !== 1) throw new Error(`${file}: byline but ${names.length} breadcrumb names for the page itself (needs 1)`);
    out.push({ href, label: names[0] });
  }
  return out.sort((a, b) => a.label.localeCompare(b.label, 'en'));
}
