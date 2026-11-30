# 0146. An approval carries over the agent's rebase only when the change stayed the same

- Status: accepted
- Date: 2026-11-30
- Decided by: the owner, in the audit of 2026-11-29 (finding `SEC-9`)
- Changes: the carry-over of the approval in [0060](0060-conflict-back-to-agent.md); the rest of that record stands

## Context

Under [0060](0060-conflict-back-to-agent.md) the train sends a conflicting pull request of the agent back to the agent, and the owner's approval carries over its rebase. Nothing checked that the rebased change was still the change he approved: a rebase could bring in any other edit, also to the workflows or the deployment files, and ride the next train on the old approval.

## Options weighed

- **Carry every rebase by the agent**, as before. No second approval, no check.
- **Never carry**: every conflict costs a second approval, which [0060](0060-conflict-back-to-agent.md) set out to avoid.
- **Carry only an unchanged change**: compare the approved change with the rebased one file by file, and allow a difference only where the conflict was.

## Decision

`carry_approval` in `.github/scripts/release-train.sh` compares, per file, the approved change (from its old merge base to the approved commit) with the rebased one (from the new merge base to the new head), with `git patch-id --stable`. The approval carries over only when every file that differs was changed both by the pull request and by `master` in between, which is where a conflict can be. It never carries when the rebase touches a file under `.github/` or `deployment/`, the `Dockerfile` or `apps/hardware-agent/Dockerfile` that the approved change did not touch. Otherwise the train leaves one comment on the pull request that lists the files, and the owner approves again.

## Consequences

- A conflict that the agent resolves in the conflicting lines still rides the next train without a second approval.
- `.github/scripts/release-train.test.sh` checks the rule on six cases in real git repositories, and CI runs it.
