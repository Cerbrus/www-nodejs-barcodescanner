# 0179. Membership cards are sorted by name

- Status: accepted
- Date: 2026-12-14
- Decided by: the owner (2026-12-14: asked for the cards to be sorted by name by default)
- Changes: [0178](0178-favourite-membership-cards.md), only for the order inside the two groups: by name instead of the order the cards were added. The favourites still come first; the rest of 0178 stands.

## Context

With nineteen cards the order they were added in says nothing. The shop ids do not sort as the shops' names do: `ah` comes before `airmiles`, "Air Miles" before "Albert Heijn".

## Options weighed

- Sorting in the web app, which knows the shops' names, or in the API, which until now knew only their ids.

## Decision

- A card's name is its title: the shop's name and the card's own name ("Lidl · Plus"), or the own name alone for a card of another shop. `cardTitle` and the shops' names (`CARD_SHOP_NAMES`) moved to the shared library for it, the names with the set of shops in `card-shops.ts`.
- The API sorts: the favourites first, then each group by title, compared the Dutch way without regard to case or accents and with numbers by their value; on an equal title the oldest card first. The web app keeps the order it gets.

## Consequences

A card of another shop sorts by its own name between the shops. The shops' names are written once, in the shared library; `app/card-shops.ts` keeps their logo, colour, kind of code and group.
