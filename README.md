# test-prune-check

**Test suites only ever grow — this tool finds the tests you can prune: ones that assert nothing, are skipped, duplicated, focused by accident, or just dead weight, and scores your suite 0–100.**

测试套件只会越长越大——这个工具帮你找出该修剪的测试：没有断言的、被跳过的、重名的、误带 `.only` 的、注释掉的死代码，逐条给出处理建议，并给整个套件打 0–100 分。

Zero dependencies. Node ≥ 18. Supports JavaScript / TypeScript, Python and Go test files.

## Quick start / 快速上手

```bash
# scan the current project
npx test-prune-check .

# or run it straight from a clone
git clone https://github.com/li123shengsheng-cyber/test-prune-check
node test-prune-check/bin/test-prune-check.js path/to/your/project

# machine-readable output
node bin/test-prune-check.js . --json
```

Exit code: `0` when the score is ≥ 70, `1` below that, `2` on error — drop it into CI as a suite-health gate.

## What it catches / 检查项（12 条规则）

| Rule | Severity | What it means |
|---|---|---|
| TP-01 | high | Test file with **no assertions at all** |
| TP-02 | medium | **Skipped** tests (`it.skip`, `xit`, `pytest.mark.skip`, `t.Skip`…) |
| TP-03 | high | **Focused** tests (`.only`, `fit`) — the runner silently ignores everything else |
| TP-04 | medium | **Duplicate** test names in one file |
| TP-05 | high | **Trivial assertions** that can never fail (`expect(true).toBe(true)`, `assert True`) |
| TP-06 | high | **Empty** test bodies |
| TP-07 | medium | Test file with **no test cases** |
| TP-08 | low | **Oversized** test file (>800 lines) — split it, or demote slow cases to a lower layer |
| TP-09 | medium | Hard-coded **sleeps** — slow and flaky |
| TP-10 | low | **Commented-out** tests — delete them or revive them |
| TP-11 | low | **Snapshot-only** assertions — snapshots catch change, not correctness |
| TP-12 | low | **Vague names** (`test1`, `it works`) that say nothing about behaviour |

Every finding comes with an action: `delete`, `delete-or-fix`, `demote` (move to a cheaper test layer), `rename`, `investigate`, `fix-now`…

每条发现都带一个处理动作：删除、删除或修复、下沉到更低测试层、改名、先调查、立即修复等——对应 prune-tests 思路里的「保留 / 删除 / 下沉」三分法。

## Example output / 示例输出

```text
$ test-prune-check examples/bloated
Files scanned: 3 · Test cases: 10 · Assertions: 8
Score: 9/100 — OVERGROWN
  [TP-03][high][fix-now] messy.test.js:14 — Focused test (.only / fit / fdescribe)…
  [TP-05][high][delete-or-fix] messy.test.js:5 — Trivial assertion that can never fail…
  [TP-01][high][delete-or-fix] test_empty.py:1 — Test file contains no assertions at all…
```

And a clean suite:

```text
$ test-prune-check examples/healthy
Files scanned: 1 · Test cases: 4 · Assertions: 5
Score: 100/100 — HEALTHY
```

Verdicts / 结论分档：`HEALTHY` (≥90) · `TRIM SUGGESTED` (≥70) · `PRUNE NEEDED` (≥40) · `OVERGROWN` (<40)

## Tests / 测试

```bash
npm test   # 18/18 passing
```

Verified on real suites too: the test suites of `handoff-check` (15 cases) and `deslop-check` (52 cases) both score 100/100 HEALTHY.

真实套件验证：`handoff-check`（15 个用例）与 `deslop-check`（52 个用例）的测试套件实测均为 100 分 HEALTHY。

## Why / 为什么做这个

Suites rot silently: a skipped test nobody re-enables, an `.only` committed by accident that disables a whole file in CI, assertions copy-pasted until they prove nothing. Inspired by the prune-tests idea (keep / delete / demote) seen in the agent-skill ecosystem, rebuilt as a deterministic, zero-dependency checker in the same family as [skill-guard](https://github.com/li123shengsheng-cyber/skill-guard), [skill-lint](https://github.com/li123shengsheng-cyber/skill-lint), [deslop-check](https://github.com/li123shengsheng-cyber/deslop-check) and [handoff-check](https://github.com/li123shengsheng-cyber/handoff-check): scan → score → plain-language verdict.

## License

MIT
