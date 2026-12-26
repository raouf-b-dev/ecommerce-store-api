# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- CodeQL code scanning for the TypeScript sources and the workflows, on pushes and PRs into `master` and `develop` and weekly. Findings show under Security > Code scanning; no required check depends on it.
- Error tracking with Sentry for requests that end in a 5xx status and for uncaught errors, off unless `SENTRY_DSN` is set. Events carry the stack, method, path and status only; headers, cookies, bodies, query strings and user data stay out. See [Error Tracking](docs/observability/errors/ERRORS.md).

### Changed

- npm 11 works for local development. `devEngines.packageManager` still names the npm that CI and the images install (12.2.1), but it no longer rejects another npm, and `engines.npm` is `>=11.0.0`. Node.js 24 stays the floor.
- Node.js **supported floor** is `>=24.0.0` again (`engines` / `devEngines.runtime`). Recommended CI/image major may stay on `.nvmrc` (26). Raising the floor needs a superseding ADR ([ADR-0010](docs/architecture/adr/ADR-0010-node-runtime-floor.md)).

## [0.14.0] - 2026-11-03

### Added

- Shoppers can cancel their own orders with `PATCH /v1/orders/:id/cancel` through the new `cancel_own_orders` permission, which the boot-time role sync grants to the `CUSTOMER` system role. A shopper can cancel while the order is `PENDING_PAYMENT`, `PAYMENT_FAILED` or `CONFIRMED`. Only `manage_orders` callers can also cancel a `PROCESSING` order. A payment that completes after an order was cancelled is recorded on it and refunded ([#408](https://github.com/raouf-b-dev/ecommerce-store-api/pull/408)).

### Changed

- Order responses expose only `totalAmount` for the order total. `totalPrice` is removed from those HTTP bodies ([#422](https://github.com/raouf-b-dev/ecommerce-store-api/pull/422)).
- Boot now refreshes system permission descriptions from the catalog, and `manage_orders` describes status transitions and cancel rather than create/update/delete ([#421](https://github.com/raouf-b-dev/ecommerce-store-api/pull/421)).
- Cancelling a paid order with a zero total now returns code `REFUND_AMOUNT_INVALID` (still HTTP 422) instead of `USECASE_ERROR` ([#420](https://github.com/raouf-b-dev/ecommerce-store-api/pull/420)).
- OpenAPI shared error body documents common `code` values (including `"ORDER_NOT_FOUND"`, `"PAYMENT_NOT_FOUND"`, `"UNAUTHORIZED"`, `"FORBIDDEN"`) as a non-exhaustive string, not a closed enum ([#417](https://github.com/raouf-b-dev/ecommerce-store-api/pull/417)).
- Refund jobs carry the amount as Money (minor units and currency) instead of a major-unit number ([#415](https://github.com/raouf-b-dev/ecommerce-store-api/pull/415), [#423](https://github.com/raouf-b-dev/ecommerce-store-api/pull/423)).
- `PATCH /v1/orders/:id/cancel` accepts `manage_orders` or `cancel_own_orders` (it required `manage_orders`). A missing order, or one the caller may not cancel, returns the same 404 body as `GET /v1/orders/:id`, and a caller with neither permission gets 403 ([#408](https://github.com/raouf-b-dev/ecommerce-store-api/pull/408), [#414](https://github.com/raouf-b-dev/ecommerce-store-api/pull/414)).
- Missing resources now return 404 with ORDER_NOT_FOUND, PAYMENT_NOT_FOUND, ROLE_NOT_FOUND, USER_ROLE_ASSIGNMENT_NOT_FOUND, CART_NOT_FOUND, PRODUCT_NOT_FOUND, USER_NOT_FOUND, CATEGORY_NOT_FOUND, ADDRESS_NOT_FOUND, CART_ITEM_NOT_FOUND or NOTIFICATION_NOT_FOUND (many returned 422, admin order transitions returned REPOSITORY_ERROR) ([#414](https://github.com/raouf-b-dev/ecommerce-store-api/pull/414)).
- Production dependencies: OpenTelemetry API 1.9.1 -> 1.10.0, SDK and OTLP gRPC exporter 0.223.0 -> 0.300.0, resources 2.12.0 -> 3.0.0, auto-instrumentations 0.81.2 -> 0.82.0, envalid 8.2.0 -> 9.0.0, `@nestjs/swagger` 12.0.2 -> 12.0.5, stripe 23.0.0 -> 23.0.1 ([#394](https://github.com/raouf-b-dev/ecommerce-store-api/pull/394), [#401](https://github.com/raouf-b-dev/ecommerce-store-api/pull/401), [#402](https://github.com/raouf-b-dev/ecommerce-store-api/pull/402), [#406](https://github.com/raouf-b-dev/ecommerce-store-api/pull/406)).

### Fixed

- Login matches the email case-insensitively, so users registered with uppercase letters can sign in ([#416](https://github.com/raouf-b-dev/ecommerce-store-api/pull/416)).
- 401, 403 and 429 responses return the codes UNAUTHORIZED, FORBIDDEN and TOO_MANY_REQUESTS instead of Unauthorized, Forbidden and INTERNAL_ERROR ([#413](https://github.com/raouf-b-dev/ecommerce-store-api/pull/413)).
- A payment that is not the one an order accepted (a second payment on a settled order, a different payment on a cancelled order, or a late payment on a payment-failed order) is now refunded in full instead of being dropped, and refund jobs are keyed per payment ([#409](https://github.com/raouf-b-dev/ecommerce-store-api/pull/409)).

### Upgrade notes

- **Breaking:** API clients must read order totals from `totalAmount`. The `totalPrice` property is no longer present on order responses ([#422](https://github.com/raouf-b-dev/ecommerce-store-api/pull/422)).
- Before deploying, let the refund-payment queue finish (no waiting, active or delayed refund jobs), because queued refund jobs use the old payload and old order-<id> job ids. Do not delete queued jobs ([#415](https://github.com/raouf-b-dev/ecommerce-store-api/pull/415), [#423](https://github.com/raouf-b-dev/ecommerce-store-api/pull/423)).
- API clients that handle cancelling a paid order with a zero total must check for code `REFUND_AMOUNT_INVALID` instead of `USECASE_ERROR` (HTTP 422 remains unchanged) ([#420](https://github.com/raouf-b-dev/ecommerce-store-api/pull/420)).
- API clients must branch on HTTP 404 and the new `*_NOT_FOUND` codes for missing path-addressed resources instead of 422, `USECASE_ERROR` or `QUERY_ERROR` ([#414](https://github.com/raouf-b-dev/ecommerce-store-api/pull/414)).
- Clients that compare `code` to `Unauthorized` or `Forbidden`, or treat 429 as `INTERNAL_ERROR`, must use `UNAUTHORIZED`, `FORBIDDEN` and `TOO_MANY_REQUESTS`. Other framework statuses without an explicit code now use their HTTP status names (for example `METHOD_NOT_ALLOWED`, `PAYLOAD_TOO_LARGE`) ([#412](https://github.com/raouf-b-dev/ecommerce-store-api/pull/412), [#413](https://github.com/raouf-b-dev/ecommerce-store-api/pull/413)).
- **Custom roles:** no migration grants `cancel_own_orders`. Every custom shopper role, existing or new, must be granted `cancel_own_orders` to let its users cancel their own orders. The `CUSTOMER` system role gets it on boot ([#408](https://github.com/raouf-b-dev/ecommerce-store-api/pull/408)).

[Compare v0.13.0...v0.14.0](https://github.com/raouf-b-dev/ecommerce-store-api/compare/v0.13.0...v0.14.0)

## [0.13.0] - 2026-10-28

### Added

- `ADMIN_READONLY` system role (`access_admin`, `view_all_products`, `view_all_orders`, `view_all_inventory`) and hosted viewer seed when `DEMO_READ_ONLY=true` ([#360](https://github.com/raouf-b-dev/ecommerce-store-api/pull/360)).
- `DEMO_READ_ONLY` (default `false`): seeds the read-only viewer as the only account (no writable local operators and, since [#387](https://github.com/raouf-b-dev/ecommerce-store-api/pull/387), no demo customer) and skips forced password change on it. Mutations stay on RBAC; private writable owner uses `ADMIN_EMAIL` / `ADMIN_PASSWORD` ([#360](https://github.com/raouf-b-dev/ecommerce-store-api/pull/360)).
- Demo seed emails/passwords via `DEMO_SUPERADMIN_*`, `DEMO_ADMIN_*`, `DEMO_VIEWER_*`, and `DEMO_CUSTOMER_*` (only `DEMO_VIEWER_*` is the public hosted-demo login; `DEMO_SUPERADMIN_*`, `DEMO_ADMIN_*`, and `DEMO_CUSTOMER_*` are for local seeding only) ([#360](https://github.com/raouf-b-dev/ecommerce-store-api/pull/360)).

### Changed

- bullmq 5.65.1 -> 6.3.14 ([#380](https://github.com/raouf-b-dev/ecommerce-store-api/pull/380)), then 6.5.0 ([#381](https://github.com/raouf-b-dev/ecommerce-store-api/pull/381), includes the 6.4.1 msgpackr security bump; the app only uses `upsertJobScheduler`, so no API changes). See Upgrade notes for the legacy-repeatables cleanup order on existing Redis volumes.
- Cron jobs (inventory reconciliation, reservation sweeper, notifications cleanup, expire pending orders) are BullMQ Job Schedulers (`upsertJobScheduler`) instead of v5 repeatable jobs, to prepare the bullmq 6 upgrade ([#373](https://github.com/raouf-b-dev/ecommerce-store-api/pull/373)).
- Job ids and fake payment references use Node `crypto.randomUUID` instead of the undeclared transitive `uuid` package (bullmq 6 no longer ships it) ([#373](https://github.com/raouf-b-dev/ecommerce-store-api/pull/373)).
- **Breaking (contributors):** Node.js 26 LTS is the supported runtime: `engines` is `node >=26.0.0`, `npm >=11.6.0` (a lower bound; the npm pin is `devEngines.packageManager`), and `devEngines.runtime` enforces the Node range ([#378](https://github.com/raouf-b-dev/ecommerce-store-api/pull/378), [#379](https://github.com/raouf-b-dev/ecommerce-store-api/pull/379)).
- CI reads the Node version from `.nvmrc` (`node-version-file`). The `Dockerfile` base image is pinned to `node:26.12.1-alpine3.24` by digest ([#378](https://github.com/raouf-b-dev/ecommerce-store-api/pull/378)).
- Dependabot tracks the `Dockerfile` base image and ignores Node major updates. Node majors change in `.nvmrc`, the `Dockerfile` pin, `engines.node`, and `devEngines.runtime` together (see CONTRIBUTING, "Node version policy") ([#378](https://github.com/raouf-b-dev/ecommerce-store-api/pull/378), [#381](https://github.com/raouf-b-dev/ecommerce-store-api/pull/381)).
- **Breaking (contributors):** npm 12.2.1 is pinned through `package.json` `devEngines.packageManager` (`onFail: error`); CI (new `.github/actions/setup-node-ci` composite action replacing 16 setup-node copies) and the `Dockerfile` install it explicitly because no Node release bundles npm 12 yet. `devEngines.runtime` (`node >=26.0.0`, `onFail: error`) keeps the Node guardrail, since npm 12 no longer enforces root `engines.node` ([#379](https://github.com/raouf-b-dev/ecommerce-store-api/pull/379)).
- typeorm 0.3.31 -> 1.1.2: repositories use the object syntax for `relations` / `select` (string arrays were removed in 1.0); the `overrides.typeorm.redis` block is dropped ([#371](https://github.com/raouf-b-dev/ecommerce-store-api/pull/371)).
- NestJS 12.3.2 and body-parser 2.4.0 (security audit) ([#370](https://github.com/raouf-b-dev/ecommerce-store-api/pull/370)); production-deps group: NestJS 12.2.0, `@opentelemetry/auto-instrumentations-node` 0.81.2, jose 6.2.13, sanitize-html 2.18.1 ([#361](https://github.com/raouf-b-dev/ecommerce-store-api/pull/361)).
- Dev dependencies: undici 8.12.3 ([#368](https://github.com/raouf-b-dev/ecommerce-store-api/pull/368)), fast-uri 3.1.9 ([#366](https://github.com/raouf-b-dev/ecommerce-store-api/pull/366)), dotenv 18.0.9 ([#364](https://github.com/raouf-b-dev/ecommerce-store-api/pull/364)), and the dev-deps group refresh ([#376](https://github.com/raouf-b-dev/ecommerce-store-api/pull/376): `@nestjs/cli` 12.0.9, `@nestjs/schematics` 12.0.9, vitest 5.0.5, eslint 10.13.0, typescript-eslint 8.72.0 and others). chokidar was bumped to 6.0.0 ([#363](https://github.com/raouf-b-dev/ecommerce-store-api/pull/363)) and set back to `^5.0.0` in [#376](https://github.com/raouf-b-dev/ecommerce-store-api/pull/376) to match `@nestjs/cli` and its peers.
- Migration `RenameProductsCategoryForeignKey1787400000011` renames the products -> categories foreign key from `FK_products_category` to the TypeORM generated name, so `migration:generate` no longer proposes dropping and re-adding it ([#381](https://github.com/raouf-b-dev/ecommerce-store-api/pull/381)).
- Replaced dead third-party reference links in `docs/` (Redis distributed locks, Adobe Commerce EAV, PostgreSQL B-Tree, CNCF supply chain paper, OpenGitOps principles) and removed two references with no live equivalent (Martin Fowler EAV bliki, Figma custom properties blog) ([#383](https://github.com/raouf-b-dev/ecommerce-store-api/pull/383)).

### Fixed

- The 404 log line no longer carries the request query string (customer contact filters such as `userEmail`); the `view_customer_pii` description now covers payments; payment detail specs cover masked and unmasked results; the IDOR e2e can no longer pass on an empty list ([#388](https://github.com/raouf-b-dev/ecommerce-store-api/pull/388)).
- Demo seed refuses to reseed an existing viewer account whose role is not `ADMIN_READONLY` in read-only mode, fails on a missing or unreadable credential instead of skipping, and reports rollback failures ([#386](https://github.com/raouf-b-dev/ecommerce-store-api/pull/386)).
- Docs: BullMQ cleanup order and environment selection (`REDIS.md`), pinned npm install in the `SECRETS-MANAGEMENT.md` Dockerfile example ([#386](https://github.com/raouf-b-dev/ecommerce-store-api/pull/386)).
- `DEMO_READ_ONLY=true` no longer seeds a demo customer or the demo cart, orders, and payments owned by it; the viewer is the only seeded account, and visitors register on the storefront. The `DEMO_CUSTOMER_PASSWORD` boot check from [#386](https://github.com/raouf-b-dev/ecommerce-store-api/pull/386) is removed with it ([#387](https://github.com/raouf-b-dev/ecommerce-store-api/pull/387)).
- `POST /v1/authentication/change-password` and `POST /v1/authentication/logout-all` require the new `change_own_credentials` permission (granted by the boot-time role sync to every system role except `ADMIN_READONLY`, and to existing custom roles by migration `1787400000012`), so the shared viewer cannot change the published password or revoke every visitor's session; plain logout is unchanged ([#387](https://github.com/raouf-b-dev/ecommerce-store-api/pull/387)). Custom roles created later must be granted `change_own_credentials` to keep these endpoints.
- OpenAPI: order and payment response DTOs document the masked `userName`/`userEmail` and null `shippingAddress` without `view_customer_pii`, and the order and payment list endpoints document the 403 for contact filters ([#387](https://github.com/raouf-b-dev/ecommerce-store-api/pull/387)).
- `POST /v1/orders/:id/payments` requires `manage_payments` or `view_own_orders`; `view_all_orders` alone (the read-only viewer) no longer lets a caller create a payment for someone else's order ([#387](https://github.com/raouf-b-dev/ecommerce-store-api/pull/387)).
- Docs: the hosted demo is described as a click-through test environment (no real data; run locally for the full experience) whose viewer sees no customer personal data (`SEEDING.md`, `HOSTED-DEMO.md`); `REDIS.md` warns that a missing `.env.<NODE_ENV>` falls back to `.env.production` and describes the dry-run output as counts plus legacy keys ([#387](https://github.com/raouf-b-dev/ecommerce-store-api/pull/387)).
- Order and payment responses mask customer contact data unless the caller owns the record or holds the new `view_customer_pii` permission (granted to `ADMIN` and `SUPER_ADMIN` by the boot-time role sync, not to `ADMIN_READONLY`): the name shows as `Customer #<user id>`, the email as a placeholder such as `j***@***.com`, and the shipping address as `null`, all through one presenter (`CustomerPiiPolicy.present`); order and payment list filters on customer data return 403 without it ([#387](https://github.com/raouf-b-dev/ecommerce-store-api/pull/387)). Custom roles that need customer data must be granted `view_customer_pii`.
- Logs no longer carry customer personal data: the login log line records the user id instead of the email, the cached-user lookup warning and the get-user-by-email error no longer echo the email, HTTP and exception-filter log lines drop the query string, and the log redaction keys now cover name, email, phone, and address fields ([#387](https://github.com/raouf-b-dev/ecommerce-store-api/pull/387)).
- `PostgresUserRepository.save` with an `expectedVersion` returns a `RepositoryError` for a user without an id instead of passing a null id into TypeORM `where` (which throws) ([#381](https://github.com/raouf-b-dev/ecommerce-store-api/pull/381)).

### Removed

- `npm run queue:clean-legacy-repeatables` and `scripts/bullmq-clean-legacy-repeatables.js` (with `scripts/lib/bullmq-legacy-repeatables.js`): they rely on `Queue.getRepeatableJobs` / `removeRepeatableByKey`, which bullmq 6 removed. Run them from the bullmq 5 release instead ([#380](https://github.com/raouf-b-dev/ecommerce-store-api/pull/380)).

### Upgrade notes

- **Node / npm:** contributors and CI need Node 26 LTS and npm 12.2.1 (`devEngines.packageManager`). Run `npm install -g npm@12.2.1` before `npm ci`.
- **BullMQ 6 / Redis:** a fresh install, or any reset that clears Redis, can skip this. An existing deployment whose persistent Redis still holds bullmq 5 repeatable jobs must stop every old API instance, run the cleanup from the bullmq 5 release (develop at `22a31bf`, [#373](https://github.com/raouf-b-dev/ecommerce-store-api/pull/373)): `NODE_ENV=<environment> npm run queue:clean-legacy-repeatables` (dry run), then `NODE_ENV=<environment> node scripts/bullmq-clean-legacy-repeatables.js --yes`, and only then start 0.13.0 (`docs/infrastructure/REDIS.md`, "BullMQ v6 migration").
- **Custom roles:** migration `1787400000012` grants `change_own_credentials` to existing custom roles; custom roles created after the upgrade must be granted `change_own_credentials` to keep change-password and logout-all. No migration grants `view_customer_pii`: every custom role, existing or new, must be granted `view_customer_pii` to see customer name, email and shipping address and to filter by them.

[Compare v0.12.0...v0.13.0](https://github.com/raouf-b-dev/ecommerce-store-api/compare/v0.12.0...v0.13.0)

## [0.12.0] - 2026-10-19

### Added

- Demo catalog is 29 products across 7 categories, with stock headroom for public click-through checkout (`ELEC-EWM-005` stays out of stock; `ELEC-PRJ-003` stays at its low-stock threshold).
- `POST /v1/admin/demo/reset` reconciles the demo seed for a scheduled job (`src/infrastructure/demo/`, ADR-0009). Off unless `DEMO_RESET_ENABLED=true` and `DEMO_RESET_TOKEN` is at least 32 characters. Header `X-Demo-Reset-Token`. Rate-limited, single-flight, constant-time token compare. Returns 404 when disabled.
- `AUTH_COOKIE_SAMESITE=strict|lax|none` (default `strict`). `none` requires an https `PUBLIC_BASE_URL` and the refresh cookie stays `Secure`.

### Changed

- `db:seed` and the demo reset rebuild inventory from the four fixture orders, so shopper checkouts do not permanently drain demo stock. Shopper accounts and orders are not deleted. `db:seed` still refuses `NODE_ENV=production`.
- Demo product photos: one unique WebP per SKU under `assets/demo-media/v2/` (`DEMO_MEDIA_VERSION=v2`). Only the current version folder is shipped; the path segment is a cache bust, not a second photo set.

[Compare v0.11.3...v0.12.0](https://github.com/raouf-b-dev/ecommerce-store-api/compare/v0.11.3...v0.12.0)

## [0.11.3] - 2026-10-18

### Changed

- Docker Validate/Publish build each arch on a native runner (`ubuntu-latest` / `ubuntu-24.04-arm`) and merge multi-arch manifests by digest (no QEMU).

[Compare v0.11.2...v0.11.3](https://github.com/raouf-b-dev/ecommerce-store-api/compare/v0.11.2...v0.11.3)

## [0.11.2] - 2026-10-18

### Added

- Dockerfile `seed` stage and GHCR image `ecommerce-store-api-seed` (same semver tags as the API) for the ecommerce-platform demo seed job.

### Changed

- Docker validate/publish builds `linux/amd64` and `linux/arm64` for the API and seed images.

[Compare v0.11.1...v0.11.2](https://github.com/raouf-b-dev/ecommerce-store-api/compare/v0.11.1...v0.11.2)

## [0.11.1] - 2026-10-18

### Added

- `npm run env:init:merge` appends only missing keys from `.env.example` into existing env files.

### Changed

- `DELETE` for products, categories, users, roles and user addresses now returns 204 No Content, as the OpenAPI spec already documented (was 200 with an empty body). Admin and web clients already expect 204; no regeneration needed.
- `db:backup`, `db:restore` and `db:restore:drill` fail fast when `DB_HOST`, `DB_USERNAME`, `DB_PASSWORD` or `DB_DATABASE` is unset instead of falling back to local defaults.

### Fixed

- Production Docker image copies scripts/lib/env-bool.js so scripts/docker-migrate.js can run (0.11.0 image failed with Cannot find module './lib/env-bool').
- Stock checks and add-to-cart no longer read cached inventory that is stale after a reservation is placed, released, confirmed or expired; each reservation write now evicts the affected inventory cache keys.
- The `.secrets` missing-key warning no longer recommends a blind overwrite of CI credentials and names every value `--overwrite` resets.
- `env:init` exits 1 and writes nothing when the env or secrets template is missing or has no keys (for example a mistyped `--from`).
- Setup / `env:init` detect env files that are missing keys from the templates and exit with guidance to merge or force.

[Compare v0.11.0...v0.11.1](https://github.com/raouf-b-dev/ecommerce-store-api/compare/v0.11.0...v0.11.1)

## [0.11.0] - 2026-10-16

OpenAPI clients should regenerate if they consume cart/order schemas that newly allow null. No forced admin/web bump.

### Added

- Optional Postgres SSL (`DB_SSL`, `DB_SSL_REJECT_UNAUTHORIZED`) and Redis TLS (`REDIS_TLS`) for managed hosts.
- `SWAGGER_ENABLED` to control `/api/docs` (fail-closed default; production rejects `true` at boot).
- `npm run verify` phase banners via `scripts/verify.mjs` (aligned with admin/web DX).

### Changed

- Staging may enable `PAYMENT_MOCK_AUTO_COMPLETE` for demo checkout; production still rejects it at startup.
- Staging mock checkout may omit `STRIPE_WEBHOOK_SECRET` when mock auto-complete is on.
- `env:init` sets mock auto-complete and Swagger on for staging/dev, OTEL off for staging/production, Swagger off for production.
- Cart `id` and order customer/shipping presentation fields may be null instead of placeholder values.
- Persistence/DTO money major-unit conversion goes through `Money.toMajorUnits` via `requireMajorUnitsFromMinor`.
- Cart free-shipping totals live in domain policy `applyCartShipping` (Money), shared by presentation and query mappers.
- Postgres container name/image stay Compose/script concerns; Nest no longer validates `POSTGRES_*`.
- ESLint uses `--cache` for faster local lint.

### Fixed

- Cart query mapper no longer invents zero prices or `Unknown Product`.
- Order list/detail query mapping no longer invents `Unknown User`, empty totals, or `N/A` shipping.
- OpenAPI nullable order fields emit explicit `type: string` (audit:openapi).
- Docker migrate entrypoint parses `DB_SSL` / `DB_SSL_REJECT_UNAUTHORIZED` like envalid (`true`/`t`/`yes`/`on`/`1`, `false`/`f`/`no`/`off`/`0`).
- `scripts/verify.mjs` resolves the npm CLI from `npm_execpath` (set by `npm run`).
- Removed unused `RecordCodPaymentDto`.
- Order detail reads items from their purchase snapshot, so deleting a product no longer breaks `GET /orders/:id`; checkout snapshots product `sku` onto cart and order items (nullable `cart_items.sku`); item `sku` may be null; cart item responses also expose nullable `sku`.
- Order item product names are required at the database level (blank means whitespace-only: spaces, tabs or newlines; blank legacy names backfilled from the catalog; migration stops if any remain), and the order item mapper no longer substitutes "Unknown Product".

### Security

- Production rejects `SWAGGER_ENABLED=true` and unverified Postgres TLS (`DB_SSL=true` with `DB_SSL_REJECT_UNAUTHORIZED=false`).
- Documented archunit/braces npm audit noise as accepted **dev-only** risk; CI/`audit:check` still use `--omit=dev`.

[Compare v0.10.0...v0.11.0](https://github.com/raouf-b-dev/ecommerce-store-api/compare/v0.10.0...v0.11.0)

## [0.10.0] - 2026-10-15

Admin v0.5.0 and web v0.4.0 are the matching client releases; older clients send `STRIPE` and fail.

### Added

- `GET /v1/platform/config` returns the default currency, its minor-unit exponent, and the supported currencies (#313).
- `POST /v1/orders/:id/payments` creates a payment for an order the caller can see. The server charges the order total and currency, and the request is idempotent (#306).
- Provider-neutral payment port with a fake Stripe provider behind it (#316).
- Error responses always carry a stable `code` (#300).
- E2E: cross-user order and payment reads return the same result as a missing id and leak no fields.
- Pull request template and a full-stack local guide (`docs/development/FULL-STACK.md`).

### Changed

- **Breaking:** Payment method `STRIPE` is now `CARD` in requests and responses. A migration rewrites existing orders and payments (#316).
- **Breaking:** `POST /v1/orders/checkout` requires the `Idempotency-Key` header. The `x-idempotency-key` header and the body `idempotencyKey` field are no longer read (#300, #314).
- **Breaking:** `POST /v1/payments` is removed. Create payments with `POST /v1/orders/:id/payments`; clients no longer send the amount, currency, or owner (#306).
- **Breaking:** Local dev: the Loki host port default is `13100`, not `3100` (#286).
- Money is held as integer minor units internally, with per-currency decimal places and scale-3 money columns. HTTP amounts stay major-unit decimals, as in 0.9.2 (#300, #301, #305, #313).
- NestJS 12. Unit, e2e, integration, and chaos suites run on Vitest; Jest remains only for `test:arch` (#307).
- Platform and health modules moved under `src/infrastructure` (#313).
- Five new migrations (inventory stock check constraints, order currency, payment provider and `CARD` method, scale-3 money columns, currency column alignment). Run them before starting 0.10.0.
- CI: sharded unit tests and Codecov coverage reporting (#307). Contributor test guardrails and agent tooling (#291, #295, #297).

### Fixed

- Carts: 100x pricing regression and strict currency matching (#301); `GET` cart returns 404 when the cart does not exist (#298).
- Orders: the currency snapshotted from the cart is persisted (#304); a payment charges the owned order total (#306); cancelling a paid order refunds it (#294); local mock checkout confirms orders (#315).
- Payments: amounts in responses and refund and COD requests are major-unit decimals again, after #300 briefly switched them to minor units during this cycle (#305); the capture domain failure is returned unchanged (#302); webhooks are reliable and idempotent (#289).
- Inventory: reservation release, expiry, and stock constraints are safe (#293).
- Auth: refresh rotation is rejected after the session expires (#303).

### Security

- Reusing a refresh token revokes all of the user's sessions (#299).
- Stripe webhook signatures are verified over the raw request body (#292).
- Sanitize interceptor is scoped to handlers, skips auth and webhook routes, and preserves passwords on registration (#285).
- Dependency bumps: `socket.io` (#275), `undici` (#264), `piscina` (#267), `brace-expansion`, and `js-yaml`.

[Compare v0.9.2...v0.10.0](https://github.com/raouf-b-dev/ecommerce-store-api/compare/v0.9.2...v0.10.0)

## [0.9.2] - 2026-09-29

### Added

- Cart line `imageUrl` is snapshotted onto demo orders and order lines so clients can render product images on past orders.

### Changed

- CI: Docker publish is gated on the required jobs, including redis-chaos tests.

### Security

- Bump `multer` from 2.3.0 to 2.4.0 (`GHSA-3pph-fpjx-jg34`). This landed on `master` first and is included here so the next tag does not drop it.

## [0.9.1] - 2026-09-28

Patch with no application changes since 0.9.0.

### Changed

- CI: Docker Validate on pull requests; Docker Publish on `master` and version tags. First versioned image: `ghcr.io/raouf-b-dev/ecommerce-store-api:0.9.1`.
- Pre-push hook blocks direct pushes to `master` and `develop` by destination so tag pushes work.
- GitHub Actions dependency updates (checkout, download-artifact, Docker actions).

[Compare v0.9.0...v0.9.1](https://github.com/raouf-b-dev/ecommerce-store-api/compare/v0.9.0...v0.9.1)

## [0.9.0] - 2026-09-28

### Added

- Demo product images served from `/media` with long-lived caching; seed populates and refreshes them.
- `imageUrl` on order-item detail responses.
- Required `PUBLIC_BASE_URL` for the externally reachable API origin (HTTPS in production/staging).

### Changed

- App version is read from `package.json` for OpenTelemetry and Swagger.
- Typed `CheckStockQueryDto`: `GET /inventory/check/:productId` rejects a `quantity` that is not an integer >= 1.

[Compare v0.8.0...v0.9.0](https://github.com/raouf-b-dev/ecommerce-store-api/compare/v0.8.0...v0.9.0)

## [0.8.0] - 2026-09-20

Shopper HTTP contract, mock checkout webhook simulation, money/cart currency alignment, fail-closed Stripe webhook path (mock adapter), CQRS fields for companion UIs, and CI/community hygiene. Live Stripe and hosted staging stayed out of scope.

[Compare v0.7.0...v0.8.0](https://github.com/raouf-b-dev/ecommerce-store-api/compare/v0.7.0...v0.8.0)

## [0.7.0] - 2026-09-06

Categories, product activate/deactivate, HTTP role assignment, addresses on user detail, admin analytics, shopper catalog GETs, OpenAPI generate/audit, forced password rotation, and `npm run setup`.

[Compare v0.6.0...v0.7.0](https://github.com/raouf-b-dev/ecommerce-store-api/compare/v0.6.0...v0.7.0)

## [0.6.0] - 2026-08-22

Single-instance production foundation: OWASP map, OCC and inventory locks, CQRS read path, fan-out CI, E2E/integration confidence, baseline migration, Redis degradation, health probes, backup/restore, secret rotation. Payments still mock.

[Compare v0.5.0...v0.6.0](https://github.com/raouf-b-dev/ecommerce-store-api/compare/v0.5.0...v0.6.0)

## [0.5.0] - 2026-07-27

IAM split into Identity, Authentication, and Authorization; IDOR ownership policies; database seeding; stricter TypeScript and ArchUnit gates.

[Compare v0.4.1...v0.5.0](https://github.com/raouf-b-dev/ecommerce-store-api/compare/v0.4.1...v0.5.0)

## [0.4.1] - 2026-05-17

Hexagonal boundary hardening, Command/Query ports, JWT and cache ports, type-safety sweep, shared test infrastructure.

[Compare v0.4.0...v0.4.1](https://github.com/raouf-b-dev/ecommerce-store-api/compare/v0.4.0...v0.4.1)

## [0.4.0] - 2026-05-13

Observability, RBAC, and architecture hardening. See the GitHub release for the full note.

[Compare v0.3.0...v0.4.0](https://github.com/raouf-b-dev/ecommerce-store-api/compare/v0.3.0...v0.4.0)

## [0.3.0] - 2026-04-24

Security hardening, production readiness, and observability.

[Compare v0.2.0...v0.3.0](https://github.com/raouf-b-dev/ecommerce-store-api/compare/v0.2.0...v0.3.0)

## [0.2.0] - 2026-04-11

Architecture polish and DDD hardening.

[Compare v0.1.0...v0.2.0](https://github.com/raouf-b-dev/ecommerce-store-api/compare/v0.1.0...v0.2.0)
