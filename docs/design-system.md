# Design system

The look of the web app in one place: the tokens, the shared classes and components, and what a theme may change. The source is `apps/product-front/src/styles.css` (tokens), `src/styles/` (shared classes and the themes) and `src/app/components/` (shared components); this page describes them, and the files win when they differ. The app shows them on its design system page (`/design`, for the owner, from the Management group of the System page): every theme in light and dark side by side, with the colours as drawn, their contrast, the type, corners, shadows, icons, the list and recipe tiles and every shared component a theme styles ([0171](decisions/0171-design-system-page-with-every-theme.md), [0174](decisions/0174-design-page-shows-tiles-and-sticky-buttons-fold.md), [0175](decisions/0175-design-page-shows-every-themed-piece.md)). Decided in [0170](decisions/0170-design-system-scales-and-stylelint.md), on top of [0089](decisions/0089-tailwind-and-css-variables.md), [0120](decisions/0120-themes-beside-light-and-dark.md), [0165](decisions/0165-global-styles-are-scss-partials.md) and [0167](decisions/0167-shared-pieces-of-the-web-app-are-components.md).

## Rules

- A component's SCSS takes every colour, size, weight, corner and shadow from a token. stylelint (`stylelint.config.mjs`, in `yarn lint:all`) fails on anything else; the theme partials are skipped.
- Templates use the same scales through Tailwind: `text-sm`, `rounded-md` and `font-semibold` are the tokens below. Colours in a template go through a variable too: `bg-(--photo-backdrop)`.
- A new step goes in `styles.css`, with a row on this page; a component never adds a value of its own.

## Colours

Each written in `:root` of `styles.css`; a colour that differs between light and dark uses `light-dark()`. Every theme sets its own values.

| Token                                           | Standard theme, light / dark      | For                                                                                            |
| ----------------------------------------------- | --------------------------------- | ---------------------------------------------------------------------------------------------- |
| `--page`                                        | `#f3f4f6` / `#111418`             | behind everything                                                                              |
| `--surface`                                     | `#fff` / `#1a1f26`                | cards, sheets, fields, buttons                                                                 |
| `--text`                                        | `#1c2330` / `#e8eaed`             | text                                                                                           |
| `--text-muted`                                  | `#6b7280` / `#9aa3af`             | labels, hints, secondary text                                                                  |
| `--line`                                        | `#e2e5ea` / `#2a313b`             | borders and dividers, the plain pill                                                           |
| `--accent`, `--accent-text`                     | `#0f766e` / `#2dd4bf`, text on it | the primary button, the chosen segment, links, focus                                           |
| `--tile-buy`, `--tile-recent`, `--tile-neutral` | red, green, grey                  | the tiles of the list: to buy, recent, other ([0049](decisions/0049-colours-carry-meaning.md)) |
| `--tile-text`                                   | `#fff`                            | text and icons on a tile                                                                       |
| `--warning`, `--warning-text`                   | `#fbbf24`, `#1c2330`              | the warning pill, offline banner                                                               |
| `--danger`, `--danger-text`                     | `#dc2626` / `#f87171`, text on it | delete, errors, the count badge, the draft mark                                                |
| `--toast`, `--toast-text`                       | `#1f7a4d`, `#fff`                 | the messages at the bottom                                                                     |
| `--backdrop`                                    | black at 55%                      | behind an open sheet                                                                           |
| `--photo-backdrop`                              | `#fff`                            | behind product pictures, which often have a transparent background                             |
| `--photo-fade`, `--photo-text`, `--photo-band`  | black, white, a gradient          | the band with the name over a recipe picture                                                   |
| `--camera`, `--camera-text`                     | black, white                      | the scan page around and over the camera picture, the same in every theme                      |
| `--camera-scrim`, `--camera-shade`              | black at 65% and 35%              | the labels over the camera, the shade outside the aiming frame                                 |
| `--camera-frame`, `--camera-frame-width`        | white at 85%, 3px                 | the aiming frame                                                                               |
| `--print-paper`, `--print-ink`                  | white, black                      | recipe codes and the printed sheet, whatever the theme                                         |

`theme.service.spec.ts` fails when `--toast-text` or `--danger-text` has a contrast under 4.5:1 on its background, in any theme, light or dark.

## Type

| Token         | Size      | Used for                                               |
| ------------- | --------- | ------------------------------------------------------ |
| `--text-2xs`  | 0.6875rem | the note on a tile, the navigation labels, flow labels |
| `--text-xs`   | 0.75rem   | pills, field labels, section titles, the log           |
| `--text-sm`   | 0.875rem  | body text in lists and sheets, segments, the back bar  |
| `--text-base` | 1rem      | fields and buttons                                     |
| `--text-lg`   | 1.25rem   | a quantity, a section's emoji                          |
| `--text-xl`   | 1.375rem  | the page title                                         |

Weights: `--font-weight-normal` 400, `--font-weight-semibold` 600 for controls and labels (buttons, segments, field labels), `--font-weight-bold` 700 for titles and badges (page and section titles, pills, the count badge). Fonts: `--font` for the app, which a theme may change, and `--font-mono` for the log. Markdown text sizes its headings in `em`, relative to where it stands.

