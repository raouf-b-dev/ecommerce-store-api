---
name: add-module
description: Add code to a NestJS bounded context in a hexagonal layout. Use when adding a module, aggregate, use case or handler, query, endpoint, port, adapter or cross-context gateway, or when deciding which layer new code belongs in.
---

# Add code to a bounded context

Read the repo first: the hard rules in `AGENTS.md`, then the layout and conventions docs it links. They name the real folders, base classes and tokens. This skill is the order of work, not the paths.

## Before writing

1. Find the nearest real example: the smallest complete context for a new module, the closest sibling for a new use case or endpoint. Copy its shape instead of inventing structure.
2. Decide the layer for each piece:
   - Rules and state: an aggregate, value object or domain service in `core/domain`. No framework, ORM or environment imports.
   - Orchestration: a use case or handler in `core/application`. It talks to the outside only through ports.
   - Ports: abstract classes owned by the layer that calls them (repository interfaces with the domain, read and gateway ports with the application).
   - Delivery: controllers, DTOs, jobs and listeners in the primary adapters. No business decisions there.
   - Infrastructure: repositories, mappers, gateways and SDK clients in the secondary adapters, implementing the ports.

## Use case or handler

1. Input type, then the class, extending the repo's base use case or handler class.
2. Return the repo's `Result` type. Wrap a lower failure with the repo's error factory; never decide by error message text.
3. Authorization, ownership and time follow the repo's rules (caller context, policies, clock port). Look them up; do not reinvent them.
4. Provide it in the module. Export only what another context needs.

## Wiring

Provide the adapter class and alias the abstract port to it (`useExisting`), the way the nearest example does. Non-class tokens live in the module's token file.

## Endpoint

A thin controller method: guard or permission decorators, map the request to the input, call the use case, map the `Result` to the response. Add the OpenAPI decorators the repo requires for each status, then run the repo's OpenAPI check or generator.

## Cross-context call

A port in the caller's application layer, a gateway in the caller's secondary adapters that calls only what the other context exports or publishes. Never import another context's repository, entity or internals.

## Finish

Specs with the `write-tests` skill (persistence with `write-repository`). Update the docs the repo's `AGENTS.md` asks for when a module or rule is added. Run `npm run check:agent` once before you stop.
