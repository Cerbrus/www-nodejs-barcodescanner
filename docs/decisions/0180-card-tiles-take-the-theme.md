# 0180. Card tiles take the theme, with the logo as a sticker

- Status: accepted
- Date: 2026-12-14
- Decided by: the owner (2026-12-14: noticed the card tiles were not themed; out of three looks chose a themed tile with the logo on a white patch, then asked for a shadow instead of a patch and more options; of six chose the glow sticker, and of five stickers the thin outline with a larger logo)
- Changes: nothing; it adds to [0176](0176-membership-cards.md), whose card page stays black on white.

## Context

The tiles of the cards page were white with black text in every theme, beside product tiles that take the theme's colours, border and shadow. Most shop logos are made for a light background.

## Options weighed

- A themed tile with the logo on a white patch: small, equal, as a mini card, or wide; floating or frosted.
- A tile in the shop's colour with a white patch.
- No patch: the logo with a shadow only, or as a sticker with a white edge, thin, thick, blurred, tilted or larger.
- Only the theme's border on the white tile.

## Decision

- A card tile is drawn like a product tile: the theme's tile colour, text, border and shadow, with the shop's colour as the bar on top.
- The logo stands on it as a sticker: a white edge of one pixel round its shape and a soft shadow, from one SVG filter on the cards page (`#card-sticker`), coloured with `--print-paper` and `--print-ink`. Logos are larger: 32 pixels high on the other cards, 52 on the favourites.
- The card's own page stays as it is: the logo and the code on white.

## Consequences

A logo whose colour is close to the theme's tile colour stays readable through its white edge. The filter works on the logo's shape, so a logo with a box of its own (Makro, Gamma) gets a white frame.
