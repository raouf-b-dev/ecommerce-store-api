# CI/CD Project Pipeline: GitHub Actions Guide

This document describes the CI/CD pipeline for the E-Commerce Store API: job graph, secrets, fork behavior, container validation, and GHCR release.

---

## 1. Pipeline architecture

Two fast jobs run first, in parallel, and gate everything else. **Static Checks** classifies the PR, resolves the non-secret service settings from `.env.example`, runs lint, format, typecheck and architecture tests (all four report even when one fails), then builds only if they all pass. **Unit Tests** runs the coverage suite and the script specs. Integration, E2E, smoke, OpenAPI, Redis chaos and restore-drill jobs run after both, alongside Docker validation (amd64 and arm64), which needs only the fast jobs so its build time does not wait behind the suites. A single **CI Status Check** aggregator needs every job and is the only required check.

A PR whose changed files are all under `docs/`, root `*.md` or `.agents/` is docs-only: Static Checks runs only the ASCII prose lint (no install), Unit Tests installs nothing, and every later job is skipped. Any other file, a non-PR event, or a git error runs the full suite. Draft PRs skip the workflow; marking one ready for review starts a run.

Triggers: `pull_request` (into `master`, `develop` and `epic/**`), `push` to `master` / semver tags, and `workflow_dispatch`.

| Event                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | What runs                                                                                                                                                                       |
| :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| PR that changes code (same repo)                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Every job except Restore Drill Smoke                                                                                                                                            |
| Release PR into `master`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Every job, Restore Drill Smoke included; CI Status Check requires each one to pass                                                                                              |
| Fork PR                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Fast jobs, Dependency Review and Docker Validate; the jobs that need secrets skip                                                                                               |
| Docs-only PR                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Static Checks (prose lint only) and Unit Tests (no install)                                                                                                                     |
| `push` to `master` / `v*.*.*` tag                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Fast jobs, then `docker-publish`. The `main` ruleset requires the release PR to be up to date with `master`, so its suites already ran on this exact tree                       |
| `workflow_dispatch` (any branch)                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Fast jobs plus the suites selected by the inputs `openapi`, `integration`, `chaos`, `e2e`, `smoke`, `restore_drill` (also Restore Drill Smoke) and `docker` (all on by default) |
| The full production `npm audit` is a separate workflow ([`dependency-audit.yml`](../../../.github/workflows/dependency-audit.yml): weekly, release PRs into `master`, on demand); PRs are gated by Dependency Review, which fails only on dependencies the PR adds or changes. The scheduled recovery check is [`weekly-restore-drill.yml`](../../../.github/workflows/weekly-restore-drill.yml) (`0 3 * * 1` UTC and on demand): one job runs the drill, then the app and smoke on the restored database. |

```mermaid
graph TD
    Trigger[PR_push_master_tag_or_dispatch] --> StaticChecks[Static_Checks]
    Trigger --> UnitTests[Unit_Tests]

    StaticChecks --> DependencyReview
    StaticChecks --> OpenAPIAudit
    UnitTests --> OpenAPIAudit
    StaticChecks --> Integration
    UnitTests --> Integration
    StaticChecks --> RedisChaos
    UnitTests --> RedisChaos
    StaticChecks --> E2E
    UnitTests --> E2E
    StaticChecks --> Smoke
    UnitTests --> Smoke
    StaticChecks --> RestoreDrill
    UnitTests --> RestoreDrill
    StaticChecks --> RestoreDrillSmoke
    UnitTests --> RestoreDrillSmoke


    StaticChecks --> DockerValidate[Docker_validate_PRs_and_dispatch]
    UnitTests --> DockerValidate

    DependencyReview --> StatusCheck[CI_Status_Check]
    OpenAPIAudit --> StatusCheck
    Integration --> StatusCheck
    RedisChaos --> StatusCheck
    E2E --> StatusCheck
    Smoke --> StatusCheck
    RestoreDrill --> StatusCheck
    DockerValidate --> StatusCheck
    RestoreDrillSmoke --> StatusCheck
    StatusCheck --> DockerPublish[GHCR_publish_master_and_tags]
```

