# 0153. The firewall swaps its rules in whole, and stays closed when they cannot be built

- Status: accepted
- Date: 2026-11-30
- Decided by: the owner, in the audit of 2026-11-29 (finding `PKG-7`)

## Context

`firewall.sh` ([0091](0091-firewall-to-proxy-only.md)) removed its rules before it added the new ones. One bad entry in `ALLOWED_SOURCE` stopped it halfway, which left the app's port open to the whole network without a word.

## Options weighed

Not recorded beyond the finding.

## Decision

- `firewall.sh` builds the new rules in a chain `BARCODESCANNER-NEW`, adds its jump, then removes the old chain and renames the new one. When a step fails, the rules that were in place stay.
- When `ALLOWED_SOURCE` is set and no rule protects the port yet, it adds `BARCODESCANNER-CLOSED`, which lets only `lo`, `docker0` and `br+` through and drops the rest, until the entry is fixed.
- A failure goes to the app's system log as `firewall: ...`, once per failing setting (`/run/barcodescanner-firewall.failed`).

## Consequences

Builds on [0091](0091-firewall-to-proxy-only.md). A typo in `ALLOWED_SOURCE` on a fresh Pi closes the port, also to the reverse proxy, until it is fixed; requests on the Pi itself keep working.
