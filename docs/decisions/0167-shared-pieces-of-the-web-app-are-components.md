# 0167. Pieces of markup that repeat in the web app are shared components

- Status: accepted
- Date: 2026-11-30
- Decided by: the owner, in the audit of 2026-11-29 (findings `FRONT-1` to `FRONT-8`, `FRONT-16` and `FRONT-21`)

## Context

The delete question was copied seven times, the search field with its clear button five times, the segmented buttons seven times, and every sheet wrote its own title and button row. The copies had drifted: the two remark sheets backed out with `arrow_back` where [0111](0111-buttons-show-an-icon-only.md) asks `close` for a popup, a dialog had no accessible name, and icons read their ligature word to screen readers.

## Options weighed

- Shared styles only, the markup copied as before.
- A component per repeated piece, with its own spec.

## Decision

- `app-icon` draws every icon: hidden from screen readers, or with `label` an image with that name. Its `name` is typed `IconName`.
- `app-confirm` is the delete question in place of a row: the question, `arrow_back` on the left, the red check on the right with focus.
- `app-sheet` takes a required `heading` that names the dialog, with a slot `[sheetActions]` beside it. `app-sheet-actions` is the button row of a popup: the action first, then `close` on the right. Forms that edit in place keep `arrow_back` on the left of save.
- `app-search-field`, `app-back-link`, `app-disclosure`, `app-segments`, `app-icon-choice`, `app-new-item-sheet` and `app-toasts` replace their copies; `app-item-icon` draws the neutral box in three sizes.
- The recipe page is a view (`recipe-view`) and an editor (`recipe-editor`) over `RecipeStore`, which owns recipes and offered recipes.
- Templates have no `style` attributes; a `[style.x]` binding is allowed. Dates use `DATE_FORMATS` from `app/date-formats.ts`.

## Consequences

Builds on [0099](0099-templates-and-styles-in-own-files.md) and [0111](0111-buttons-show-an-icon-only.md). Lint forbids inline styles, and `icon-names.spec.ts` fails on a template that still writes the icon font's class.