## Icons

Every icon is `<app-icon name="..." />` from the Material Symbols font, outlined, or filled with `[filled]="true"` (the favourite star). Its size is a font size:

| Token        | Size | Used for                                         |
| ------------ | ---- | ------------------------------------------------ |
| `--icon-xs`  | 16px | small marks beside text                          |
| `--icon-sm`  | 18px | icons in section titles, segments, small buttons |
| `--icon-md`  | 20px | icons in buttons and banners                     |
| `--icon-lg`  | 26px | the navigation tabs, search results              |
| `--icon-xl`  | 34px | the icon picker                                  |
| `--icon-2xl` | 48px | empty states and notices                         |

## Corners, borders and shadows

The corners live with the colour tokens, on `:root` and every `[data-skin]`, so they follow the `--corner` of the theme around them; Tailwind's `rounded-*` reads them through `@theme inline reference`.

| Token           | Value × `--corner` | Used for                               |
| --------------- | ------------------ | -------------------------------------- |
| `--radius-xs`   | 4px                | small pictures, the busy bar, code     |
| `--radius-sm`   | 8px                | pills, icon buttons, a chosen segment  |
| `--radius-md`   | 10px               | buttons, fields, the segments, the log |
| `--radius-lg`   | 14px               | cards, tiles, lists, panels, toasts    |
| `--radius-xl`   | 18px               | the top of a sheet, the login card     |
| `--radius-full` | a pill             | the count badge, a quantity            |

Nested corners step down by the padding between them, as the chosen segment (8px) inside the segments (10px with 2px padding). Borders are `var(--border-width) var(--border-style) var(--line)`; a tile uses `--tile-border-width`. Shadows: `--shadow` for cards and tiles, `--shadow-control` for buttons, `--shadow-float` for floating panels and the log window.

## Spacing

Pixels on a 4px grid with half steps: 2, 4, 6, 8, 10, 12, 16, 20, 24, 28. 1px and 3px only for the optical fit of the smallest pieces. A page is at most 720px wide with 12px around it; cards have 12px inside, sheets 16px. In templates Tailwind's spacing is the same grid (`gap-2` is 8px, `mt-3` 12px).

## Shared classes

In `src/styles/`, inside `@layer components`, so a Tailwind utility on an element wins.

| Partial              | Classes                                                                                                                 |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `_page.scss`         | `.page`, `.page-title`, `.back-bar`, `.section-title`, `.card` (`.selected`), `.muted`, `.empty`                        |
| `_buttons.scss`      | `.btn` (`.primary`, `.danger`), `.icon-button` (`.accent`), `.disclosure`                                               |
| `_forms.scss`        | `.field`, `.field-label`, `select.field`, `.clearable` with `.clear-button`, `.check-list`, `.check-item`, `.check-row` |
| `_badges.scss`       | `.pill` (`.accent`, `.warning`), `.count-badge`, `.draft-mark`                                                          |
| `_segments.scss`     | `.segments` (`.wide`), `.segment` (`.chosen`)                                                                           |
| `_sheet.scss`        | `.sheet`, `.sheet-dialog` (`.full`), `.sheet-head`                                                                      |
| `_tiles.scss`        | `.tile-grid`, `.flow`, `.flow-cell`, `.flow-label`                                                                      |
| `_progress.scss`     | `.busy-bar`                                                                                                             |
| `_icons.scss`        | `.tile-icon`, `.spinning`                                                                                               |
| `_markdown.scss`     | `.markdown-text`                                                                                                        |
| `_pull-refresh.scss` | the pull to refresh                                                                                                     |

## Shared components

Use these before writing the markup again: `app-sheet` (a dialog with its required `heading`) with `app-sheet-actions` for its buttons, `app-confirm` for a delete question, `app-search-field`, `app-segments`, `app-disclosure`, `app-back-link`, `app-icon`, `app-item-icon` (in three sizes), `app-icon-choice`, `app-item-tile`, `app-recipe-face` (the face of a recipe tile, inside the `.recipe` class), `app-toast` (one toast; `app-toasts` lists them), `app-log-line` (one line of the log). [architecture.md](architecture.md) describes each.

## Themes

A theme ([0120](decisions/0120-themes-beside-light-and-dark.md)) is a partial in `src/styles/themes/` in the form `@scope ([data-skin='<name>']) to ([data-skin]) { :scope[data-skin='<name>'] { ... } }`, so it applies to the page and to any element that carries `data-skin`; the lower bound stops it at an element with a theme of its own. The standard tokens apply to `:root` and every `[data-skin]`, and `data-theme='light'` or `'dark'` on an element sets its appearance ([0171](decisions/0171-design-system-page-with-every-theme.md)). It may set every colour, `--font`, `--corner`, `--border-width`, `--border-style`, `--tile-border-width`, the three shadows, `--page-image` and `--page-image-size`, `--section-prefix`, the tile icon inversion and the photo band, and carry a few rules of its own, such as a title font and its size. It does not change the type, icon, weight or corner scales, nor the camera and print colours.
