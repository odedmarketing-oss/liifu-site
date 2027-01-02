import { pageDate, addLastmod } from '../../scripts/lib/sitemap-lastmod.mjs';

export const sitemaplastmod = {
  name: 'sitemaplastmod',
  async run({ check }) {
    const page = '<script type="application/ld+json">{"@type":"Article","datePublished":"2026-01-01","dateModified":"2026-02-03"}</script>';
    check('takes dateModified from JSON-LD', pageDate(page) === '2026-02-03');
    check('no JSON-LD date gives none', pageDate('<p>"dateModified":"2026-02-03"</p>') === null);
    const xml = '<urlset><url><loc>https://x.test/a/</loc></url><url><loc>https://x.test/b/</loc></url></urlset>';
    const out = addLastmod(xml, (loc) => (loc.endsWith('/a/') ? '2026-02-03' : null));
    check('dates only the page that states one', out === '<urlset><url><loc>https://x.test/a/</loc><lastmod>2026-02-03</lastmod></url><url><loc>https://x.test/b/</loc></url></urlset>');
  },
};
