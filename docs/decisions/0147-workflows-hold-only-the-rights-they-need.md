# 0147. Workflows hold only the rights they need, and pin what they call

- Status: accepted
- Date: 2026-11-30
- Decided by: the owner, in the audit of 2026-11-29 (findings `PKG-2`, `PKG-11` and `SEC-2`)
- Changes: in [0121](0121-shared-dependabot-reviewer.md), that this repository calls the shared reviewer at `master`; the rest of that record stands

## Context

The checks job ran the code of a pull request and every install script while it held a token that could write packages. The issue agent read every comment on its issue, from anyone, while its job could start workflows and delete runs. Third-party actions and the shared Dependabot reviewer were called at a moving tag or branch, so a change there reached this repository without a pull request here.

## Options weighed

- Keep the rights at the workflow level and trust the callers.
- Give each job its own rights, pin what is called, and have a tool check the workflows.

## Decision

- `build.yml` grants `contents: read` at the top. A job that needs more asks for it: the plan reads packages, the image and publish jobs write them. Checkouts that do not push keep no credentials (`persist-credentials: false`); the few that push or run the agent are marked for zizmor.
- A job `workflow audit` runs zizmor and actionlint over the workflows (`yarn check:workflows`); `.github/zizmor.yml` lets `actions/*` and `Cerbrus/*` use tags and asks a commit hash of everything else.
- Third-party actions are pinned to a commit with the version as a comment; Dependabot moves them. The Dependabot reviewer is called at the tag `v1` of `Cerbrus/workflows`, so a change there reaches this repository only when the owner moves or bumps that tag.
- The issue agent no longer reads comments itself. The workflow writes `.git/owner-comments.md` with only the owner's comments and the agent's own, the issue or pull request body only when one of them wrote it, and the open pull request of the issue. The agent's `gh` is limited to `issue edit`, `issue comment`, `pr create`, `pr edit` and `pr comment`. The workflow runs as separate jobs: the agent's jobs (investigate, repair) only read actions, and the jobs without the agent (waiting for checks, starting the build or the train, removing runs) hold `actions: write`.

## Consequences

- A comment from a stranger on an issue the owner labelled never reaches the agent. [0076](0076-agent-for-any-labelled-issue.md) said the agent counts only the owner's comments; the workflow now makes sure of it.
- The investigator's single 150-minute job became six with their own timeouts: investigate 120 minutes, checks 30, repair 90, recheck 30, finish 10, hand-over 5.
