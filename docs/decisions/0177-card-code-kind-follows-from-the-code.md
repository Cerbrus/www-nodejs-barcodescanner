# 0177. The kind of a card's code follows from the code; five more shops; every shop has a logo

- Status: accepted
- Date: 2026-12-13
- Decided by: the owner (2026-12-13: asked whether the kind of code could follow from what is typed or read, and chose the design without a field for it; asked for the name field above the details; reported the Makro logo as wrong, yellow letters on blue and not red; missed Karwei; asked for the shops of the cards in their PasNL account that the app lacked; disliked the Air Miles logo and picked the Dutch bird with the name beside it out of four; asked for a logo for every shop that showed its name, and picked one for each from the options found on Commons and on the shops' own sites)
- Changes: [0176](0176-membership-cards.md), for the kind of code in the form, the set of shops and where a logo may come from. The rest of 0176 stands.

## Context

The form of a card had a row of buttons for the kind of code. A typed code mostly tells its own kind: thirteen or eight digits with a right check digit are an EAN code, plain characters fit Code 128 and anything else a QR code. The camera and a picture already set the kind with the code. Makro's card number, 0706 4087 1102 0, has thirteen digits but a wrong EAN check digit: it is a Code 128 number, Makro's usual kind. Typed with its spaces, Code 128 and QR kept them inside the code, and two saved cards had them.

0176 left Karwei out because its site refused to be read; in the owner's browser it can be read. The owner's other cards needed ANWB, Avia, Texaco and Louis. The Makro logo was an older red one; Makro's current logo is on Commons only as a picture. Commons has no Air Miles logo but an old wordmark.

## Options weighed

- The kind: a field as before; detected with the field kept as an override; detected without a field.
- The order when a code fits more than one kind: the shop's usual kind first, or a right EAN check digit first.
- Logos: only SVG files from Commons, or also pictures; for Air Miles the Commons wordmark, the Dutch bird from airmiles.nl, the bird with the name beside it, or the name only.

## Decision

- The form has no field for the kind. `cardFormatOf` in the web app (`app/card-format.ts`) picks it, as only the web app needs it: the kind that was read or saved while the code fits it, then an EAN kind whose check digit is right, then the shop's usual kind, then the EAN kind of the code's length when its check digit is wrong, so the typo shows and the card cannot be saved, then the first kind the code fits. A code of only digits and spaces loses its spaces for every kind.
- The name field stands just above the details.
- Five shops join the set: Karwei, ANWB, Avia, Texaco and Louis. Their colours were read from their own sites in the owner's browser: Karwei black from its buttons, ANWB the yellow of its logo, Avia, Texaco and Louis the red of their buttons. Makro's colour is the blue of its site's header. No source names the kind of code of these five; they start at Code 128, which Louis's eight-digit number needs, and the rule above makes a right EAN number an EAN code anyway.
- A logo may be an SVG or a PNG file. Makro and Karwei use the PNG files on Commons that are marked as too simple for copyright.
- Every shop has a logo. Where Commons has one marked as too simple for copyright, that one is used: Avia, Texaco, Louis, Hoogvliet and Gamma join Makro and Karwei. Otherwise the logo comes from the shop's own site, as the owner chose: Poiesz, Rituals, Holland & Barrett, Intratuin, Welkoop, Pets Place, Maxi Zoo, Scapino, vanHaren and ANWB. A logo drawn inside the site's page was saved as an SVG file with its colours written in; one drawn in white for a dark header takes the shop's own colour, so it shows on the white card (Rituals, Welkoop, Maxi Zoo).
- Air Miles has the bird of airmiles.nl's own app icon with "Air Miles" beside it in the bird's blue, made into one PNG file.

## Consequences

The form has one field less and cannot give a code a kind it does not fit. A code that fits several kinds may get another kind than on the plastic card, which a till reads the same. The logos from the shops' own sites, Air Miles included, are the brands' own pictures in a public repository, not files whose copyright was checked; each can go back to showing the shop's name if that matters. A logo that a shop changes on its site is not followed by the app.
