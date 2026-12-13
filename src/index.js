'use strict';
const fs = require('fs');
const path = require('path');

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', 'coverage', '.next', 'vendor', '__pycache__']);

const RULES = {
  'TP-01': { severity: 'high',   action: 'delete-or-fix',  en: 'Test file contains no assertions at all', zh: '测试文件里一条断言都没有' },
  'TP-02': { severity: 'medium', action: 'investigate',   en: 'Skipped test (skip / xit / xdescribe / t.Skip)', zh: '被跳过的测试' },
  'TP-03': { severity: 'high',   action: 'fix-now',       en: 'Focused test (.only / fit / fdescribe) — everything else is silently ignored by the runner', zh: '聚焦测试（.only / fit）——会让运行器静默忽略其他全部测试' },
  'TP-04': { severity: 'medium', action: 'rename-or-merge', en: 'Duplicate test name in the same file', zh: '同一文件里有重名的测试' },
  'TP-05': { severity: 'high',   action: 'delete-or-fix', en: 'Trivial assertion that can never fail (expect(true), assert True, equal(1,1)…)', zh: '永远不会失败的废断言（expect(true)、assert True 等）' },
  'TP-06': { severity: 'high',   action: 'delete-or-fix', en: 'Empty test body', zh: '空的测试体' },
  'TP-07': { severity: 'medium', action: 'delete-or-fix', en: 'Test file contains no test cases', zh: '测试文件里没有测试用例' },
  'TP-08': { severity: 'low',    action: 'split-or-demote', en: 'Oversized test file (>800 lines) — consider splitting or demoting slow cases to a lower layer', zh: '测试文件过大（>800 行）——考虑拆分，或把慢用例下沉到更低测试层' },
  'TP-09': { severity: 'medium', action: 'fix',           en: 'Hard-coded sleep/wait in a test — slow and flaky', zh: '测试里写死 sleep/等待——慢且容易 flaky' },
  'TP-10': { severity: 'low',    action: 'delete',        en: 'Commented-out test — dead weight, delete it or revive it', zh: '被注释掉的测试——要么删，要么恢复' },
  'TP-11': { severity: 'low',    action: 'demote',        en: 'Snapshot-only assertions — snapshots catch change, not correctness', zh: '只有快照断言——快照只能发现变化，不能证明正确' },
  'TP-12': { severity: 'low',    action: 'rename',        en: 'Vague test name ("test1", "it works", "should work"…) says nothing about behaviour', zh: '测试名太含糊（test1、it works 等），看不出测的是什么行为' },
};
const DEDUCT = { high: 10, medium: 5, low: 2 };

function isTestFile(rel) {
  const base = path.basename(rel);
  if (/(^test_.*|.*_test)\.(py|go)$/.test(base)) return true;
  if (/\.(test|spec)\.[cm]?[jt]sx?$/.test(base)) return true;
  if (/(^test_.*|.*_test\.py)$/.test(base)) return true;
  const parts = rel.split(path.sep);
  if (parts.some(p => ['test', 'tests', '__tests__', 'spec', 'specs'].includes(p)) && /\.(js|ts|jsx|tsx|py|go|rb)$/.test(base)) return true;
  return false;
}
function langOf(file) {
  if (/\.py$/.test(file)) return 'python';
  if (/\.go$/.test(file)) return 'go';
  return 'js';
}

