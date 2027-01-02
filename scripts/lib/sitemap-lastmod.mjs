// Adds <lastmod> to the built sitemap from the dateModified each page already states in its JSON-LD, so the two
// cannot disagree. A page that states no date gets no lastmod: never the build date.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const DATE = /"dateModified":\s*"(\d{4}-\d{2}-\d{2})"/g;

export function pageDate(html) {
  const blocks = html.match(/<script type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/g) || [];
  const dates = blocks.flatMap((b) => [...b.matchAll(DATE)].map((m) => m[1])).sort();
  return dates.at(-1) || null;
}

export function addLastmod(xml, dateFor) {
  return xml.replace(/<url><loc>([^<]+)<\/loc>/g, (all, loc) => {
    const date = dateFor(loc);
    return date ? `${all}<lastmod>${date}</lastmod>` : all;
  });
}

export function stampSitemap(dist) {
  const file = join(dist, 'sitemap-0.xml');
  const out = addLastmod(readFileSync(file, 'utf8'), (loc) => {
    const page = join(dist, new URL(loc).pathname, 'index.html');
    return existsSync(page) ? pageDate(readFileSync(page, 'utf8')) : null;
  });
  writeFileSync(file, out);
}
