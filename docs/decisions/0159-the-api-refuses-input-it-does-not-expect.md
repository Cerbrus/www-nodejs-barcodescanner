# 0159. The API refuses input it does not expect

- Status: accepted
- Date: 2026-11-30
- Decided by: the owner, in the audit of 2026-11-29 (findings `SEC-1`, `SEC-4`, `SEC-5` and `SEC-12`)
- Changes: in [0095](0095-validated-request-types.md), what the validation does with a field a request type does not declare; the rest of that record stands

## Context

The global validation passed unknown fields on to TypeORM, so any account could confirm a draft product by sending `draft: false`. A push subscription could name any address, which the server would then call. Pictures and recipe pages were checked by their resolved address, and then fetched by a second lookup that could answer otherwise. The routes that ask Gemini could be called again and again, each call spending the free quota.

## Options weighed

Not recorded beyond the findings.

## Decision

- The validation refuses a field that a request type does not declare (`whitelist` and `forbidNonWhitelisted`), with 400. Services pick the columns they write.
- The `/barcodes/:code` routes accept only a barcode, 6 to 14 digits, and answer 400 otherwise.
- A push subscription is taken only for an `https` endpoint on the default port at `fcm.googleapis.com`, `*.push.apple.com`, `updates.push.services.mozilla.com` or `*.notify.windows.com`. A failed push logs only the answer's status code.
- Recipe pages and pictures are fetched at the address that was checked: the lookup refuses the host when any of its addresses is closed and hands the checked address to the connection. `64:ff9b:1::/48` and `2002::/16` count as closed too.
- Gemini is not asked again for a barcode while it is still being asked, or within 5 minutes of the last time; the time is kept in memory, so a restart forgets it.

## Consequences

A client that sends extra fields gets 400 instead of having them ignored; the web app and the e2e run send none.
