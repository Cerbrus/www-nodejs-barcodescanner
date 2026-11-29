# 0145. The list under the camera has a fixed height, and one message shows at a time

- Status: accepted
- Date: 2026-11-29
- Decided by: the owner
- Supersedes: [0144](0144-list-under-camera.md)

## Context

[0144](0144-list-under-camera.md) put the products to buy under the camera while collecting, at the height the list needs up to 60% of the page. Tried in the shop on 1.2.136: the camera picture changes size as products leave the list, and the messages of quick scans stack up to three over the list.

## Options weighed

- **The list's height**: the height it needs, or a fixed share. A fixed share keeps the camera picture the same size however long the list is. The owner chose the size the camera has now with a long list: the list takes 60% of the page.
- **Messages**: up to three at once, or one. One, and a new message takes the place of the one shown; this holds for every page, not only the scan page.

## Decision

- While the collect toggle is on, the list under the camera takes 60% of the page, also when it holds few products or none, and scrolls past that. The camera picture takes the rest.
- One message shows at a time. A new message replaces the one shown and gets its own five seconds.
- The rest of [0144](0144-list-under-camera.md) stands: the list shows only while collecting, grouped by section, and a tap checks a product off with an undo.

## Consequences

- An undo offered by a message is gone as soon as the next message shows; the history page still undoes the last scan.
