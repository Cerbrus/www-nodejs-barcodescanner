# 0150. Test coverage only goes up

- Status: accepted
- Date: 2026-11-30
- Decided by: the owner, in the audit of 2026-11-29 (finding `TEST-4`)

## Context

Coverage was measured by hand now and then and enforced nowhere. The audit proposed a fixed threshold per project.

## Options weighed

- **A fixed threshold per project**: a number below today's lets coverage slide down to it unnoticed.
- **A one-way ratchet**: today's numbers are the floor, and each rise becomes the new floor.

## Decision

`coverage-baseline.json` at the root of the repository holds the lines, branches and functions covered per project: `api-unit`, `api-integration`, `shared`, `web` and `agent`. Each coverage job in CI compares its own projects with it (`node tools/coverage-ratchet.mjs check <project>`) and fails on any drop or a missing report. `yarn coverage:ratchet` runs every coverage command and raises the file; it never lowers a number. Without the file the check skips with a message.

## Consequences

- The baseline was written from the combined audit branch, measured on Windows. When CI on Linux reports a slightly lower number, the file is lowered by hand once, or written again with `yarn coverage:ratchet` on Linux.
- A change that removes well-tested code can lower a percentage without any test getting worse; then the file is lowered by hand in the same pull request, with the reason in its description.
