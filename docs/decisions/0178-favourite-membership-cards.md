# 0178. Favourite membership cards, first and larger on the cards page

- Status: accepted, partly changed by [0179](0179-membership-cards-sorted-by-name.md)
- Date: 2026-12-13
- Decided by: the owner (2026-12-13: asked to mark cards as favourites so they show at the top of the list; out of four designs chose the star on the card page, with the favourites in a group of their own and space between; of four list views chose the larger favourites with a star on them; of two buttons chose the white pill behind a gold star when a card is a favourite)
- Changes: nothing; it adds to [0176](0176-membership-cards.md) and [0177](0177-card-code-kind-follows-from-the-code.md).

## Context

With some twenty cards, the ones used every week drown between the rest. The cards page listed them in the order they were added.

## Options weighed

- Where a card becomes a favourite: a star on every tile, a star on the card's own page, a switch in the form, or the card's page with the favourites as a group.
- How the list shows them: only space between the groups, a line with a star, a star on each favourite, or larger favourites.
- The button: a hollow star that fills in gold, or a white pill behind a gold star.

## Decision

- A card has a `favourite` flag, a column of `membership_card`. The API lists the cards of an account with the favourites first, then in the order they were added; the change of a card that leaves the flag out keeps it.
- The card's page has a star button beside the pencil: a hollow star, and for a favourite a gold star on a white pill. A tap changes it and needs a connection, as every change of a card does.
- The cards page shows the favourites first, larger, two in a row on a phone, each with a gold star in its corner; below a gap the other cards follow smaller, three in a row.
- `app-icon` can draw an icon filled; the icon font is asked for both fills.

## Consequences

A tap on a tile never changes a card, so nothing changes by accident at the till. The tiles of the other cards are smaller than before. The icon font holds both fills of every icon, a little more to load once.
