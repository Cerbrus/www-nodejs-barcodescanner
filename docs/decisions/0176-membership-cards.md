# 0176. Membership cards of shops, per account, shown in the shop's own colour

- Status: accepted, partly changed by [0177](0177-card-code-kind-follows-from-the-code.md)
- Date: 2026-12-12
- Decided by: the owner (issue 122, sent from the app as remark 48 on 2026-12-12: register shop membership cards to scan in the shop, as a barcode or QR code, on a page in the shop's branding that is looked up and not assumed, the code large with the code below it, with at least Albert Heijn, Jumbo, Lidl and Action; said while it was built that cards belong to an account and that one "other" shop beside those four is not enough)
- Changes: [0045](0045-owner-and-other-accounts.md), only for membership cards: they are the first data that an account does not share with the others. The rest of 0045 stands. [0089](0089-tailwind-and-css-variables.md), only for the colour of a shop: it is data of the shop, not a token of a theme. The rest of 0089 stands.

## Context

At the till a shop scans the customer's card, from plastic or from the shop's own app. The app is already open there, on the list or the scan page, so the card can be one tap away. A card is a number drawn as a barcode, or a text drawn as a QR code. Every account shares the list, the products and the recipes; a membership card is personal.

## Options weighed

- Where the cards live: in the browser's storage of one device, or in the database. The database is in the hourly backup and reaches every device of the account.
- Whose they are: shared like the list, or per account.
- The shops: a free text with a colour picker, or a fixed set of shops with their own colour and logo, looked up.
- Getting the code in: typing it, reading it with the camera, or reading it from a screenshot. A QR code cannot be typed, and the camera cannot see the phone's own screen, where the shop's app shows it.
- Drawing the code: a library for barcodes, or the app's own drawing as for the recipe codes.

## Decision

- A table `membership_card` with the account, the shop, a name, the kind of code and the code, owned by `MembershipCardService`. The routes under `/api/v1/membership-cards` are for every logged-in account and give, change and delete only the cards of the account that asks; a card of another account answers 404.
- The shops are a fixed set in `libs/shared` (`CARD_SHOPS`), with `other` for a shop that is not in it; a card of `other` needs a name. `app/card-shops.ts` holds each shop's name, logo, colour and usual kind of code. A colour was read from the shop's own site (its stylesheet, theme colour or web manifest) where that gave one, and otherwise from its logo on Wikimedia Commons; the logos are the Commons files that are marked as too simple for copyright. Nothing was assumed: a shop whose card or colour could not be found is not in the set, which is why Karwei, whose site refused to be read, is missing. A shop without such a logo shows its name instead.
- A card can hold details, free text of at most 500 characters that may use markdown. The owner chose, from four designs on 2026-12-12, the one that keeps them behind a fold on the card's page, with markdown: the page stays clean for the till and shows nothing personal until it is tapped.
- The kinds of code are EAN-13, EAN-8, Code 128 and QR. The form starts at the usual kind of the chosen shop; the API refuses a code that does not fit its kind, an EAN code with a wrong check digit included.
- The sheet takes a typed code, and reads one with the camera or from a chosen picture, which sets the kind with it. The reader is loaded only when it is asked for.
- The app draws the code itself as one SVG, always black on white. Its test reads every kind back with the camera's decoder.
- `/cards` lists the cards as tiles; `/cards/:id` shows one over the whole page in the shop's colour, with the logo, the code large and the number below it. Both open from the System page and from a button beside the search field of the list.
- The cards load with the list and are kept in the same snapshot, so a card shows without a connection. Adding and changing one needs a connection.
- A `membership_card` event tells open pages to load their cards again. It carries the number of the card only and reaches every account; each page gets its own cards.

## Consequences

The shop's colour is written in `app/card-shops.ts` and reaches the page as `--brand`; the rule that a colour is a theme token does not cover it. A new shop is an id in `CARD_SHOPS`, a row in `card-shops.ts` and a logo in `assets/shops/`. The code of a card is in the database and so in the private backup; it is no secret, but it is personal. Whether a shop's app shows the same code every time was not found for Lidl and Action: a card copied from a screenshot may stop working there, which only use shows. A second account sees none of the owner's cards, which is the first place where accounts differ in what they see beside the system parts.
