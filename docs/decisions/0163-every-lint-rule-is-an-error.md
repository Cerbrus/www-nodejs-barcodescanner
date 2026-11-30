# 0163. Every lint rule is an error, and lint guards the layers, the files and the transactions

- Status: accepted
- Date: 2026-11-30
- Decided by: the owner, in the audit of 2026-11-29 (findings `ARCH-1`, `ARCH-12` and `ARCH-13`)

## Context

Lint passed with warnings, so a warning was never fixed. The layer rules missed imports of a bare folder and the `process` object in other forms than `process.env`. "One class per file" ([0079](0079-one-thing-per-file-and-table-owner.md)) was enforced by nothing, and `ListService` opened its own transactions outside `TransactionRunner`.

## Options weighed

Not recorded beyond the findings.

## Decision

- Every rule that was a warning is an error, among them `max-lines-per-function`, `no-unused-vars` and `prefer-object-spread`.
- `max-classes-per-file` is 1 in `src/api`, `core/services`, `core/logging` and `data/entities`.
- The layer rules also catch an import of a bare folder, any use of `process` outside `AppConfig`, and `typeorm` or `@nestjs/typeorm` in `src/api`. `libs/shared` may not import `fs`, `path`, `crypto` or `node:*` outside its specs.
- `.transaction()` may be called only in `src/data/transaction.runner.ts`.

## Consequences

Builds on [0025](0025-api-layers.md), [0079](0079-one-thing-per-file-and-table-owner.md) and [0085](0085-strict-lint-rules.md). Seeding, the list's changes, a batch of offline changes, the recipe import and keeping an offered recipe each run as one transaction through `TransactionRunner`, and their events go out after it.
