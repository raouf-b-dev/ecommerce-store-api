---
name: architecture-boundary-guard
description: Review a diff or plan for layer, context and boundary drift in a NestJS hexagonal API. Use when reviewing a PR, adding imports across layers or contexts, or wiring ports, adapters, gateways or controllers, before reporting the change done.
---

# Architecture boundary review

The rules are the repo's: the hard rules in `AGENTS.md` and the architecture, invariants and checks docs it links, including which rules a tool enforces and which are review only. Read them first. This skill is the order of the review.

## Check

1. **Direction.** `core/domain` imports no framework, ORM, driver, HTTP or environment. `core/application` imports no adapter or infrastructure. Adapters depend on ports, not the reverse.
2. **Contexts.** A context reaches another only through what that context exports or publishes, and only from the places the repo allows (gateways, their mappers, listeners). No other context's repository, entity or internals.
3. **Primary adapters.** Controllers, jobs and listeners map, delegate and return. No business branching, no inline authorization, no domain events raised there.
4. **Use cases.** Commands and queries keep the repo's split. Time, identity and authorization come from the ports and policies the repo names.
5. **Persistence.** Repositories return domain objects in a `Result`; mapping lives in mappers; concurrency follows the repo's rule.
6. **Types and tests.** No casts or `any` where the repo forbids them. Test doubles live where the repo keeps them, and production code never imports them. New behavior has specs, including the failure and authorization branches.

## Run

The repo's architecture check (`lint:arch`, `test:arch` or similar) when the diff touches layers, ports or adapters, then `npm run check:agent` once.

## Report

Findings as `path:line - problem - fix`, most severe first. A violation is fixed in the code, never by widening a scan or its allow-list. Escalate when the business intent conflicts with a rule.
