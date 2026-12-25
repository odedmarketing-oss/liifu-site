// src/lib/tilefrom.mjs: the home page box figures and the build check on them.
const T = await import('../../src/lib/tilefrom.mjs');

export const tilefrom = {
  name: 'tilefrom',
  async run({ check }) {
    const throws = (f) => { try { f(); return false; } catch { return true; } };
    const path = '/zapier-alternatives/';
    check('every home box with a figure has one', ['/zapier-alternatives/', '/ai-automation-consultant/', '/ai-agent-development-companies/', '/workflow-automation-cost/'].every((p) => T.tileFrom(p) > 0));
    check('checkTile passes when the page figure equals the box', !throws(() => T.checkTile(path, T.tileFrom(path))));
    check('checkTile fails the build when they differ', throws(() => T.checkTile(path, T.tileFrom(path) + 1)));
    check('checkTile fails for a page with no figure', throws(() => T.checkTile('/about/', 1)));
    const rows = [{ vendor: { currency: 'USD' }, cells: [{}, { annual: { computable: true, high: 0 } }] }, { vendor: { currency: 'USD' }, cells: [{}, { annual: { computable: true, high: 9 } }] }, { vendor: { currency: 'EUR' }, cells: [{}, { annual: { computable: true, high: 1 } }] }];
    check('lowestPaid ignores free and non-dollar prices', T.lowestPaid(rows) === 9);
  },
};
