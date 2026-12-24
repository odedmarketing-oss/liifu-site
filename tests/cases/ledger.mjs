// Rules in src/lib/ledger.mjs: cost engine, "not read" handling, cheaper-only-when-ranges-do-not-overlap, data guard.
import { lowestGroup, planCost, vendorCost, unitsPerRun, compare, validateLedger, money, range, LEDGER } from '../../src/lib/ledger.mjs';
const plan = (tiers, name = 'P') => ({ plan: name, tiers });
export const ledger = {
  name: 'ledger',
  async run({ check }) {
    const t1 = plan([{ units: 100, monthly: 10, annual: 8 }, { units: 1000, monthly: 50, annual: 40 }]);
    check('smallest covering tier is used', planCost(t1, 150, 'monthly').cost === 50);
    check('exact tier limit is covered', planCost(t1, 100, 'annual').cost === 8);
    check('missing price gives a reason, not a number', planCost(plan([{ units: 100, monthly: 10, annual: null }]), 50, 'annual').cost == null);
    check('above the top tier with no overage rate is not computable', /no extra-usage price/.test(planCost(t1, 5000, 'monthly').reason));
    const over = plan([{ units: 10000, monthly: 20, annual: null, overage_per_unit: 0.007 }]);
    check('overage is added above the top tier', planCost(over, 20000, 'monthly').cost === 90);
    check('overage needs the billed price', planCost(over, 20000, 'annual').cost == null);
    const v = { id: 'x', units_per_run: { kind: 'per_step', low_extra: 0, high_extra: 1 }, plans: [t1] };
    check('per-step units give a low and a high', JSON.stringify(unitsPerRun(v, 5)) === '{"low":5,"high":6}');
    check('per-run vendor uses 1 unit per run', JSON.stringify(unitsPerRun({ units_per_run: { kind: 'per_run' } }, 5)) === '{"low":1,"high":1}');
    const c = vendorCost({ id: 'y', units_per_run: { kind: 'per_step', low_extra: 0, high_extra: 20 }, plans: [t1] }, 20, 'monthly', 5);
    check('range spans the low and high unit counts', c.computable && c.low === 10 && c.high === 50);
    check('cheapest plan across plans wins', vendorCost({ id: 'z', units_per_run: { kind: 'per_run' }, plans: [t1, plan([{ units: 1000, monthly: 30, annual: 20 }], 'Q')] }, 500, 'monthly', 5).low === 30);
    const sh = { id: 's', units_per_run: { kind: 'per_run' }, plans: [{ ...plan([{ units: 100, monthly: 5, annual: 4 }], 'Self'), hosting: 'self-hosted' }, plan([{ units: 100, monthly: 50, annual: 40 }])] };
    check('self-hosted plans never enter a cloud cost', vendorCost(sh, 50, 'monthly', 5).low === 50);
    check('vendor with not_computable_reason is never priced', vendorCost({ id: 'p', not_computable_reason: 'r', units_per_run: { kind: 'per_run' }, plans: [] }, 10, 'monthly').computable === false);
    const lo = { computable: true, low: 10, high: 20 }, hi = { computable: true, low: 30, high: 40 }, mid = { computable: true, low: 15, high: 35 };
    check('cheaper only when high < other low', compare(lo, 'USD', hi, 'USD') === 'cheaper' && compare(hi, 'USD', lo, 'USD') === 'dearer');
    check('overlapping ranges are similar', compare(lo, 'USD', mid, 'USD') === 'similar');
    check('different currencies are not compared', compare(lo, 'USD', hi, 'EUR') === 'not comparable');
    const g = lowestGroup([{ name: 'A', currency: 'USD', cost: lo }, { name: 'B', currency: 'USD', cost: mid }, { name: 'C', currency: 'USD', cost: hi }, { name: 'D', currency: 'EUR', cost: hi }, { name: 'E', currency: 'USD', cost: { computable: false } }]);
    check('lowest group keeps unbeaten ranges only', JSON.stringify(g.USD) === '["A","B"]');
    check('lowest group is per currency and skips not computable', JSON.stringify(g.EUR) === '["D"]');
    check('money formats and range text', money(9, 'USD') === '$9' && money(10.59, 'USD') === '$10.59' && money(20, 'EUR') === '€20' && range(lo, 'USD') === '$10 to $20' && money(null, 'USD') === 'not read');
    const ex = { ...plan([{ units: 10000, monthly: 10, annual: 8 }, { units: 20000, monthly: 20, annual: 16 }]), extra: { block: 1000, factor: 1.25 } };
    check('published extras beat the next size when cheaper', planCost(ex, 12000, 'annual').cost === 10);
    check('next size wins when extras cost more', planCost(ex, 19000, 'annual').cost === 16);
    check('extras are bought in whole blocks', planCost(ex, 10001, 'monthly').cost === 11.25);
    const un = { ...plan([{ units: 750, monthly: 30, annual: 20 }, { units: 1500, monthly: 59, annual: 39 }]), extra_unpriced: true };
    const u = vendorCost({ id: 'u', units_per_run: { kind: 'per_run' }, plans: [un] }, 1000, 'annual', 5);
    check('unpriced extras give an "up to" cost with a floor', u.upTo === true && u.high === 39 && u.low === 26.67 && range(u, 'USD') === 'up to $39');
    check('no "up to" when a smaller size cannot be cheaper', vendorCost({ id: 'u2', units_per_run: { kind: 'per_run' }, plans: [un] }, 1500, 'annual', 5).upTo === false);
    check('real ledger data passes the guard', validateLedger(LEDGER).length === 0);
    const broken = JSON.parse(JSON.stringify(LEDGER));
    broken.vendors[0].plans[0].sources[0].quote = '';
    check('guard fails a source with no quote', validateLedger(broken).length > 0);
    const noDate = JSON.parse(JSON.stringify(LEDGER));
    noDate.vendors[1].plans[1].checked_on = '12/20/2026';
    check('guard fails a bad date', validateLedger(noDate).length > 0);
    const noUrl = JSON.parse(JSON.stringify(LEDGER));
    noUrl.vendors[2].plans[0].sources[0].url = 'http://example.com';
    check('guard fails a non-https source', validateLedger(noUrl).length > 0);
  },
};
