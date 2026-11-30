# 0166. The service worker is TypeScript, built with the app and sharing its constants

- Status: accepted
- Date: 2026-11-30
- Decided by: the owner, in the audit of 2026-11-29 (findings `FRONT-18` and `FRONT-19`)
- Changes: in [0104](0104-shared-library.md), that the service worker's file-name pattern stays a copy in a plain script; the rest of that record stands

## Context

`src/sw.js` was a hand-written script outside lint and the type check, with its own copy of the cache names, the message types and the pattern of a versioned file. Its cache of the app's files only grew: the files of every old release stayed on the phone.

## Options weighed

Not recorded beyond the findings.

## Decision

- The service worker is `src/sw/service-worker.ts`, started by `src/sw/main.ts`. `tools/build-service-worker.mjs` bundles it with esbuild to `/sw.js`, through the Nx target `product-front:service-worker`, which the build and the serve target run first.
- `app/offline-files.ts` holds the cache names and keys, the message types and the pattern of a versioned file; the worker, `UpdateService` and `PushService` import it. The worker is linted and tested like the rest of the web app.
- When the page asks it to keep the loaded files, the worker deletes the versioned files in its cache that are neither in `/app-files.json` nor named by the page. It never deletes the page itself, fonts from another site or files in `/media/`, and deletes nothing when the list cannot be read.

## Consequences

The API keeps its own copy of the versioned-file pattern (`core/rules/versioned-file.ts`). Cached icons under `/icons/` still only grow.