const ASSERT_RE = {
  js: /\b(expect\s*\(|assert\b|should\b|t\.(equal|deepEqual|ok|match|throws)\b|assertEquals?\s*\()/,
  python: /\bassert\b|self\.assert\w+\s*\(|pytest\.raises|assertEqual/,
  go: /\b(t\.(Error|Errorf|Fatal|Fatalf)\s*\(|assert\.|require\.)/,
};
const CASE_RE = {
  js: /\b(?:it|test|describe)\s*\(\s*['"`]([^'"`]+)['"`]/g,
  python: /^\s*(?:async\s+)?def\s+(test_\w+)\s*\(/gm,
  go: /^func\s+(Test\w+)\s*\(/gm,
};

function collectFiles(root) {
  const out = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(path.join(dir, e.name)); }
      else if (e.isFile()) {
        const rel = path.relative(root, path.join(dir, e.name));
        if (isTestFile(rel)) out.push(rel);
      }
    }
  })(root);
  return out.sort();
}

function scanFile(root, rel) {
  const text = fs.readFileSync(path.join(root, rel), 'utf8');
  const lines = text.split('\n');
  const lang = langOf(rel);
  const findings = [];
  const add = (rule, line, detail) => findings.push({ rule, severity: RULES[rule].severity, action: RULES[rule].action, file: rel, line, detail, message: RULES[rule].en });

  const cases = [];
  const re = new RegExp(CASE_RE[lang].source, CASE_RE[lang].flags);
  let m;
  while ((m = re.exec(text)) !== null) {
    const line = text.slice(0, m.index).split('\n').length;
    cases.push({ name: m[1], line });
  }

  const assertCount = (text.match(new RegExp(ASSERT_RE[lang].source, 'g')) || []).length;

  if (cases.length === 0) add('TP-07', 1, 'no test cases found');
  if (cases.length > 0 && assertCount === 0) add('TP-01', 1, `${cases.length} case(s), 0 assertions`);

  // duplicate + vague names
  const seen = new Map();
  for (const c of cases) {
    if (seen.has(c.name)) add('TP-04', c.line, `duplicate of line ${seen.get(c.name)}: "${c.name}"`);
    else seen.set(c.name, c.line);
    if (/^(test\d*|test_?\d*|it works|should work|works|test case|untitled)$/i.test(c.name.trim())) add('TP-12', c.line, `"${c.name}"`);
  }

  lines.forEach((ln, i) => {
    const n = i + 1;
    if (/\b(it|test|describe)\.(only)\b|\b(fit|fdescribe)\s*\(/.test(ln)) add('TP-03', n, ln.trim().slice(0, 80));
    if (/\b(it|test|describe)\.(skip|todo)\b|\b(xit|xdescribe)\s*\(|pytest\.mark\.(skip|xfail)|@unittest\.skip|\bt\.Skip\s*\(/.test(ln)) add('TP-02', n, ln.trim().slice(0, 80));
    if (/expect\s*\(\s*(true|1)\s*\)\s*\.\s*to(Be|Equal)\s*\(\s*(true|1)\s*\)|assert\s+(True|1\s*==\s*1)\b|assertEqual\s*\(\s*(\d+)\s*,\s*\1\s*\)|assert\.equal\s*\(\s*(\d+)\s*,\s*\1\s*\)/.test(ln)) add('TP-05', n, ln.trim().slice(0, 80));
    if (/\b(time\.sleep|Thread\.sleep|await\s+new\s+Promise\s*\([^)]*setTimeout|setTimeout\s*\([^,]+,\s*\d{3,})/.test(ln) && !/^\s*(\/\/|#)/.test(ln)) add('TP-09', n, ln.trim().slice(0, 80));
    if (/^\s*(\/\/|#|\/\*)\s*(it|test|describe|def test_|func Test)\b/.test(ln)) add('TP-10', n, ln.trim().slice(0, 80));
  });

  // empty test bodies (JS: it('x', () => {}) / Python: def test_x(): pass|...)
  const emptyJs = text.match(/\b(?:it|test)\s*\([^)]*,\s*(?:async\s*)?\(\s*\)\s*=>\s*\{\s*\}\s*\)/g) || [];
  emptyJs.forEach(() => add('TP-06', 1, 'empty arrow-function test body'));
  if (lang === 'python') {
    const re2 = /def\s+(test_\w+)\s*\([^)]*\)\s*:\s*\n\s+(pass|\.\.\.)\s*\n/g; let mm;
    while ((mm = re2.exec(text)) !== null) add('TP-06', text.slice(0, mm.index).split('\n').length, mm[1]);
  }

  // snapshot-only
  const snaps = (text.match(/toMatchSnapshot|toMatchInlineSnapshot/g) || []).length;
  if (lang === 'js' && snaps > 0 && assertCount > 0 && snaps >= assertCount) add('TP-11', 1, `${snaps} snapshot assertion(s), no other assertions`);

  if (lines.length > 800) add('TP-08', 1, `${lines.length} lines`);

  return { file: rel, lang, cases: cases.length, assertions: assertCount, lines: lines.length, findings };
}

function verdictFor(score) {
  if (score >= 90) return 'HEALTHY';
  if (score >= 70) return 'TRIM SUGGESTED';
  if (score >= 40) return 'PRUNE NEEDED';
  return 'OVERGROWN';
}

function scan(root) {
  const abs = path.resolve(root);
  if (!fs.existsSync(abs)) throw new Error(`path not found: ${root}`);
  const files = fs.statSync(abs).isFile()
    ? [path.basename(abs)]
    : collectFiles(abs);
  const base = fs.statSync(abs).isFile() ? path.dirname(abs) : abs;
  const perFile = files.map(f => scanFile(base, f));
  const findings = perFile.flatMap(f => f.findings);
  let score = 100;
  for (const f of findings) score -= DEDUCT[f.severity];
  score = Math.max(0, score);
  return {
    root: abs,
    files: perFile.length,
    cases: perFile.reduce((a, f) => a + f.cases, 0),
    assertions: perFile.reduce((a, f) => a + f.assertions, 0),
    findings, perFile, score, verdict: verdictFor(score),
  };
}

function formatReport(r) {
  const out = [];
  out.push(`test-prune-check — ${r.root}`);
  out.push(`Files scanned: ${r.files} · Test cases: ${r.cases} · Assertions: ${r.assertions}`);
  out.push(`Score: ${r.score}/100 — ${r.verdict}`);
  if (!r.findings.length) { out.push('No pruning candidates found. Your suite is lean.'); return out.join('\n'); }
  out.push(`Findings: ${r.findings.length}`);
  for (const f of r.findings) out.push(`  [${f.rule}][${f.severity}][${f.action}] ${f.file}:${f.line} — ${f.message} (${f.detail})`);
  const counts = {};
  for (const f of r.findings) counts[f.action] = (counts[f.action] || 0) + 1;
  out.push('Suggested actions: ' + Object.entries(counts).map(([k, v]) => `${k} ×${v}`).join(', '));
  return out.join('\n');
}

module.exports = { scan, formatReport, verdictFor, RULES, isTestFile };
