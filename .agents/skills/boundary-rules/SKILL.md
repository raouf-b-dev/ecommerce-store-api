---
name: boundary-rules
description: This repo's layer, ACL and authorization rules for a review. Use together with the architecture-boundary-guard skill when reviewing a PR, or after a change that touches ports, adapters, controllers, gateways, caller context, or resource access policies.
---

# Boundary and authorization rules in this repo

The method is the `architecture-boundary-guard` skill (from the shared agent kit). This skill is the rules a review checks here.

Rules: [ARCHITECTURE-INVARIANTS.md](../../../docs/ai/ARCHITECTURE-INVARIANTS.md), [ANTI-PATTERNS.md](../../../docs/ai/ANTI-PATTERNS.md), [CONVENTIONS.md](../../../docs/ai/CONVENTIONS.md) sections 1 to 4 and 8.

## Check

1. **Direction**: `core/domain` imports no NestJS, TypeORM, or infrastructure. `core/application` imports no adapter. Adapters depend on ports.
2. **Cross-context**: no other module's repository or entity imported. Gateways pass `SYSTEM_CALLER_CONTEXT` for internal calls. Analytics reads through SQL projections only.
3. **Primary adapters**: no business logic, no inline authorization, no `DomainEventPublisher`. Caller identity comes from `@CallerCtx()`, never from hand-parsed headers or tokens.
4. **Authorization**: use cases on owned resources take `CallerContext` and call `OwnedResourceAccessPolicy` (or `CartOwnershipValidator`). Flag forged `CallerContext` values and hardcoded user ids in production code.
5. **Persistence**: repositories return domain entities; mapper, OCC, and Redis rules from the conventions hold; `version` is absent from the domain.
6. **Types and tests**: AGENTS.md rule 1 holds; tests include the authorization denial.

## Run

`npm run test:arch -- --silent` when the diff touches layers, ports, or adapters, then `npm run check:agent` once. The user runs `npm run verify` in a terminal before the PR.

## Report

Findings as `path:line - problem - fix`, ordered by severity. Escalate when business intent conflicts with an invariant or when an authorization path is unverified.
