# 0165. The global styles are SCSS partials, and every style file nests its selectors

- Status: accepted
- Date: 2026-11-30
- Decided by: the owner, in the audit of 2026-11-29 (findings `FRONT-9` and `FRONT-17`)
- Changes: in [0089](0089-tailwind-and-css-variables.md), that the shared classes live in `styles.css`; the rest of that record stands

## Context

Styles were repeated across the component files: the same check list, pill, badge, icon button and fold-out, each written a little differently, and four component styles were over the build's budget. `styles.css` held the shared classes and imported thirty theme files of plain CSS.

## Options weighed

- Move the repeated styles into `styles.css`.
- A second global entry in SCSS, one partial per group; markup that repeats becomes a shared component instead ([0167](0167-shared-pieces-of-the-web-app-are-components.md)).

## Decision

- `src/styles.css` is only the Tailwind entry: the font request, the import of Tailwind, `@theme`, the colour tokens of `:root` with their dark values, `@layer base` and the print rules.
- `src/styles/index.scss` is a second global entry in `project.json`. It holds one partial per group (`_icons`, `_page`, `_tiles`, `_forms`, `_buttons`, `_segments`, `_sheet`, `_badges`, `_progress`, `_markdown`, `_pull-refresh`) inside `@layer components`, so a Tailwind utility on an element still wins.
- The themes are `src/styles/themes/_<skin>.scss`, each nested under `:root[data-skin='<skin>']`, plus `_comic-shape.scss`. `index.scss` loads them with `meta.load-css` inside `@media screen`, outside the layers, so they override the shared classes and paper keeps the standard look.
- Every SCSS file nests related selectors with `&` (`.style { &-a {} &.mod {} }`).
- A component's styles warn at 2 kB and fail at 4 kB; the initial load warns at 600 kB and fails at 1 MB, and CI fails on a warning.

## Consequences

A new theme is a partial in `src/styles/themes/`, loaded in `src/styles/index.scss`, with its name in a group of `app/skins.ts` and in both language files and its start colours in `index.html`.
