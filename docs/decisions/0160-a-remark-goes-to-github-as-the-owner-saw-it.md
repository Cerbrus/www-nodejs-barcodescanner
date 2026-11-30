# 0160. A remark goes to GitHub as the owner saw it

- Status: accepted
- Date: 2026-11-30
- Decided by: the owner, in the audit of 2026-11-29 (findings `SEC-6`, `SEC-11` and `ARCH-18`)

## Context

The owner sends a remark to GitHub after seeing the issue it makes ([0065](0065-let-the-agent-look-at-it.md)). Its writer may edit it until it is sent ([0067](0067-edit-remark-until-sent.md)), so the text could change between the preview and the send, and the agent would act on words the owner never saw. The hourly limit on remarks counted by the time the writer's device gave, which a device can set back. A changed remark sent no event, so the owner's count of open remarks lagged.

## Options weighed

Not recorded beyond the findings.

## Decision

- The preview of an issue carries a revision, a hash of its title, body and labels. Sending needs that revision; when the issue built from the remark now differs, the server answers 409 and the web app reloads the list and the preview and says the remark changed.
- The limit of thirty remarks an hour counts by the time the server received them (`remark.received_at`).
- Editing, handling, reopening, rejecting and sending a remark send a `remark` event `{ id, changed: true }`, without text, so open pages update their count.

## Consequences

Builds on [0064](0064-remarks-in-own-database.md) and [0067](0067-edit-remark-until-sent.md). The message about a remark from someone else still shows only for a new remark.
