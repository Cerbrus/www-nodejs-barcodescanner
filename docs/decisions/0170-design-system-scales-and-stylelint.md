# 0170. The web app's styles come from one design system: scales as tokens, checked by stylelint

- Status: accepted, partly changed by [0171](0171-design-system-page-with-every-theme.md)
- Date: 2026-12-05
- Decided by: the owner (he asked on 2026-12-03 whether a design system could be drawn from the app and what was inconsistent, and on 2026-12-05 took the proposal, with the log page following the theme and a visual reference page beside the files)

## Context

Colours, the font, borders, corners and shadows were already variables that the themes set ([0120](0120-themes-beside-light-and-dark.md)). Sizes were not: the component styles held about thirty different font sizes ("small" was 0.85rem, 0.875rem, 0.9rem and Tailwind's `text-sm`), twelve corner radii, icon sizes in pixels, and weights 600 and 700 used for the same kind of label. The log page had a dark terminal palette of its own that ignored the theme, the scan page wrote black and white over the camera, placeholders and the default border colour came from Tailwind's gray, three pages each styled `.draft-mark` differently, and `--danger` was too dark to read as text in the dark appearance. Nothing checked the rule against fixed colours, so those got in.

## Options weighed

- Leave the sizes free and only fix the stray colours.
- Scales as tokens, shared by the SCSS and Tailwind's utilities, everything moved onto them, and stylelint to keep it that way.

## Decision

- `@theme static` in `styles.css` holds the scales, so `text-sm` in a template and `var(--text-sm)` in SCSS are the same value:
    - type `--text-2xs` 0.6875rem, `--text-xs` 0.75rem, `--text-sm` 0.875rem, `--text-base` 1rem, `--text-lg` 1.25rem, `--text-xl` 1.375rem;
    - weights `--font-weight-normal` 400, `--font-weight-semibold` 600 for controls and labels, `--font-weight-bold` 700 for titles and badges;
    - corners `--radius-xs` 4px, `--radius-sm` 8px, `--radius-md` 10px (buttons, fields, segments), `--radius-lg` 14px (cards, tiles, panels), `--radius-xl` 18px (sheets), `--radius-full` (pills), each times `--corner`.
- `:root` adds icon sizes (`--icon-xs` 16px to `--icon-2xl` 48px), `--font-mono`, `--backdrop` behind a sheet, `--photo-backdrop` behind product pictures, and the colours over the camera (`--camera`, `--camera-text`, `--camera-scrim`, `--camera-shade`, `--camera-frame`, `--camera-frame-width`), which stay the same in every theme.
- Spacing stays in pixels on a grid of 4px with half steps (2, 6, 10); 1px and 3px only for the optical fit of the smallest pieces.
- The log page takes the theme's colours, font size and shape; it keeps its monospaced font (`--font-mono`) and its window bar.
- `--danger` and `--danger-text` have a dark value of their own, so red text is readable on a dark page.
- `.draft-mark` is one shared rule in `_badges.scss`: a red warning icon, and on the product page a warning pill.
- stylelint (`stylelint.config.mjs`, part of `yarn lint:all`) checks every SCSS file of the web app except the themes: no hex, named or `rgb()`-style colours, font sizes only from `--text-*` and `--icon-*` (or relative to their context in `em`, `cqw` or `pt`), weights only from `--font-weight-*`, corners only from `--radius-*`, 0 or 50%, shadows only from variables, and no border width in pixels.
- `docs/design-system.md` describes the tokens, the shared classes and components, and what a theme may change. A published page shows them visually; it is a picture of the files, and the files win when they differ.

## Consequences

Sizes moved by at most a pixel or two where they were merged onto a step. A theme still changes colours, fonts, `--corner`, borders and shadows; it does not change the scales, and its own title sizes stay in its partial, which stylelint skips. A new size, weight or corner is a new step in `styles.css`, not a value in a component.
