// Self-test: every rule must fail a bad page and pass a good one. Run: npm test
// Fixtures are built in a temp folder and never reach dist/ or the live site.
import { html, makeSite, run, runAsync, expectRun, check, summary } from './lib.mjs';
import { dist } from './cases/dist.mjs';
import { schema } from './cases/schema.mjs';
import { duplicates } from './cases/duplicates.mjs';
import { links } from './cases/links.mjs';
import { indexnow } from './cases/indexnow.mjs';
import { ledger } from './cases/ledger.mjs';
import { consultants } from './cases/consultants.mjs';
import { companies } from './cases/companies.mjs';
import { ledgerdates } from './cases/ledgerdates.mjs';
import { consent } from './cases/consent.mjs';
import { prepass } from './cases/prepass.mjs';
import { scanpages } from './cases/scanpages.mjs';
import { ledgerage } from './cases/ledgerage.mjs';
import { tilefrom } from './cases/tilefrom.mjs';
import { sitemaplastmod } from './cases/sitemaplastmod.mjs';

const cases = [dist, schema, duplicates, links, indexnow, consent, ledger, consultants, companies, ledgerdates, prepass, scanpages, ledgerage, tilefrom, sitemaplastmod];
const only = process.argv[2];
for (const c of cases) {
  if (only && c.name !== only) continue;
  console.log(c.name);
  await c.run({ html, makeSite, run, runAsync, expectRun, check });
}
process.exit(summary() ? 1 : 0);
