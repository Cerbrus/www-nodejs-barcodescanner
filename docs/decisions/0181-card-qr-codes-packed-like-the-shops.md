# 0181. A card's QR code is packed the way a shop's own app packs it

- Status: accepted
- Date: 2026-12-24
- Decided by: the owner (2026-12-24: the QR code of the Action card did not work in the shop; of the two changes proposed, the packing and a smaller picture, chose the packing only; then asked for an icon-only button on the opened card that shows the old code, and chose that the app remembers nothing and that the button stands on the coloured page, bottom left)
- Changes: nothing; it adds to [0176](0176-membership-cards.md), which did not say how a QR code is packed.

## Context

The till at Action did not take the app's QR code. The saved text was the same as in the QR code of Action's own app, and the app's code read back right with a decoder. The two differed in how the text was packed: Action's code holds the letter as alphanumeric and the digits as numeric, with error correction level L; the app wrote every text as bytes, with level M. A reader should give the same text for both. Lidl's own app packs its digits as numeric too, with level M. That the packing is why the till refused the code is a guess, not a finding.

## Options weighed

- Pack each part of the text in the most compact way, with level L.
- Draw the QR code smaller, near the size in Action's app.
- A setting per card.
- A button that switches to the old code: remembered not at all, per card on the device, or per card in the account; inside the white panel or on the coloured page.

## Decision

- `qrModules` splits the text: a run of seven or more digits, or a part of only digits, is numeric; a part of only capitals, digits and the few signs QR allows is alphanumeric; anything else is bytes in UTF-8. The level is L.
- It holds for the QR code of every card. The size stays as it was.
- An opened card with a QR code has a button at the bottom left of the page (`swap_horiz`) that draws the old code, all bytes with level M, and back. Nothing is remembered: every card opens with the new code.

## Consequences

For the Action card the data in the code is byte for byte that of Action's own app; the pattern may still look different, as the mask is free. Level L repairs less damage than M, which matters little on a screen. If the till still refuses the code, the size on the screen and its brightness are next to look at.
