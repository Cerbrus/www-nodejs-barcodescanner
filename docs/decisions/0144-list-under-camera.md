# 0144. The list shows under the camera while collecting

- Status: superseded by [0145](0145-fixed-list-one-message.md)
- Date: 2026-11-29
- Decided by: the owner (an idea told on 2026-11-28; build asked for on 2026-11-29)

## Context

With the collect toggle on ([0108](0108-collect-toggle-on-the-scan-page.md)) the owner scans products in the shop to take them off the list. The camera fills the whole scan page, so seeing what is still to get means leaving that page for the list and coming back.

## Options weighed

- **When the list shows**: always, or only while the toggle is on. At home a scan adds, and the list would only take room from the camera. Only while collecting.
- **How much room**: a fixed split, or the room the list needs. The list takes what it needs up to 60% of the page and scrolls past that; the camera keeps the rest and its scan frame shrinks with it.
- **What the list does**: show only, or the same tiles as the list page. A product found without a barcode, or one whose code does not read, is ticked off by a tap. The list page's tiles, grouped by section, and its tap with undo. No details, recent row or search: those stay on the list page.

## Decision

- While the collect toggle is on, the scan page shows the products to buy below the camera, grouped by section, with quantity and note. Turning the toggle off takes the list away.
- The list takes the height it needs, at most 60% of the page, and scrolls past that. The camera picture takes the rest.
- A tap on a tile checks the product off with an undo, as on the list page. A collecting scan takes the tile away when the list reloads.

## Consequences

- The list page's tiles of products to buy become one component, `app-to-buy-flow`, used by the list page and the scan page.
- Checking off with its undo message moves into `ShoppingStore.checkOff`, so both pages behave the same.
