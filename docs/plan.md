# Plan

What is open, what was never tested, and what is known but unexplained. Decisions behind this plan are in [decisions/](decisions/README.md); how it works is in [architecture.md](architecture.md) and [deployment.md](deployment.md).

This page holds open work only ([0169](decisions/0169-plan-holds-only-open-work.md)). When an item is done, move it to [archive/done.md](archive/done.md): a row in its table with the date and time it was done (`2026-11-30 14:05`) and the version it was released in, and its story there when it has one. Then remove it here.

## Where it stands (2026-11-30, version 1.3.0)

- In daily use on the Pi: handheld and camera scanning, naming with a product proposed by Gemini or the rules, the list with variants, collecting in the shop with the list under the camera, recipes with categories, pictures, QR codes and an import from a link or text, offline shopping, push notifications, sounds at the scanner from a passive buzzer, remarks that the agent on GitHub picks up, and the release train.
- Thirty-one themes in light and dark, Dutch and English, installable on the phone. The content security policy is enforced on the Pi.
- Updates, rollback, the hourly backup and a restore on a second machine are tested. Everything finished is in [archive/done.md](archive/done.md).
- The audit of 2026-11-29 is released (item 1); what it left open is listed there.

## What comes next

1. **Audit** (owner, 2026-11-29): the whole repository audited for packages, architecture, tests, security, docs, CI, size, accessibility and reuse of web app markup. 96 verified findings in [archive/audit-2026-11-29.md](archive/audit-2026-11-29.md), walked with the owner one at a time on 2026-11-30, all accepted, several of them changed. Built on 2026-11-30 on the branch `audit/integration`, in lanes that were combined into one line of commits; every check passes locally, `yarn e2e` included. Released on 2026-11-30 as 1.2.165, then 1.3.0 with the Dependabot updates of that day. The decisions it changed are [0146](decisions/0146-approval-carries-only-an-unchanged-rebase.md) to [0169](decisions/0169-plan-holds-only-open-work.md). Open after it:
    - **Confirmed by the owner on 2026-11-30**, choices made while building:
        - A product name loses its outer spaces and every run of spaces inside it becomes one, and the name key is built on that, so "Melk halfvol" and "Melk halfvol" are one product ([0161](decisions/0161-product-names-are-unique-by-their-key.md)).
        - The emoji field takes 16 characters in the web app, the API's limit, where it took 8 ([0162](decisions/0162-exchanged-shapes-live-in-the-shared-library.md)).
        - A resend of a recipe code by the handheld agent also counts as the same delivery when a scan of that code was saved within the hour after its `scannedAt`, because a first send that timed out carried no `scannedAt`.
        - Logout ends the account's sessions on every device, and a session ends at most a year after its login ([0156](decisions/0156-logout-ends-every-session-of-the-account.md)).
        - Gemini is not asked again for a barcode within 5 minutes, kept in memory.
        - Without login settings the health check answers 503 too, so the container shows as unhealthy instead of restarting ([0155](decisions/0155-login-never-fails-open.md)).
        - The phone camera keeps its filter of 8 to 14 digits (`CAMERA_BARCODE_PATTERN` in the shared library); the API takes 6 to 14.
        - knip leaves `@angular/cli` and `@nx/devkit` out of its unused-package check: nothing imports them, but the Angular and Nx tooling needs them.
    - **Not done**:
        - The hardware agent as an ordinary user instead of root: it needs the group ids of `input` and of the PWM files on the Pi, and a try there ([0154](decisions/0154-the-agent-gets-only-its-own-settings.md)).
        - Offline changes still look each change up on its own (`ARCH-17`); the recipe paths no longer do.
        - The `preview` and `serve-static` targets that the Nx webpack plugin adds to `product-api` remain and would fail if run; a plugin option cannot remove them.
        - The two forms that edit in place (a remark, a recipe) keep their own button row; `app-sheet-actions` is for popups.
        - The docs workflow runs Prettier, the link check and the check for links to the old decisions page. The checks the audit proposed for settings in `deployment.md`, the data model in `architecture.md` and the "Changes" lines of the decisions are not written.
        - The service worker keeps cached icons under `/icons/` for good, and the API keeps its own copy of the versioned-file pattern.
        - The accessibility baseline lists 49 known contrast failures, mostly `--text-muted` in the standard and most other themes.
        - The local `apps/product-api/.env` on the owner's machine still holds the `DATABASE_*` keys of the PostgreSQL days; nothing reads them.
    - **Seen after the release** (2026-11-30): the image build with the generated lockfile, the image start checks, the image audit and the docs link check pass in CI. The API coverage on Linux came out slightly below the Windows baseline, which was lowered once by hand ([0150](decisions/0150-coverage-only-goes-up.md)). The Pi updated to 1.2.165 and answers healthy, so the migrations for the name key and the foreign key names ran on the live database; the backup of that morning had no two products with the same name key. **Not yet seen**: the firewall's new chains on the Pi and whether its updater now takes the deployment files from the version's tag (both need SSH from home).
