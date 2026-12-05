# 0175. The design page shows every shared piece a theme styles

- Status: accepted
- Date: 2026-12-05
- Decided by: the owner (2026-12-05), who asked for the header, the sheet, the log lines, the toasts and texts, and the product icons and choices, and found the pills' outline too faint
- Changes: [0171](0171-design-system-page-with-every-theme.md), its list of components, and [0173](0173-every-theme-passes-the-contrast-check.md), the colour of the pills' outline. The rest of both stands.

## Context

After the tiles ([0174](0174-design-page-shows-tiles-and-sticky-buttons-fold.md)), the design page still lacked pieces that themes style or that the published design-system artifact previewed: the page header with its back link, a sheet, toasts, the log lines, the empty text, the version line, the product icon fallbacks, the disclosure and the icon choice. The toast and the log line were markup inside their own page. The pills' outline in `--line` was hard to see in themes where that colour is close to the background.

## Options weighed

- Copy the markup of each piece into the design page.
- Make the toast and the log line shared components, and show the real components.

## Decision

- The components section shows the back link, a disclosure, the icon choice and a product icon with an emoji and with a letter, the empty text, the version line, the three kinds of toast, a sheet with its heading and buttons, and four log lines of every level.
- `app-toast` draws one toast; `app-toasts` lists them. `app-log-line` draws one log line; the log page lists them.
- A pill's outline is `--text-muted`, which reaches 4.5:1 on page and surface in every theme.

## Consequences

The published design-system artifact shows nothing the page lacks; its written rules are in `docs/design-system.md`.
