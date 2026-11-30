# 0161. Product names are unique, apart from case, spaces and accents

- Status: accepted
- Date: 2026-11-30
- Decided by: the owner, in the audit of 2026-11-29 (finding `ARCH-8`), after a read-only check of the live catalog

## Context

Product names were compared in five ways across the API and the web app, and the database's unique name only caught an exact copy. "Melk", "melk" and "Mélk " could stand side by side, and the naming rules, Gemini's check and the search each found a different one.

## Options weighed

- One way to compare in the code, without a database rule.
- One way to compare, enforced by a unique index on the compared form. The owner chose this after a check of the live catalog: 380 products, no two with the same key.

## Decision

- `cleanProductName` in `libs/shared` trims a name and turns every run of spaces inside it into one. Names are saved cleaned, by the API and by the web app.
- `productNameKey` is the cleaned name without accents and in lower case. `catalog_item.name_key` holds it, with the unique index `uq_catalog_item_name_key` (migration `1765360000000-product-name-key`). A name whose key another product has is refused with 409, a blank name with 400.
- The API's naming, matching, Gemini's check and the recipe import compare names by the key, and so do the web app's searches, so "creme" finds "Crème fraîche".

## Consequences

- The migration fails at start when two products share a key; that has to be solved in the database before the release.
- "Create new product" is not offered for a name that matches a product apart from case, spaces or accents.
