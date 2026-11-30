# 0151. Images are started before they get their tags, and `latest` moves only to master's head

- Status: accepted
- Date: 2026-11-30
- Decided by: the owner, in the audit of 2026-11-29 (findings `PKG-3`, `PKG-8`, `PKG-9` and `PKG-17`)
- Changes: in [0118](0118-images-built-beside-the-checks.md), how the images get their tags on `master`; the rest of that record stands

## Context

No image was ever started before it was published: the e2e run tests the built files, not the image. The app image installed its packages with npm without a lockfile, so it could ship other versions than the ones tested. Builds on `master` ran side by side, and a slower, older build could move `latest` back to its own commit.

## Options weighed

Not recorded beyond the findings.

## Decision

- The app image installs the API's runtime packages with Yarn from the lockfile the API build writes (`dist/apps/product/yarn.lock`), then rebuilds `better-sqlite3`. The image audit of [0149](0149-ci-runs-check-all-in-parallel-jobs.md) checks that same tree.
- Each image is started in its job before anything is tagged: the app image must answer `/api/v1/health` within 60 seconds, and the agent image must import `evdev`. Pull requests run the same two checks without pushing.
- Pushes to `master` wait in one queue (`build-master`) instead of running side by side.
- The publish job moves `latest` only when the commit is still the head of `master`; otherwise it leaves a warning, and the newer build moves it.
- Every job has a timeout.

## Consequences

- The base images are pinned by digest as well; Dependabot proposes the new digests.
