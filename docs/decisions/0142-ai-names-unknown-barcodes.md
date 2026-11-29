# 0142. Gemini proposes the product of an unknown barcode, the rules are the fallback

- Status: accepted
- Date: 2026-11-29
- Decided by: the owner
- Supersedes: [0056](0056-naming-sections-variants.md)

## Context

[0056](0056-naming-sections-variants.md) made the rules propose the product of an unknown barcode and deferred a language model until a free service was found. The recipe import has used Google's Gemini on its free tier since 2026-11-27 ([0122](0122-recipes-imported-with-gemini.md)): the key, the model setting and `GeminiService` are in place, and the default model allows 500 requests a day. An unknown barcode comes a few times a day at most.

## Options weighed

- **When to ask**: once in the background after the shop lookup; when the naming prompt opens, a wait of 2 to 4 seconds each time; or behind a button in the prompt.
- **What to send**: only the candidates the rules found, as 0056 planned to keep a paid call small; or every product, as the import does.
- **Beside the rules**: the model's answer in place of the rules' proposal; both side by side; with or without the check by words of [0126](0126-app-checks-the-product-of-a-row.md).
- **A new product's section and icon**: from the model, or from the shop's category and the picker as now.

## Decision

**Asked once, in the background.** Right after the shop lookup of an unknown barcode ([0090](0090-lookup-in-background.md)), the API asks the model and keeps its proposal with the barcode: an existing product or a new name, and the variant. The naming prompt opens with it at once, and the push for an unknown handheld scan names the proposed product. "Try again" in the history asks again, so a barcode that waits in the inbox gets a proposal that way.

**Every product goes along**: id, name and section of each product that is not a draft, with the titles, brands and categories the shops gave. Nothing else leaves the app.

**The model's proposal comes first.** It takes the place of the rules' proposal when it holds up: an existing product that is not a draft, or a new name that is not empty. A new name equal to a product is that product. No check by words: the owner confirms every name in the prompt, and such a check would refuse good picks such as "Page Toiletrol" for Toiletpapier.

**A new product gets its section and icon from the model**, from the fixed sections and the icon names, as the import's drafts do. A section outside the set falls back to the shop's category and the keyword guess, an icon outside the names to none.

**The rules stay** for everything else: without a key, when the call fails, when the answer does not hold up. A failure never fails a scan ([0080](0080-failures-never-fail-a-scan.md)).

The rest of 0056 stands: a product can be on the list several times, told apart by its note, which is the variant; a barcode can carry that variant; the rules of 0056 are the fallback.

## Consequences

- A call per unknown barcode, and one per "try again". The product list is a few thousand tokens.
- The barcode keeps the proposal, so the schema gets a migration.
- The push may wait a few seconds longer for the model's answer.
- The test runs need a stand-in for Gemini; the browser test of draft products brings one.
