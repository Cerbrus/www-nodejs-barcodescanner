# 0148. Yarn keeps its supply-chain defaults, and Node's version is written once

- Status: accepted
- Date: 2026-11-30
- Decided by: the owner, in the audit of 2026-11-29 (findings `PKG-10` and `PKG-13`)

## Context

`.yarnrc.yml` switched off Yarn's own defaults: no minimum age for a new release, install scripts for every package and packages from git. Node's version was written in six places, none of them for a local install, and they could drift.

## Options weighed

Not recorded beyond the findings: keep the settings as they were, or return to Yarn's defaults and allow builds per package.

## Decision

- `.yarnrc.yml` holds only `nodeLinker` and `yarnPath`, so Yarn's defaults apply: a release must be a day old, install scripts do not run, and packages do not come from git.
- Build scripts run only for the packages listed in `dependenciesMeta` of `package.json`: `better-sqlite3`, `nx`, `@parcel/watcher`, `lmdb` and `msgpackr-extract`. A new package that needs its build gets an entry there. An urgent security update younger than a day goes into `npmPreapprovedPackages` in `.yarnrc.yml`.
- `.nvmrc` holds Node's major version, 26, for CI, the Dependabot reviewer and a local `nvm`. `package.json` asks for Node 24 or newer. `tools/check-node-version.mjs`, run by `yarn check:lint`, fails when the Dockerfile's base images, the major version of `@types/node` or a workflow's `node-version` differ from `.nvmrc`.

## Consequences

- Builds on [0032](0032-newest-node.md) and [0083](0083-yarn-nx-monorepo.md).
- A Dependabot pull request for a new Node base image stays red until `.nvmrc` and `@types/node` follow it; Dependabot cannot leave `@types/node` out of its rule against majors.
- A worktree under `.claude/worktrees/` reads the main checkout's `.yarnrc.yml` too, because Yarn reads the files of the folders above.
