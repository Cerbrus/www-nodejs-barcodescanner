# 0174. The design page shows the list and recipe tiles, and Sticky notes folds its buttons

- Status: accepted
- Date: 2026-12-05
- Decided by: the owner (2026-12-05), who missed the corner folds and the recipe tiles on the design page and chose folds and tilt for the buttons of Sticky notes
- Changes: [0171](0171-design-system-page-with-every-theme.md), its list of sections. The rest of 0171 stands.

## Context

The design page showed no list tiles and no recipe tiles, which is where several themes draw most of their own look: the corner folds and tilt of Sticky notes, the colours of Pride per tile, the tinted tiles of Neon and Tron. The face of a recipe tile lived only inside the recipes page.

## Options weighed

- Copy the tile markup into the design page.
- Make the face of a recipe tile a shared component, and show the real components on the design page.
- For Sticky notes' buttons: nothing, folds only, or folds and the tiles' tilt.

## Decision

- The design page has a section of tiles between icons and components: three tiles to buy under a section label, one recent and one other, from the catalog with products that have an icon first, and two recipe tiles, a sample with its category icon and the first recipe with a picture, if there is one.
- The picture, band, name and product icons of a recipe tile are `app-recipe-face`; the recipes page and the design page both use it. The tile around it is the shared `.recipe` class.
- In Sticky notes, a button has a folded corner in its own colour and tilts like the tiles. Icon buttons stay as they are.

## Consequences

A theme rule for tiles or recipe tiles shows on the design page in every theme. Sticky notes' buttons lose their bottom-right corner, focus ring included.
