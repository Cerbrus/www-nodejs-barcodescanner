# 0149. CI runs `yarn check:all`, split into parallel jobs, and finds tests by their names

- Status: accepted
- Date: 2026-11-30
- Decided by: the owner, in the audit of 2026-11-29 (findings `DOCS-2`, `TEST-3`, `TEST-15`, `TEST-16`, `TEST-17`, `PKG-1`, `ARCH-14` and `FRONT-17`)
- Supersedes: [0084](0084-build-gates.md)
- Changes: in [0083](0083-yarn-nx-monorepo.md), that the API tests are plain scripts outside Nx; the rest of that record stands

## Context

[0084](0084-build-gates.md) had the build run lint, the tests and the end-to-end test before an image is made. Three lists of what that means had drifted apart: `build.yml`, `CLAUDE.md` and the instructions of the two agents. The API and shared test scripts named their spec files by hand, so a new spec that nobody added never ran. The checks ran one after another in one job, and `test:all` ran only the web app's tests.

## Options weighed

- Keep the lists and add a check that they agree.
- One command that is the checks, used by CI, the docs and the agents, with the spec files found by their names.

## Decision

- `yarn check:all` runs, in this order: `check:lint` (lint with the type check, the format check, the spec check, knip, madge, `yarn dedupe --check` and the Node version check), `check:api` (API unit and integration tests and the shared library's tests, with coverage), `check:web` (the web app's tests with coverage), `check:e2e` (`yarn e2e`), `check:agent` (the hardware agent's tests with coverage), `check:scripts` (shellcheck on every shell script, the release train's carry test and the bats tests), `check:audit` (`yarn npm audit` of the packages the app image installs, failing on a high or critical advisory) and `check:workflows` (zizmor and actionlint).
- `build.yml` runs each part as its own job, side by side: lint, api, web, e2e, agent and scripts, audit, workflow audit. One job named `checks` passes only when all of them passed; the release train and the publish step look for that name.
- The web app's budgets are errors, not warnings: 600 kB for the initial files and 2 kB for one component's styles. A build over them fails `yarn product-front:build` itself, so `yarn e2e` and `check:all` fail on it locally and in CI. A failed e2e keeps Playwright's results as a run artifact for 7 days.
- Spec files are found by their names: API unit specs are any `*.spec.ts` under `apps/product-api/src/` outside `src/test/`, integration specs `apps/product-api/src/test/*.integration.spec.ts`, shared specs `libs/shared/src/**/*.spec.ts`, and e2e specs `e2e/*.e2e.ts`. Nothing has to be registered.
- `tools/specs-next-to-files.mjs`, part of `yarn lint:all`, fails on a component, page, service, directive, pipe or store of the web app without a spec beside it, unless its file is in the script's list with the spec that covers it.
- `product-api` has the Nx targets `test` and `test-integration`, `shared` has `test` and `typecheck`, and `yarn test:all` runs the tests of every project.
- Every job has a timeout.

## Consequences

- The rule of [0084](0084-build-gates.md) stands in substance: nothing is published before every check passed, and a web app change comes with its test, which lint now enforces.
- Running `yarn check:all` locally needs `pipx` (coverage.py and zizmor), Docker (actionlint) and shellcheck.
- The coverage parts compare with a baseline, see [0150](0150-coverage-only-goes-up.md).
