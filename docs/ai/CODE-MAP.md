# Code Map

Where things live. Load it when you need to locate code; verify with `rg` because layout drifts. Update it when a module, gateway, or infrastructure component is added or removed.

## Modules (`src/modules/`)

Write-side contexts talk through ACL gateways and domain events. Analytics is query-only (SQL projections).

- `identity`: users, addresses, customer profile.
- `authentication`: RS256 JWT, refresh rotation with reuse detection, sessions.
- `authorization`: roles, permissions, assignments (RBAC). Permission codes: `core/domain/reference-data/permission-definitions.ts`; system roles: `system-roles.ts`.
- `carts`: carts in RedisJSON, `CartOwnershipValidator`.
- `products`: catalog, categories, RedisSearch queries.
- `inventory`: stock levels, reservations, pessimistic row locks, reconciliation job.
- `orders`: core domain. Checkout saga with `CheckoutFailureListener` compensation (stock release, refund, cancel).
- `payments`: payment intents, transactions, direct `PaymentProvider` port binding with `FakeStripePaymentProvider` adapter.
- `notifications`: email and SMS orchestration through BullMQ flows.
- `analytics`: `/v1/admin/analytics/*` reports. Query-only composition (ADR-0007). See [ANALYTICS.md](../architecture/domains/ANALYTICS.md).

Domain modules follow `core/{domain,application}`, `primary-adapters`, `secondary-adapters`, `testing`, plus `<m>.module.ts`, `<m>.controller.ts`, `<m>.token.ts`.

## Access control and shared code

- `src/shared/application/caller/caller-context.ts`: `CallerContext` (`userId`, `role`, `permissions`, `kind: 'user' | 'system'`), `SYSTEM_CALLER_CONTEXT` (jobs, gateways, internal calls), `createUserCallerContext`.
- `src/shared/application/caller/owned-resource-access.policy.ts`: `OwnedResourceAccessPolicy` (`canViewResource`, `canMutateResource`, `resolveListScope`, `resolveResourceScope`). Carts use `CartOwnershipValidator` (`modules/carts/core/application/services`).
- Controllers: `@CallerCtx()` supplies the context; `@RequirePermissions()` plus `PermissionsGuard` enforce RBAC.
- `src/shared/kernel/`: pure domain kernel. `result.ts` (`Result`, `isFailure`), `exceptions/` (error classes, `ErrorFactory`, `toOptionalError`), `value-objects/`, `constants/`, `policies/`. No framework, persistence, env or application imports.
- `src/shared/application/`: cross-context application contracts. `usecases/base.usecase.ts` (`UseCase`), `ports/` (cache, JWT verifier, password hasher, event publisher, idempotency store, lifecycle), `caller/` (caller context, current user, role permissions, owned-resource policy), `results/` (paginated query result).
- `src/shared/helpers/`: framework-free helpers (`lang/error.utils`, `lang/duration`). HTTP request helpers live in `src/infrastructure/http/`.
- `src/infrastructure/`: `database`, `redis`, `queue`, `jobs` (`job-names.ts`, `job-retry-policies.ts`, `BaseJobHandler`), `idempotency` and `decorators/idempotent.decorator.ts` (`@Idempotent()`), `throttler`, `events` (`DomainEventPublisher` over EventEmitter2), `logging` (Winston, `X-Request-Id`), `metrics` (`/metrics`), `health` (`/health`, `/health/liveness`, `/health/readiness`), `platform` (`/v1/platform/config`), `demo` (`POST /v1/admin/demo/reset` ops seed reconcile; ADR-0009), `tracing` (OpenTelemetry), `shutdown`, `websocket` (Socket.io gateway, Redis adapter), `mappers/utils`, `jwt`, `swagger`. See [HOSTED-DEMO.md](../infrastructure/HOSTED-DEMO.md).
- `src/config/`: env schema and validation. `src/guards`, `src/filters`, `src/interceptors` (`ResultInterceptor` maps `Result` to HTTP).
- `data-source.ts`: TypeORM CLI. `src/migrations/`: migrations.

## Cross-context gateways

ACL gateways are `modules/<m>/secondary-adapters/adapters/module-<x>.gateway.ts` (orders: user, cart, payment, inventory-reservation; carts: product, inventory; authentication: identity, authorization; identity: authorization). `secondary-adapters/gateways/` holds external SDK and provider adapters: `notifications` websocket and `payments` `FakeStripePaymentProvider` (`stripe-provider-id.ts`). Ports are in `core/application/ports` (including `PaymentProvider`; notifications keeps a port in `core/domain/gateways`).

## Tests

- Unit specs are co-located. Per-module factories and mocks: `src/modules/<m>/testing`. Shared helpers and mocks: `src/testing` (`helpers`, `mocks`, `factories`, `fixtures`).
- `test/architecture` (boundary rules), `test/integration` (real services), `test/e2e` (full HTTP app).

## Project state

Feature list: `docs/FEATURES.md`. Plan and history: `docs/ROADMAP.md`, `docs/ROADMAP-CHANGELOG.md`. Search them with `rg`; do not load them whole.
