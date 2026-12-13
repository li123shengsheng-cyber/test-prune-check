'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { scan, verdictFor, isTestFile } = require('../src/index');

const healthy = path.join(__dirname, '..', 'examples', 'healthy');
const bloated = path.join(__dirname, '..', 'examples', 'bloated');
const rules = r => r.findings.map(f => f.rule);

test('isTestFile recognises common test file shapes', () => {
  assert.equal(isTestFile('src/foo.test.js'), true);
  assert.equal(isTestFile('src/foo.spec.ts'), true);
  assert.equal(isTestFile('test_thing.py'), true);
  assert.equal(isTestFile('thing_test.go'), true);
  assert.equal(isTestFile('tests/helper.js'), true);
  assert.equal(isTestFile('src/foo.js'), false);
});

test('healthy example scores 100 with no findings', () => {
  const r = scan(healthy);
  assert.equal(r.score, 100);
  assert.equal(r.verdict, 'HEALTHY');
  assert.deepEqual(r.findings, []);
  assert.ok(r.cases >= 3);
  assert.ok(r.assertions >= 3);
});

test('bloated example is flagged OVERGROWN or PRUNE NEEDED and scores below 70', () => {
  const r = scan(bloated);
  assert.ok(r.score < 70, `score was ${r.score}`);
  assert.ok(['PRUNE NEEDED', 'OVERGROWN'].includes(r.verdict));
});

test('bloated: focused test fires TP-03', () => { assert.ok(rules(scan(bloated)).includes('TP-03')); });
test('bloated: skipped test fires TP-02', () => { assert.ok(rules(scan(bloated)).includes('TP-02')); });
test('bloated: duplicate name fires TP-04', () => { assert.ok(rules(scan(bloated)).includes('TP-04')); });
test('bloated: trivial assertion fires TP-05', () => { assert.ok(rules(scan(bloated)).includes('TP-05')); });
test('bloated: empty body fires TP-06', () => { assert.ok(rules(scan(bloated)).includes('TP-06')); });
test('bloated: hard-coded sleep fires TP-09', () => { assert.ok(rules(scan(bloated)).includes('TP-09')); });
test('bloated: commented-out test fires TP-10', () => { assert.ok(rules(scan(bloated)).includes('TP-10')); });
test('bloated: vague name fires TP-12', () => { assert.ok(rules(scan(bloated)).includes('TP-12')); });
test('bloated: snapshot-only file fires TP-11', () => { assert.ok(rules(scan(bloated)).includes('TP-11')); });
test('bloated: python file with no assertions fires TP-01', () => {
  const r = scan(bloated);
  assert.ok(r.findings.some(f => f.rule === 'TP-01' && f.file.endsWith('.py')));
});

test('verdict bands', () => {
  assert.equal(verdictFor(100), 'HEALTHY');
  assert.equal(verdictFor(85), 'TRIM SUGGESTED');
  assert.equal(verdictFor(55), 'PRUNE NEEDED');
  assert.equal(verdictFor(10), 'OVERGROWN');
});

test('scanning a single file works', () => {
  const r = scan(path.join(healthy, 'math.test.js'));
  assert.equal(r.files, 1);
  assert.equal(r.score, 100);
});

test('missing path throws a clear error', () => {
  assert.throws(() => scan('/no/such/path/xyz'), /path not found/);
});

test('every finding carries rule, severity, action and location', () => {
  for (const f of scan(bloated).findings) {
    assert.ok(f.rule && f.severity && f.action && f.file && f.line >= 1);
  }
});

test('scanning this project itself finds its own test file and no focused tests', () => {
  const r = scan(__dirname);
  assert.ok(r.files >= 1);
  assert.ok(!rules(r).includes('TP-03'));
});
