# E-commerce Store API

<p align="center">
  <a href="https://github.com/raouf-b-dev/ecommerce-store-api/actions"><img src="https://github.com/raouf-b-dev/ecommerce-store-api/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://codecov.io/gh/raouf-b-dev/ecommerce-store-api"><img src="https://codecov.io/gh/raouf-b-dev/ecommerce-store-api/graph/badge.svg" alt="Coverage"></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-007ACC?style=flat&logo=typescript&logoColor=white" alt="TypeScript"></a>
  <a href="https://nestjs.com/"><img src="https://img.shields.io/badge/NestJS-E0234E?style=flat&logo=nestjs&logoColor=white" alt="NestJS"></a>
  <a href="https://www.postgresql.org/"><img src="https://img.shields.io/badge/PostgreSQL-316192?style=flat&logo=postgresql&logoColor=white" alt="PostgreSQL"></a>
  <a href="https://redis.io/"><img src="https://img.shields.io/badge/Redis-DC382D?style=flat&logo=redis&logoColor=white" alt="Redis"></a>
  <a href="https://bullmq.io/"><img src="https://img.shields.io/badge/BullMQ-FF4B4B?style=flat&logo=bull&logoColor=white" alt="BullMQ"></a>
  <a href="https://vitest.dev/"><img src="https://img.shields.io/badge/Vitest-FCC72B?style=flat&logo=vitest&logoColor=black" alt="Vitest"></a>
  <a href="https://www.docker.com/"><img src="https://img.shields.io/badge/Docker-2496ED?style=flat&logo=docker&logoColor=white" alt="Docker"></a>
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-24%2B-green?style=flat&logo=node.js" alt="Node.js 24+"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-green.svg" alt="License"></a>
</p>

> NestJS ecommerce API. Checkout, stock, and auth live here. Reference backend, not a hosted store.

## What this is

Eleven modules under `src/modules/` talk through ACL gateways and domain events, not by importing each other's internals. Checkout is a BullMQ SAGA with compensation. Inventory reservations take a row lock. Auth is RSA JWT plus RBAC. List/detail reads go through CQRS query adapters.

**Current limits**