---

## 2. Job breakdown

All jobs run on `ubuntu-26.04` (arm64 Docker on `ubuntu-24.04-arm`) with explicit `timeout-minutes`, Node.js from `.nvmrc` (26) and the npm pinned in `package.json` `devEngines.packageManager` (12.2.1). Each job that installs dependencies uses the `.github/actions/setup-node-ci` composite action (`actions/setup-node` npm cache, pinned npm install, `npm ci --no-audit --no-fund --prefer-offline`) (no shared `node_modules` artifact).

| Job                     | Command / action                                                                           | Purpose                                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| **static-checks**       | `lint:check`, `format:check`, `typecheck`, `test:arch`, then `build` + `dist-app` artifact | Every static error in one run; builds only when they pass; classifies the PR and resolves `.env.example` |
| **unit-tests**          | `vitest run --coverage`, `test:scripts`                                                    | Unit suite (Codecov flag `unit-tests`) + setup script specs, in parallel with static-checks              |
| **dependency-review**   | `dependency-review-action`                                                                 | PR supply-chain gate: only dependencies the PR adds or changes (PRs only)                                |
| **integration-tests**   | `test:integration`                                                                         | Testcontainers Postgres 18.4 (no GHA services)                                                           |
| **e2e-tests**           | Postgres 18.4 + Redis → `prepare-test-env` → migrations → `test:e2e`                       | Full-stack E2E including IDOR suite                                                                      |
| **smoke-test**          | Same infra + `dist` → start app → `smoke-test`                                             | HTTP runtime probes                                                                                      |
| **restore-drill**       | `prepare-db-env` → `migration:run:test` → `db:restore:drill` (marker + known tables)       | Backup/restore ops check                                                                                 |
| **restore-drill-smoke** | Release PRs into `master` and dispatch: drill `--keep-dump` -> app on restored DB -> smoke | Full recovery DoD                                                                                        |
| **ci**                  | Aggregator over every job, Docker Validate included                                        | The only required branch protection check                                                                |
| **docker-validate**     | `docker build` (no push), amd64 + arm64                                                    | Container recipe validation on code PRs and dispatch, alongside the suites                               |
| **docker-publish**      | Build + push to GHCR                                                                       | `master` push and `v*.*.*` tags only                                                                     |

---

## 3. Postgres version policy

`POSTGRES_IMAGE` and `POSTGRES_CONTAINER_NAME` are defined once in **`.env.example`** (Compose and dump/restore scripts; not Nest boot validation).

CI cannot load `.env` before GHA service containers start, so the Static Checks job reads those keys from `.env.example` (`.github/actions/resolve-env-example`) and passes them via job outputs into service `image:` and job env. Bump the image only in `.env.example`.

Integration Testcontainers keep a separate alpine tag in `test/integration/harness/integration-test.constants.ts`.

---

## 4. Test environment composites

### 4.1 `prepare-test-env` (E2E / smoke / restore-drill-smoke)

Composite action: [`.github/actions/prepare-test-env/action.yml`](../../.github/actions/prepare-test-env/action.yml)

1. Waits for Postgres and Redis (hard fail after 30 retries).
2. Validates required GitHub secrets.
3. Writes `.env.test` using the **ecommerce env contract** (`DB_*`, `REDIS_*`, not CRM `POSTGRES_*`).
4. Decodes `CI_JWT_PRIVATE_KEY` from base64 when needed.

Generate secrets locally (creates `.secrets` only when it is missing):

```bash
npm run env:init:secrets
```

`npm run env:init:secrets -- --overwrite` regenerates the whole file: new `CI_JWT_PRIVATE_KEY` and `CI_METRICS_API_KEY`, `CI_DB_*` and `CI_REDIS_*` reset to local defaults, and `CODECOV_TOKEN` cleared. Update GitHub Secrets afterwards.

### 4.2 `prepare-db-env` (schema-only restore-drill)

