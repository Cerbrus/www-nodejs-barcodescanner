# 0172. The image audit ignores the tar advisories that reach it through node-gyp, until node-gyp takes tar 8

- Status: accepted
- Date: 2026-12-05
- Decided by: the owner (first chose on 2026-12-05 to wait for node-gyp, then, after asking what the ignore does, chose to ignore the advisories and to have a pull request ready that clears the list once the package is updated)

## Context

On 2026-12-05 nineteen high advisories were published for `tar` below 8.0.0; the fixes exist only in `tar` 8, released on 2026-11-28. The app's image holds `tar` 7.5.24 for one reason: `better-sqlite3`'s install script runs `node-gyp`, which it does not declare, so Yarn adds `node-gyp@latest` (locked at 12.2.0), and `node-gyp` asks for `tar` ^7. The running app never unpacks an archive; `node-gyp` uses `tar` only to unpack Node's headers when `better-sqlite3` has no prebuilt binary to download. `node-gyp` 13.1.0, the newest, still asks for `tar` ^7; the upgrade is open as [nodejs/node-gyp#3396](https://github.com/nodejs/node-gyp/pull/3396). The image audit (`check:audit`, [0149](0149-ci-runs-check-all-in-parallel-jobs.md)) fails on a high advisory, so every push to master built but did not release.

## Options weighed

- Wait for a `node-gyp` release on `tar` 8, with no release until then.
- Force `tar` 8 with a Yarn resolution: the lockfile that the API build writes for the image then lacks `tar`, and the image's `yarn install --immutable` fails.
- Exclude `node-gyp` from the audit: shorter, but it hides every later advisory below `node-gyp` too.
- Ignore exactly these nineteen advisories.

## Decision

- `npmAuditIgnoreAdvisories` in `.yarnrc.yml` lists the nineteen advisory ids, the numeric npm ids that `yarn npm audit` prints. Yarn reads the file from `dist/apps/product` upwards, so `check:audit` applies it locally and in CI.
- Nothing installed changes: `tar` 7.5.24 stays in the image. A new advisory, for `tar` or anything else, still fails the audit.
- The ignore ends when a `node-gyp` release takes `tar` 8: `yarn up -R node-gyp`, an empty list, and this record marked dropped. A draft pull request that empties the list waits for that release; the plan names it.

## Consequences

Releases go on. The nineteen ids are hidden wherever they appear in the tree, and from the overview of all advisories that each CI run writes, until the list is emptied. Yarn does not warn when an ignored id no longer matches anything, so the plan item and the draft pull request are what keep the list from staying behind.
