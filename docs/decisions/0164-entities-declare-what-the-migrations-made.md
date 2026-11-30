# 0164. The entities declare what the migrations made, and a test holds them to it

- Status: accepted
- Date: 2026-11-30
- Decided by: the owner, in the audit of 2026-11-29 (finding `ARCH-10`)

## Context

Schema changes go through migrations, with `synchronize` off ([0078](0078-migrations-only.md)). The entities did not declare the migrations' indexes and foreign key names, so TypeORM's schema builder wanted 52 changes on a freshly migrated database, and a generated migration would have undone the hand-written ones.

## Options weighed

Not recorded beyond the finding.

## Decision

- The entities declare `@Index`, `@Unique` and `foreignKeyConstraintName` with the names the migrations use.
- `migrations.integration.spec.ts` checks that the schema builder wants no change after all migrations.
- A migration writes each `CONSTRAINT ... FOREIGN KEY (...) REFERENCES ...` clause on one line: TypeORM's SQLite reader cannot read a name that spans lines. Migration `1765370000000-foreign-key-names` rebuilt `barcode`, `list_entry` and `recipe_ingredient` for that reason; their data is copied and their schema is otherwise the same.

## Consequences

An entity change without its migration, or a migration without its entity change, fails the integration tests.