2. **Daily use** (milestone 6): use it and fix what annoys. Most of this arrives through the feedback button.
3. **Milestone 13**, chosen by the owner on 2026-11-15, each part with its own plan before it is built:
    - **Command barcodes**: a printed sheet with codes the handheld scanner understands as commands, such as "undo the last scan", "the next scan counts down" and "the next scan goes on its own line", so the phone is not needed at the scanner.
    - **Siri shortcut**: "Hé Siri, zet melk op de lijst" calls the API with a token of its own and adds the product, matched by name with the naming rules.
    - **Share as text**: copy the products to buy as plain text, with notes and quantities.
    - **Merge products**: fold a duplicate product into another; its barcodes, list lines and history move along. A printed recipe code carries product ids, so folding a product away breaks the codes that hold it; that is to solve here. Replacing a draft product is a part of the recipe import ([0124](decisions/0124-replacing-a-draft-product.md)).
    - **Alerts to the owner**: a push notification when the scanner has been away for a while, the hourly backup fails, or a deploy does not come up healthy.
4. **Later**: several accounts with working invites, replacing `ALLOWED_EMAILS` (milestone 10). It settles whether other accounts get their own list and what they may do with products and the inbox; for now those are shared. The view of an account that is not the owner was tried only in a local container with a test session; the first second account shows it on the live site.
5. **A request field** (from the recipe import, 2026-11-27): the wider idea the import started as, a field or chat that takes any request, with an MCP server for an assistant outside the app.
6. **The registry cleanup's first weekly run** (2026-11-30): one removal of the run by hand on 2026-11-29 got a 502 from GitHub; check that the scheduled run removed it.

Deferred or blocked:

- **The ignored `tar` advisories** ([0172](decisions/0172-tar-advisories-ignored-until-node-gyp-takes-tar-8.md)): 19 high advisories in `tar` 7.5.24, published on 2026-12-05, reach the image only through `node-gyp` 12.2.0, the build tool Yarn adds for `better-sqlite3`; `.yarnrc.yml` ignores their 19 ids so releases go on. `node-gyp` 13.1.0, the newest, still asks for `tar` ^7; the upgrade is [nodejs/node-gyp#3396](https://github.com/nodejs/node-gyp/pull/3396). Once a `node-gyp` release takes `tar` 8: `yarn up -R node-gyp`, empty the ignore list, and land the draft pull request that does both.
- TypeScript 7 (Angular 22's compiler and typescript-eslint accept TypeScript below 6.1 only) and better-sqlite3 13 (TypeORM 1 accepts up to 12).
- Angular's build tools 22.3 (`@angular/build`, `@angular/cli`): they stay at 22.2 while the rest of Angular is at 22.3. Nx 24.0.6, the newest, loads `@angular-devkit/architect/node/index.js`, a path that architect 0.2203 no longer exposes, so every Angular target fails before it starts. Dependabot skips 22.3 and up for these (`.github/dependabot.yml`); remove that when an Nx release loads `@angular-devkit/architect/node` (seen 2026-11-23).

Not chosen (owner, 2026-11-15): "due again" suggestions, a "done shopping" action with trimming of recent, section order per shop, prices from the shop, shop photos as icons, multiple lists.

## Known and unexplained

- The page once froze on the iPhone after an unknown camera scan. The likely cause, the camera decoding behind the dialog, is removed; it has not happened since, but it was never reproduced either.
- The scanner sometimes reads one code twice within two seconds. The repeat pause is 1 second, so a double read more than a second apart counts twice and needs an undo.
- Cancel scan once did nothing when tapped in the naming prompt on the scan page of the installed app on the phone (2026-11-29, for a barcode with a shop card and a suggestion); the server got no request. The same barcode cancelled fine from the inbox afterwards, and cancels on the scan page worked minutes before. If it happens again, note whether the keyboard was open: the app closes it on a tap outside a text field, which can shift the sheet under the finger. It worked on the scan page again later that evening (22:31).
- The phone camera's decoder misses a small share of QR codes outright (see the phone camera section of the architecture); which printed recipes that hits is not known until one fails. The handheld scanner reads those.
- Web app tests that failed once and passed on the next run (2026-11-30): `theme.service.spec.ts` ("EventSource is not defined" after a `visibilitychange`), `icon-names.spec.ts` ("lists no icon that the app does not use") and `app.component.spec.ts` ("can load every page", a 30-second timeout on a cold first run). In CI `turning-reader.spec.ts` failed the same way: Angular's test runner shares modules between spec files unless told otherwise, so the stand-in for `@zxing/browser` in `scan.page.spec.ts` reached it when both ran in one worker. The web app tests run isolated since 1.3.0, which ends that kind of leak; whether the first two were the same is seen when they stay away. The cold-run timeout is a different matter.

## Never tested

Gone through with the owner on 2026-11-29; what remains waits for its first real occurrence.

- A train derailed by failing checks: the repair ran once, on pull request 43 (2026-11-20); the "derailed" comment and the labels `train: derailed` and `train: left behind` have not been seen.
- The labels workflow on a pull request of Dependabot: none has been opened since the labels were built on 2026-11-25.
- The agent's verdicts "needs answers", "not possible", "too large" and "not a bug": tried with a made-up comment only. "Implemented" and "checks failed" (issue 100) were set for real.
- An approval that the train refuses to carry over a rebase by the agent ([0146](decisions/0146-approval-carries-only-an-unchanged-rebase.md)): tested on six made-up cases in git only.

Not planned, no hardware for it (owner, 2026-11-15): `install.sh` on a fresh Pi, and push notifications on Android. Not planned either (owner, 2026-11-29): the agent on an issue that someone else wrote; the agent only starts after the owner's label.
