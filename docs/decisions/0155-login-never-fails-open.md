# 0155. Login never fails open

- Status: accepted
- Date: 2026-11-30
- Decided by: the owner, in the audit of 2026-11-29 (finding `SEC-7`)

## Context

An empty `GOOGLE_CLIENT_ID` switched login off, and then every route, the owner's included, was open to whoever reached the port; the reverse proxy was the only guard. One lost line in `.env` would have opened the app.

## Options weighed

- **Refuse to start** without login settings: the container restarts in a loop and the updater sees no healthy app.
- **Answer 503 on every route**: the container stays up and shows as unhealthy.

## Decision

- Without `GOOGLE_CLIENT_ID` the app answers every request with 503, the health check included, and logs an error at start.
- Login is off only when `GOOGLE_CLIENT_ID` is empty, `LOGIN=off` is set, and either `ENVIRONMENT=development` or `PUBLIC_URL` is not an `https` address. Then, as before, everyone counts as the owner.

## Consequences

- Builds on [0042](0042-login-with-google.md) and [0082](0082-routes-closed-by-default.md). The way out of a lock-out is no longer to empty `GOOGLE_CLIENT_ID`: fix `ALLOWED_EMAILS` over SSH instead.
- A local copy without Google settings needs `LOGIN=off` and `ENVIRONMENT=development` in `apps/product-api/.env` (see `apps/product-api/.env.example`). The integration tests and the e2e run set `LOGIN=off` themselves.
