# Architecture Decision Records (ADRs)

---

Document Type: Reference & Index
Audience: Software Engineers & System Architects
Status: Active
Owner: Core Architecture Team

---

This directory records all historical Architecture Decision Records for `ecommerce-store-api`.

---

## 1. What is an ADR?

An Architecture Decision Record (ADR) captures a single significant architectural decision, including its context, rationale, alternatives considered, and consequences.

ADRs are **immutable historical documents**. They record _why_ a decision was made at a specific point in time. If a decision is changed later, a new ADR is written superseding the previous one.

---

## 2. ADR Naming Standard

All ADR filenames MUST follow 4-digit zero-padded numbering:
`ADR-XXXX-[short-title].md`

---

## 3. ADR Index Table

| ADR                                                             | Status   | Title / Summary                                                                                                                                                               | Date       | Supersedes | Superseded By | Target Scope                                                                     |
| :-------------------------------------------------------------- | :------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------- | :--------- | :------------ | :------------------------------------------------------------------------------- |
| **[ADR-0004](ADR-0004-inventory-integrity-and-concurrency.md)** | Accepted | Inventory Data Integrity, Concurrency & Schema Refactoring (Removal of `totalQuantity` persistence, CQRS read ports, atomic OCC update predicates, read-only reconciliation). | 2026-08-07 | :          | :             | `src/modules/inventory/`                                                         |
| **[ADR-0005](ADR-0005-typed-atomic-occ-update-contract.md)**    | Accepted | Typed atomic OCC update contract for versioned aggregates (`UpdateFromEntity` / `toUpdatePayload()`, ownership exclusions, QueryBuilder stamps `version` and `updatedAt`).    | 2026-08-14 | :          | :             | `src/modules/{products,orders,identity,carts}/`, `src/infrastructure/mappers/`   |
| **[ADR-0006](ADR-0006-redis-fail-open-cache-aside.md)**         | Accepted | Redis fail-open cache-aside (no health Proxy), fail-closed idempotency, generation invalidation + index drop, shared connection options + metrics.                            | 2026-08-21 | :          | :             | `src/infrastructure/redis/`, idempotency, cached repository DI, readiness/health |
| **[ADR-0007](ADR-0007-admin-analytics-query-composition.md)**   | Accepted | Admin analytics as query-only composition module (`/v1/admin/analytics/*`); SQL projections not ACL/Prometheus; UTC + range safeguards.                                       | 2026-08-30 | -          | -             | `src/modules/analytics/`                                                         |
| **[ADR-0008](ADR-0008-money-snapshot-and-store-currency.md)**   | Accepted | Money Snapshot, Cart Domain Currency Boundaries, and CQRS Separation (line Money snapshotting, mono-currency invariant, CreateCart returns `ICart` primitives).               | 2026-09-12 | -          | -             | `src/modules/carts/`                                                             |
| **[ADR-0009](ADR-0009-demo-reset-ops-infrastructure.md)**       | Accepted | Hosted demo reset as ops infrastructure (`src/infrastructure/demo/`), not a domain BC; seed use cases stay in real BCs. Analytics stays under modules (ADR-0007).             | 2026-10-19 | -          | -             | `src/infrastructure/demo/`                                                       |
| **[ADR-0010](ADR-0010-node-runtime-floor.md)**                  | Accepted | Node.js **floor** (`engines` / `devEngines.runtime` ≥24) vs **recommended** LTS (`.nvmrc` / Dockerfile may be 26). Raising the floor needs a superseding ADR.                 | 2026-11-30 | -          | -             | `package.json`, `.nvmrc`, `Dockerfile`, CONTRIBUTING                             |
