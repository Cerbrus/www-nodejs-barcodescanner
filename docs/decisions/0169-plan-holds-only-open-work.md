# 0169. The plan holds only open work, and finished work moves to one file in the archive

- Status: accepted
- Date: 2026-11-30
- Decided by: the owner, in the audit of 2026-11-29 (finding `DOCS-4`)

## Context

`docs/plan.md` kept every item after it was done, with its whole story, so the open items were hard to find among the finished ones, and its Done table missed most of them. The audit proposed moving the old stories to a new archive file per date.

## Options weighed

- **An archive file per clean-up**, as `archive/plan-until-2026-11-16.md`: every clean-up adds a file and the record of what was done is spread over them.
- **One standing file**, `docs/archive/done.md`, that every finished item moves to.

## Decision

- `docs/plan.md` holds only open work: what comes next, what is deferred or blocked, what is known and unexplained, and what was never tested.
- When an item is done, it moves to `docs/archive/done.md`: its story, if it has one, under the stories, and one row in the table there with the date and time it was done (`2026-11-30 14:05`) and the version it was released in. `CLAUDE.md` and the head of `plan.md` say so.

## Consequences

Builds on [0097](0097-docs-in-docs-folder.md). `archive/plan-until-2026-11-16.md` stays as it is. `done.md` took over the plan's Done table, from 2026-11-12 on, and the stories of the items finished until 2026-11-29.
