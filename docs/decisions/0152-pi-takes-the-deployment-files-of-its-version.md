# 0152. The Pi takes its deployment files from the version it runs

- Status: accepted
- Date: 2026-11-30
- Decided by: the owner, in the audit of 2026-11-29 (finding `PKG-6`)
- Changes: in [0092](0092-updater-checks-and-lock.md), where the updater fetches its scripts and the compose file; the rest of that record stands

## Context

The updater fetched `docker-compose.yml`, `update.sh`, `firewall.sh` and `backup.sh` from `master` every minute and ran them as root. A push to `master` reached the Pi's root shell at once, before any check had passed and before its images existed, and a script that did not parse was installed all the same.

## Options weighed

Not recorded beyond the finding: follow `master`, or follow the published version.

## Decision

- `update.sh` reads `APP_VERSION` from the app image on the Pi and fetches the four files from the git tag `v<version>` of that version. Right after `docker compose pull` it fetches them again from the tag of the version it pulled, before `docker compose up`.
- A script is installed only when `bash -n` passes. An image without a published version (`dev`, or a pinned image built before this), or a tag that does not exist yet, keeps the files the Pi has.
- `install.sh` takes its files from the latest GitHub release instead of `master`.

## Consequences

- A change to the deployment files reaches the Pi only once its version is published and tagged, together with the images it was checked with. A rollback by `IMAGE_TAG` ([0093](0093-rollback-by-image-tag.md)) brings back the files of that version too.
- The updater on the Pi before this release still fetches the new `update.sh` from `master` once; from then on the Pi follows the tags.
