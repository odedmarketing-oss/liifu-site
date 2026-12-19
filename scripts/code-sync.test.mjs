import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compare, report, blobSha } from './code-sync.mjs';

const list = { upstream: 'o/r', baseline_commit: 'b0', files: [
  { path: 'a', mode: 'same', baseline: 's1' },
  { path: 'b', mode: 'adapted', baseline: 's2' },
  { path: 'c', mode: 'pending', baseline: 's3' },
] };

test('blob sha matches git', () => {
  assert.equal(blobSha(Buffer.from('hello\n')), 'ce013625030ba8dba906f756967f9e9ca394464a');
});

test('all in step = no alert', () => {
  const r = compare(list, { a: 's1', b: 's2', c: 's3' }, { a: 's1', b: 'x', c: null });
  assert.equal(r.alert, false);
  assert.deepEqual(r.rows.map((x) => x.state), ['OK', 'OK', 'NOT ADOPTED']);
});

test('same file edited on either side alerts', () => {
  const r = compare(list, { a: 's9', b: 's2', c: 's3' }, { a: 's1', b: 'x', c: null });
  assert.equal(r.alert, true);
  assert.equal(r.rows[0].state, 'DIFFERS');
});

test('adapted file changed upstream alerts, local edits do not', () => {
  const r = compare(list, { a: 's1', b: 's7', c: 's3' }, { a: 's1', b: 'y', c: null });
  assert.equal(r.rows[1].state, 'CHANGED UPSTREAM');
  assert.equal(r.alert, true);
});

test('missing, gone and adopted-pending alert', () => {
  const r = compare(list, { b: 's2', c: 's3' }, { a: null, b: null, c: 'z' });
  assert.deepEqual(r.rows.map((x) => x.state), ['GONE UPSTREAM', 'MISSING IN LIIFU', 'ADOPTED, UPDATE LIST']);
});

test('report lists review rows and pending', () => {
  const md = report(compare(list, { a: 's9', b: 's2', c: 's3' }, { a: 's1', b: 'x', c: null }), list, 'c1');
  assert.match(md, /\| \[a\]\(https:\/\/github.com\/o\/r\/blob\/c1\/a\) \| same \| DIFFERS/);
  assert.match(md, /## Not adopted yet\n\n- c/);
});
