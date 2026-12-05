# 0171. The design system is a page of the app that shows every theme side by side

- Status: accepted, partly changed by [0174](0174-design-page-shows-tiles-and-sticky-buttons-fold.md) and [0175](0175-design-page-shows-every-themed-piece.md)
- Date: 2026-12-05
- Decided by: the owner (asked on 2026-12-05 for the design system to live in the web app, reached from the System page for the owner, with every theme shown at the same time and the sideways scrolling kept in step; took scoped themes and all themes in light and dark from the options)
- Changes: [0120](0120-themes-beside-light-and-dark.md), only where a theme's rules live: a theme applies to any element that carries `data-skin`, not only to the page. The rest of 0120 stands. [0170](0170-design-system-scales-and-stylelint.md), only its published reference page: the page of the app replaces it as the visual reference. The rest of 0170 stands.

## Context

The design system of [0170](0170-design-system-scales-and-stylelint.md) was written down in `docs/design-system.md` and shown on a published page outside the app, a static copy of four themes that drifts from the code. A theme only applied to the whole page: each partial was nested under `:root[data-skin='<name>']`, light and dark was `data-theme` on the page, and the corner tokens were worked out once at the page's root. Two themes could not be on screen at the same time.

## Options weighed

- One theme at a time: the page shows the theme that is chosen. The themes stay as they are, but nothing can be compared.
- One frame per theme: every frame starts the whole app, and the sections of the frames do not line up.
- Scoped themes: each theme partial applies inside `@scope`, so any element with `data-skin` and `data-theme` draws in that theme, and the page puts columns side by side.

## Decision

- A theme partial is `@scope ([data-skin='<name>']) to ([data-skin]) { :scope[data-skin='<name>'] { ... } }`. The lower bound stops the page's theme at a column that carries a theme of its own; `:scope[data-skin='<name>']` keeps the specificity the rules had under `:root`.
- The default tokens in `styles.css` apply to `:root` and to every `[data-skin]`, so a column starts from the standard values and not from the page's theme. `[data-theme='light']` and `[data-theme='dark']` set `color-scheme` and `--dark` on any element; `light-dark()` then picks per column.
- The corner tokens `--radius-*` live in that same block, so they follow the column's `--corner`. Tailwind's `rounded-*` reads them through `@theme inline reference`, which prints no variables of its own.
- `/design`, for the owner only, opens from the Management group of the System page. It has six sections: colours, contrast, type, corners and shadows, icons and the shared components. Each section is a row of 62 columns, every theme in light and in dark, the chosen theme first. The rows scroll sideways together.
- The page reads every colour as its column draws it and shows its hex value; the contrast section measures the pairs of text and background and marks a pair below 4.5:1.
- The page is built from the shared classes and components themselves, so it cannot drift from the app. The published page is no longer kept up to date.

## Consequences

A theme that sets something outside its scope block reaches no column. A new theme partial follows the scoped form; `theme.service.spec.ts` reads the colours from it. The page renders about four hundred columns' worth of components, which a phone handles but which makes its spec slow under coverage; it has a longer timeout. The axe check of every theme still runs on the list, not on this page.