| Topic    | Status                                                                                                                             |
| :------- | :--------------------------------------------------------------------------------------------------------------------------------- |
| Payments | Fake Stripe provider behind a swappable port. No live payment provider wired yet.                                                  |
| Deploy   | Single-instance ops (migrations, health probes, backup/smoke). Not multi-instance yet.                                             |
| Scope    | Reference backend, not a hosted storefront.                                                                                        |
| Demo     | Run locally with Docker / [ecommerce-platform](https://github.com/raouf-b-dev/ecommerce-platform). Hosted public demo in progress. |

Roadmap: [`docs/ROADMAP.md`](docs/ROADMAP.md).

## Why this engine?

| Compared to                | This API                                                                        |
| :------------------------- | :------------------------------------------------------------------------------ |
| Tutorial CRUD Nest apps    | DDD modules, ACL gateways, checkout SAGA with compensation                      |
| Medusa / SaaS monoliths    | You own domain rules; swap adapters (payments, mail) without vendor lock-in     |
| Microservices starter kits | Modular monolith with extraction-ready boundaries; one deploy, strict isolation |

Architecture assets: [`docs/assets/ARCHITECTURE-OVERVIEW.md`](docs/assets/ARCHITECTURE-OVERVIEW.md). Bruno collection: [`docs/data/collections/bruno/`](docs/data/collections/bruno/).

## Where to look

| Topic              | Code                                                                                                                                                                                                             | Tests                                                                                                                                                                                              |
| :----------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Checkout SAGA      | [`checkout.usecase.ts`](src/modules/orders/core/application/usecases/checkout/checkout.usecase.ts), [`checkout-failure.listener.ts`](src/modules/orders/primary-adapters/listeners/checkout-failure.listener.ts) | [`checkout-saga.e2e-spec.ts`](test/e2e/checkout/checkout-saga.e2e-spec.ts)                                                                                                                         |
| Inventory row lock | [`postgres.reservation-repository.ts`](src/modules/inventory/secondary-adapters/repositories/postgres-reservation-repository/postgres.reservation-repository.ts)                                                 | [`postgres.reservation-repository.integration.spec.ts`](src/modules/inventory/secondary-adapters/repositories/postgres-reservation-repository/postgres.reservation-repository.integration.spec.ts) |
| HTTP idempotency   | [`idempotency.interceptor.ts`](src/infrastructure/interceptors/idempotency.interceptor.ts)                                                                                                                       | [`checkout-idempotency.e2e-spec.ts`](test/e2e/checkout/checkout-idempotency.e2e-spec.ts)                                                                                                           |
| Module boundaries  | [`hexagonal-architecture.spec.ts`](test/architecture/hexagonal-architecture.spec.ts)                                                                                                                             | same file                                                                                                                                                                                          |

## Quick start

Needs Node.js ≥ 24 (floor; recommended major in `.nvmrc`, see [ADR-0010](docs/architecture/adr/ADR-0010-node-runtime-floor.md)), npm 12.2.1 (pinned in `package.json` `devEngines.packageManager`; install it with `npm install -g npm@12.2.1`), and Docker Desktop **running** (tested with Desktop 28). After installing Docker, wait until it is idle, then open a new terminal.

### Bootstrap

```bash
git clone https://github.com/raouf-b-dev/ecommerce-store-api.git
cd ecommerce-store-api
npm install
npm run setup
npm run start:dev
```

`npm run setup` writes `.env.development`, starts Postgres and Redis, runs migrations, and seeds fixtures.

Setup fails if existing env files are missing keys that were added to `.env.example`. Use `npm run env:init:merge` to append only the missing keys, or `npm run env:init:force` to regenerate every file (including JWT/metrics keys and `.secrets`).

### Local endpoints

| Service       | URL                                                          |
| :------------ | :----------------------------------------------------------- |
| API           | `http://localhost:3000`                                      |
| Swagger       | `http://localhost:3000/api/docs`                             |
| Redis Insight | `http://localhost:8001`                                      |
| Accounts      | [`docs/development/SEEDING.md`](docs/development/SEEDING.md) |

If you remapped `PORT` or `REDIS_INSIGHT_PORT`, use the values in `.env.development`.

`npm run setup:down` stops containers and keeps data. `npm run setup:reset` wipes volumes and re-seeds.

### Step-by-step instead of `npm run setup`

```bash
npm run env:init
npm run d:up:dev
npm run migration:run:dev
npm run db:seed
npm run start:dev
```

Detail: [`docs/development/LOCAL-SETUP.md`](docs/development/LOCAL-SETUP.md).

### Optional monitoring stack

```bash
npm run d:up:obs:dev
```

Grafana is `http://localhost:<GRAFANA_HOST_PORT>`. Ports: [`docs/observability/MONITORING-STACK-GUIDE.md`](docs/observability/MONITORING-STACK-GUIDE.md).

## Architecture

Orders orchestrate checkout through ACL gateways and BullMQ. Auth reaches Identity and Authorization through ACL gateways. Analytics is read-only (no write aggregates).

```mermaid
graph TD
    Client["Client"] -->|HTTP/REST| API["NestJS API"]
    Client -->|WebSocket| WS["WebSocket Gateway"]

    subgraph Monolith["Modular monolith"]
        API --> Auth["Authentication"]
        API --> Authz["Authorization"]
        API --> Identity["Identity"]
        API --> Orders["Orders"]
        API --> Products["Products"]
        API --> Carts["Carts"]
        API --> Payments["Payments"]
        API --> Inventory["Inventory"]
        API --> Analytics["Analytics"]
        API --> Health["Health"]
        WS --> Notifications["Notifications"]
        Auth -->|ACL| Identity
        Auth -->|ACL| Authz
        Orders -->|ACL| Identity
        Orders -->|ACL| Carts
        Orders -->|"ACL + SAGA jobs"| Inventory
        Orders -->|"ACL + SAGA jobs"| Payments
        Orders -->|Domain events| Notifications
    end
```

C4, ACL maps, and SAGA sequences: [`docs/architecture/ARCHITECTURE.md`](docs/architecture/ARCHITECTURE.md).

```
src/
├── shared/
│   ├── kernel/         # Result, errors, value objects (pure domain)
│   ├── application/    # UseCase base class, ports, caller identity
│   └── helpers/        # framework-free helpers
├── infrastructure/     # DB, Redis, BullMQ, JWT, logging, WebSocket
├── modules/            # bounded contexts
│   └── [module]/
│       ├── core/domain/
│       ├── core/application/
│       ├── primary-adapters/
│       ├── secondary-adapters/
│       └── testing/
└── main.ts
```

## Verify

Pre-PR gate (typecheck, lint, format, architecture tests, unit tests):

```bash
npm run verify
```

Deeper suites (CI / on demand):

```bash
npm test                      # unit (app + setup scripts)
npm run test:integration      # Postgres / Redis (Testcontainers)
npm run test:e2e              # HTTP: auth, checkout, IDOR, idempotency
npm run test:arch             # module boundary rules
npm run audit:openapi         # Swagger matches handlers
npm run test:redis:chaos      # Redis reconnect / degradation
npm run smoke-test            # live process: health, auth
npm run audit:check           # production dependency audit (omit=dev)
```

| Layer        | What it proves                                                     |
| :----------- | :----------------------------------------------------------------- |
| Unit         | Domain rules, use cases, and local setup preflight                 |
| Integration  | Repositories and query adapters against real databases             |
| E2E          | Auth, checkout SAGA, HTTP contracts, idempotency replay            |
| Architecture | No illegal imports across modules                                  |
| OpenAPI      | Published spec matches handler DTOs                                |
| Smoke        | Liveness, readiness, and authenticated routes on a running process |

CI: [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

## Docs

[`CHANGELOG.md`](CHANGELOG.md) · [`docs/README.md`](docs/README.md) · [`FEATURES.md`](docs/FEATURES.md) · [`ARCHITECTURE.md`](docs/architecture/ARCHITECTURE.md) · [`DDD-HEXAGONAL.md`](docs/architecture/DDD-HEXAGONAL.md) · [ADRs](docs/architecture/adr/README.md)

## Contributing and security

[`CONTRIBUTING.md`](CONTRIBUTING.md) · [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) · [`SECURITY.md`](SECURITY.md)

## Related repositories

| Repository                                                                              | Role                |
| :-------------------------------------------------------------------------------------- | :------------------ |
| [`ecommerce-admin-dashboard`](https://github.com/raouf-b-dev/ecommerce-admin-dashboard) | Operator SPA        |
| [`ecommerce-store-web`](https://github.com/raouf-b-dev/ecommerce-store-web)             | Customer storefront |

Each repository runs independently. To run all three together (clone order, env, CORS, ports), follow [`docs/development/FULL-STACK.md`](docs/development/FULL-STACK.md). A hybrid hosted demo (Pages or Vercel calling a public API) is [`docs/infrastructure/HOSTED-DEMO.md`](docs/infrastructure/HOSTED-DEMO.md).

## License

[MIT](LICENSE)

Built by [Abderaouf Bouzerara](https://github.com/raouf-b-dev) · [Issues](https://github.com/raouf-b-dev/ecommerce-store-api/issues)
