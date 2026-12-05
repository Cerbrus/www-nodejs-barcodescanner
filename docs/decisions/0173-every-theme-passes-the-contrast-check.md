# 0173. Every theme passes the contrast check, and the accessibility baseline is empty

- Status: accepted, partly changed by [0175](0175-design-page-shows-every-themed-piece.md)
- Date: 2026-12-05
- Decided by: the owner asked to fix every contrast problem the design page shows (2026-12-05); how each theme was fixed was left to Claude
- Changes: [0168](0168-accessibility-is-checked.md), its consequence that the baseline waits for a theme pass. The rest of 0168 stands.

## Context

With every theme side by side ([0171](0171-design-system-page-with-every-theme.md)), axe found 610 texts under 4.5:1 on the design page, and the accessibility baseline of the browser test listed 49 known failures. Most were `--text-muted` on the page or a surface, `--accent` on a surface, `--danger` on a surface, white or dark text on a tile, the note line of a tile drawn at 85% opacity, and the pills with text on `--line`.

## Options weighed

- Lower the bar for some themes, such as the retro ones, and keep them in the baseline.
- Change each failing colour by as little as it takes, keeping its hue, and empty the baseline.

## Decision

- Every pair of text and background a theme uses reaches 4.5:1 in light and dark. A failing colour moves in lightness only, keeping its hue, by as little as it takes, aiming at 4.6:1. Where moving the text cannot help, the background moves.
- What must pass, per theme: `--text` and `--text-muted` on `--page` and `--surface`; `--accent` on `--surface`, and at least 3:1 on `--page` for icons; `--accent-text` on `--accent`; `--danger` on `--surface`; `--danger-text` on `--danger`; tile text on each tile as the theme draws the tile; warning and toast text on their background.
- Some themes changed visibly. Windows 95 light: a slightly lighter teal (`#088383`), black for muted text and a dark red for danger. Windows 95 dark: a lighter blue accent with black text on it. Sticky notes light: a darker red accent. Koningsdag light: a darker orange accent with white text on it.
- Neon and Tron tint their tiles with `--tile-tint` (16%) over the page; the design page mixes the tile the same way before it measures.
- Pills have an outline instead of a filled background, and their text is `--text`; an accent pill has an accent outline.
- The note line of a tile has full opacity.
- The design page marks a pair under 4.5:1 with its warning icon only, no longer in `--danger`, since that colour is not meant for the page.
- `e2e/a11y-baseline.json` is empty.

## Consequences

A new theme or colour change that drops a pair under 4.5:1 fails the browser test, since the baseline has nothing to hide behind; the design page shows which pair. Muted text on Windows 95 light is as dark as the rest of the text there.
