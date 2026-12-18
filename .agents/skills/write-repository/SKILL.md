---
name: write-repository
description: Implement or change a repository adapter, persistence mapper, read-port implementation or migration in a NestJS hexagonal API. Use when touching secondary-adapters persistence code, a repository port, a row or entity mapper, or a schema change.
---

# Repositories, mappers, migrations

The repo's `AGENTS.md` and its persistence docs name the database, driver, base helpers and concurrency rules. Read them and copy the nearest real repository before writing. This skill is the shape every repository there shares.

## The port

An abstract class: write-side ports with the domain, read ports with the application. Every method returns the repo's `Result` type with its repository error, never a driver value. The write port holds the writes and the lookups a command needs, nothing more.

## The adapter

1. Implements the port in the secondary adapters and returns domain objects, never ORM entities, rows, query builders or statements.
2. Catches driver errors at the boundary and turns them into the repo's typed repository error. Decide by error code or kind, never by message text.
3. A list or batch read takes the ids and runs one query. Never one query per id.
4. Concurrency follows the repo's rule (optimistic version check, transaction or single writer). A lost update or duplicate is a typed failure, and the stored state stays unchanged.

## The mapper

One mapper per aggregate in the persistence mappers folder: storage shape to aggregate (a failure when the stored data is invalid) and aggregate to storage shape. No field-by-field mapping inside the repository.

## Migrations

A new migration for every schema change, numbered or named the way the repo does. Never edit an applied migration. Follow the repo's rules for down migrations and protected tables.

## Specs

- Repository: the repo's real-database or adapter spec setup. Cover insert, find, not found, the conflict or lost update with state unchanged, and the batch read.
- Mapper: a round trip and an invalid stored value.
- Migration: whatever spec the repo keeps for migration files.

Then `npm run check:agent` once.
