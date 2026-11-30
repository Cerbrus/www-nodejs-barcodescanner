# 0162. The shapes, events, limits and name rules the API and the web app exchange live in the shared library

- Status: accepted
- Date: 2026-11-30
- Decided by: the owner, in the audit of 2026-11-29 (findings `ARCH-6`, `ARCH-7`, `ARCH-8` and `ARCH-15`)
- Changes: in [0104](0104-shared-library.md), that the web app keeps its own shapes of API answers; the rest of that record stands

## Context

[0104](0104-shared-library.md) left the shapes of API answers in the web app, because the API's side of them were database classes. By the audit eleven of those shapes were written twice and had drifted, the event names were plain strings on both sides, and length limits and code patterns were written in the request types, the rules and the templates each.

## Options weighed

Not recorded beyond the findings.

## Decision

- `libs/shared/src/api.ts` holds the shapes as they travel: `ScanOutcome`, `LogLine`, `LogLevel`, `LogSource`, `ListEntryChange`, `CatalogItemInput`, `RecipeOffer`, `PushResult`, `ScannerState`, `AgentStatus` and `AuthState`. A date in them is an ISO string, as it arrives after JSON.
- `libs/shared/src/events.ts` maps each event type to its payload (`AppEvents`). The API's `EventsService.emit` and the web app's `EventsService.on` are typed by it.
- The limits and patterns are constants there: `MAX_PRODUCT_NAME_LENGTH` (80), `MAX_EMOJI_LENGTH` (16), `MAX_NOTE_LENGTH` (200), `MAX_REMARK_TEXT_LENGTH` (2000), `MAX_SOUND_NAME_LENGTH` (40), `BARCODE_PATTERN` and `RECIPE_CODE_PATTERN`. The request types and the templates (`[attr.maxlength]`) use them.
- `cleanProductName`, `productNameKey` ([0161](0161-product-names-are-unique-by-their-key.md)) and `cleanNote` are there as well.

## Consequences

- The emoji field of a product takes 16 characters in the web app too, where it took 8; a family emoji fits.
- The phone camera keeps its own filter of 8 to 14 digits, for the formats it reads; `BARCODE_PATTERN` is the API's rule of 6 to 14.
