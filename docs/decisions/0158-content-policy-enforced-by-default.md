# 0158. The content security policy is enforced by default

- Status: accepted
- Date: 2026-11-30
- Decided by: the owner, in the audit of 2026-11-29 (finding `SEC-14`)
- Changes: in [0046](0046-content-security-policy.md), that the policy starts in report-only mode; the rest of that record stands

## Context

The policy has been enforced on the Pi since 2026-11-27, set by `CSP_MODE=enforce` in its `.env`. The code and `deployment/env.template` still defaulted to `report`, so a fresh Pi, or an `.env` that lost the line, would only report.

## Options weighed

Not recorded beyond the finding.

## Decision

`CSP_MODE` defaults to `enforce` in the code, and `deployment/env.template` ships `CSP_MODE=enforce`. `report` is the explicit way back, and `off` sends no policy.

## Consequences

Browsers keep posting what they block to `/api/v1/csp-reports`, which writes it to the system log as before.
