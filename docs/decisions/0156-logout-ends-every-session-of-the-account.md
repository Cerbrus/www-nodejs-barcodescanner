# 0156. Logout ends every session of the account, and a session lasts at most a year

- Status: accepted
- Date: 2026-11-30
- Decided by: the owner, in the audit of 2026-11-29 (finding `SEC-10`); the year and the logout on every device were chosen when it was built, see [the plan](../plan.md)

## Context

A session is a signed cookie without a table ([0042](0042-login-with-google.md)). Logout only removed the cookie from the browser, so a copied cookie kept working until it expired, and `/auth/me` renewed it every day, so it never had to expire.

## Options weighed

- A list of ended sessions, per cookie.
- A "not before" time per account: logout ends every session of that account that was issued until then.

## Decision

- Logout writes the time per account to `data/session-ends.json` (`SESSION_ENDS_PATH` overrides it). A session of that account issued at or before that time is refused.
- A session carries the time of its login. Renewal by `/auth/me` never sets its end past one year after that login; the cookie's age follows the session's end.

## Consequences

- Logging out on one device logs that account out on all its devices.
- `data/session-ends.json` is not in the database, so the backup does not hold it. After a restore every session is valid again until its end; deleting `data/session-secret` still logs everyone out.
- Everyone logs in again at least once a year.