Composite action: [`.github/actions/prepare-db-env/action.yml`](../../.github/actions/prepare-db-env/action.yml)

1. Installs `postgresql-client` and waits for Postgres only (Redis stubs satisfy `validateEnv` for TypeORM CLI; Redis need not be running).
2. Writes `.env.test` with `DB_*`, Redis stubs, and JWT for `migration:run:test`.

The restore drill inserts a marker `products` row, dumps, restores into `ecommerce_restore_drill`, asserts required tables (`users`, `products`, `orders`, `payments`, `reservations`) plus the marker, then cleans the marker from the source DB. See [RELEASE-BACKUP-RECOVERY.md](../RELEASE-BACKUP-RECOVERY.md).

Baseline schema is created by [`src/migrations`](../../../src/migrations/) (`InitialBaseline`). CI does not use `schema:sync`.

Copy values from `.secrets` into GitHub **Settings → Secrets and variables → Actions**.

| Secret               | Required | Notes                               |
| -------------------- | -------- | ----------------------------------- |
| `CI_JWT_PRIVATE_KEY` | Yes      | RSA-4096 PKCS#8 PEM, base64-encoded |
| `CI_METRICS_API_KEY` | Yes      | Hex key for `/metrics` smoke probe  |
| `CI_DB_USERNAME`     | No       | Defaults to `postgres`              |
| `CI_DB_PASSWORD`     | No       | Defaults to `postgres`              |
| `CI_DB_DATABASE`     | No       | Defaults to `test_db`               |
| `CI_REDIS_PASSWORD`  | No       | Empty = no Redis auth               |
| `CI_REDIS_KEYPREFIX` | No       | Defaults to `ecom:test:`            |

---

## 5. Fork PR security

Service jobs (integration, E2E, smoke) run only when:

```yaml
if: github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository
```

Fork PRs skip these jobs (no repository secrets). The aggregator treats `skipped` as acceptable for those jobs.

---

## 6. Health probes

| Endpoint                | Checks                                 |
| ----------------------- | -------------------------------------- |
| `GET /health/liveness`  | Process viability (event loop, memory) |
| `GET /health/readiness` | PostgreSQL + Redis                     |
| `GET /health`           | Composite (postgres, redis, websocket) |

Dockerfile `HEALTHCHECK` uses **liveness**. Compose production healthcheck uses **readiness**.

---

## 7. Release (GHCR)

After **CI Status Check** passes on `push` to `master` or semver tag `v*.*.*`:

- Registry: `ghcr.io/raouf-b-dev/ecommerce-store-api`
- Tags: `sha-<commit>`, semver on tag push
- SBOM + provenance enabled
- PRs never push images

**Release invariant:** `docker-publish` has `needs: [ci]`: images cannot bypass the CI gate. On a push, CI Status Check requires the fast jobs; the suites gate the release PR into `master` instead, which the `main` ruleset requires to be up to date, so the published tree is the tested tree.

---

## 8. Branch protection

Require a single status check: **CI Status Check** (GitHub Actions app only). It reports on every PR, including docs-only PRs where the later jobs are skipped, so no required check is left pending. Do not require individual jobs: a skipped matrix job reports under its unexpanded name (`Docker Validate (${{ matrix.platform }})`) and would never satisfy a required `Docker Validate (linux/amd64)`.

---

## 9. Local automation

- **Husky + lint-staged**: pre-commit lint/format on staged files
- **Smoke test**: `npm run build && npm run start:test` then `npm run smoke-test`
- **Restore drill**: `npm run db:restore:drill` (marker + known tables; see [RELEASE-BACKUP-RECOVERY.md](../RELEASE-BACKUP-RECOVERY.md))
- **act**: `act -j lint` or `act pull_request` (requires Docker)

---

## 10. References

- [GitHub Actions service containers](https://docs.github.com/en/actions/using-containerized-services/about-service-containers)
- [Dependency Review Action](https://github.com/actions/dependency-review-action)
- [Publishing Docker images to GHCR](https://docs.github.com/en/actions/tutorials/publish-packages/publish-docker-images)
