# 0143. A barcode can be named without its scans going on the list

- Status: accepted
- Date: 2026-11-29
- Decided by: the owner

## Context

Naming a barcode applies its waiting scans: the product goes on the list, or is collected while shopping ([0004](0004-unknown-barcode-inbox.md), UC-5). The owner wants to register new packages without adding them, for instance to name a stack of products in one go.

## Options weighed

- **Where the choice lives**: a toggle in the naming prompt; a second "link only" button beside every way of picking; or a mode on the scan page that also leaves known barcodes off the list.
- **How long the toggle holds**: reset with every prompt, kept on the device, or kept while the app is open, like the shopping toggle ([UC-23](../use-cases.md)).
- **What happens to the waiting scans**: dropped as "Cancel scan" drops them, or kept unapplied.

## Decision

**A cart toggle in the naming prompt, beside the variant field.** On by default: naming adds as before. Off: whatever way the product is picked (the proposal, the products on the list, the search, a new product), the barcode is only linked.

**It holds while the app is open** and is on again when the app starts, as the shopping toggle does. Naming a stack of new packages is then one tap on the cart, then scan and link per package.

**The waiting scans are dropped**, in the same transaction as the link, the way "Cancel scan" drops them: they stay in the history as undone, and undo passes them by.

**Known barcodes are not affected**: a scan of a known barcode adds as always, with its undo.

## Consequences

- `PUT /api/v1/barcodes/:code` takes an optional `addToList`, true when left out.
- The handheld scanner is not affected: its unknown scans still wait in the inbox, and the toggle counts when they are named.
