// The figure on each home page box (playbook 7.1): computed from the data of the page the box links to. Every such
// page calls checkTile() with the figure it renders itself, so the build fails if the home page would show another one.
import { costTable } from './ledger.mjs';
import { checkedSpan } from './versus.mjs';
import CONSULTANTS from '../../data/consultants.json' with { type: 'json' };
import COMPANIES from '../../data/companies.json' with { type: 'json' };

// lowest dollar price above zero for the fixed workflow at the middle run count, billed annually
export const lowestPaid = (rows) => Math.min(...rows.filter((r) => r.vendor.currency === 'USD').map((r) => r.cells[1].annual).filter((c) => c.computable && c.high > 0).map((c) => c.high));

// comparison boxes show the read dates of the vendors the page compares
const COMPARE = {
  '/make-vs-zapier/': ['make', 'zapier'],
  '/n8n-vs-make/': ['n8n', 'make'],
  '/n8n-alternatives/': ['n8n', 'make', 'zapier', 'activepieces'],
};

export function tileFrom(path) {
  if (COMPARE[path]) return checkedSpan(COMPARE[path]).text;
  if (path === '/zapier-alternatives/') return lowestPaid(costTable());
  if (path === '/ai-automation-consultant/') return CONSULTANTS.providers.length;
  if (path === '/ai-agent-development-companies/') return COMPANIES.companies.length;
  if (path === '/workflow-automation-cost/') return costTable().filter((r) => !r.vendor.not_computable_reason).length;
  return null;
}

export function checkTile(path, own) {
  const t = tileFrom(path);
  if (t === null) throw new Error(`tilefrom: no box figure defined for ${path}`);
  if (own !== t) throw new Error(`tilefrom: ${path}: the home box would say ${t}, the page itself has ${own}`);
}
