# CI

How this repository's GitHub Actions are shaped, what a run costs, and how to run suites on demand. Job-by-job detail lives in [PROJECT-PIPELINE.md](infrastructure/cicd/PROJECT-PIPELINE.md); the restore drill in [RELEASE-BACKUP-RECOVERY.md](infrastructure/RELEASE-BACKUP-RECOVERY.md).

## Workflows

| Workflow                                                                    | Triggers                                                                                            | Jobs                                                                                                                                                                                                     |
| :-------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`ci.yml`](../.github/workflows/ci.yml)                                     | PRs into `master`, `develop`, `epic/**`; push to `master` and `v*.*.*` tags; dispatch               | Static Checks, Unit Tests, then Dependency Review, OpenAPI Audit, Integration, Redis Chaos, E2E, Smoke, Restore Drill (+ Smoke on release PRs), Docker Validate; CI Status Check; Docker Publish on push |
| [`codeql.yml`](../.github/workflows/codeql.yml)                             | Push to `master` and `develop`, PRs into them, Mondays 05:00 UTC, dispatch; skips docs-only changes | CodeQL (`actions`), CodeQL (`javascript-typescript`); results under Security > Code scanning, nothing depends on it                                                                                      |
| [`dependency-audit.yml`](../.github/workflows/dependency-audit.yml)         | Mondays 04:00 UTC, PRs into `master`, dispatch                                                      | Dependency Audit (`npm audit --omit=dev --audit-level=high`); nothing depends on it                                                                                                                      |
| [`weekly-restore-drill.yml`](../.github/workflows/weekly-restore-drill.yml) | Mondays 03:00 UTC, dispatch, PRs that edit the file                                                 | Restore Drill: one job, drill then app and smoke on the restored database                                                                                                                                |

Draft PRs skip `ci.yml`. A PR whose changed files are all under `docs/`, root `*.md` or `.agents/` runs only the ASCII prose lint; every heavier job skips. What runs for each event (code PR, release PR, fork PR, push, dispatch) is in the event table of [PROJECT-PIPELINE.md](infrastructure/cicd/PROJECT-PIPELINE.md#1-pipeline-architecture).

## What a run costs

The repository is public, so GitHub-hosted runner minutes are free. The numbers that matter are wall time (how long a PR waits for its checks) and runner time (how much of the shared concurrent-job allowance a run holds). Measured on code PRs with `gh run view <id> --json jobs`; "runner time" sums every job that ran.

| Run           | Shape                                                                 | Jobs | Wall time | Runner time |
| :------------ | :-------------------------------------------------------------------- | ---: | --------: | ----------: |
| `50369192563` | Before: 7 static and unit jobs, routing job, Docker after every suite |   18 |      564s |       1795s |
| `50381496330` | One `Fast Checks` job (#463)                                          |   12 |      657s |       1184s |
| `50386729238` | `Static Checks` and `Unit Tests` in parallel, no routing job (#464)   |   12 |      380s |        866s |
| `50391574132` | Docker Validate alongside the suites (#465)                           |   12 |      365s |       1076s |

Docker Validate is now the critical path. In run `50391574132` its production-image build took 142s (amd64) and 178s (arm64) on a cold layer cache, against 78s and 64s warm in run `50386729238`. PRs read the cache that Docker Publish writes on `master`, so builds warm up after each release. With a warm cache a code PR ends with E2E, at about 4m20s.

The daily restore drill (four jobs, every night) became one weekly job: 82s in run `50391574420`.

## On-demand runs

Run `ci.yml` on any branch from the Actions tab or the CLI. Static Checks and Unit Tests always run; each input switches one heavier suite (all default to on):

| Input           | Suite                                            |
| :-------------- | :----------------------------------------------- |
| `openapi`       | OpenAPI Audit                                    |
| `integration`   | Integration Tests (Testcontainers Postgres)      |
| `chaos`         | Redis Chaos Tests                                |
| `e2e`           | E2E Tests                                        |
| `smoke`         | Smoke Tests                                      |
| `restore_drill` | Restore Drill and Restore Drill Smoke            |
| `docker`        | Docker Validate, `linux/amd64` and `linux/arm64` |

```bash
# Only E2E and the Docker builds on a feature branch
gh workflow run ci.yml --ref my-branch \
  -f openapi=false -f integration=false -f chaos=false \
  -f smoke=false -f restore_drill=false
```

The weekly drill runs on demand with `gh workflow run weekly-restore-drill.yml`.

## Required checks

Both rulesets require one check: **CI Status Check** (GitHub Actions app). `main` covers `master` and `develop`; `Protect Tags` covers every tag.

- CI Status Check needs every other job, Docker Validate included, so adding or renaming a job never needs a ruleset edit.
- It reports on every PR. A workflow skipped by a `paths` filter would leave a required check pending forever, which is why docs-only PRs are classified inside Static Checks instead.
- Do not require individual jobs. A skipped matrix job reports under its unexpanded name (`Docker Validate (${{ matrix.platform }})`), which never satisfies a required `Docker Validate (linux/amd64)`.
- On a release PR into `master` that changes code, CI Status Check requires every job to pass, Restore Drill Smoke included. The `main` ruleset requires that PR to be up to date with `master`, so the push that follows runs only the fast jobs before Docker Publish.
- Change the rulesets only when the workflow that emits the new check names is on the branch they protect; otherwise open PRs wait on checks that never report.

## Drift guard

[`scripts/lib/ci-workflows.js`](../scripts/lib/ci-workflows.js), run by `npm run test:scripts` (so by Unit Tests in CI), parses every workflow and fails when:

- a job uses a runner other than `ubuntu-26.04`, or `ubuntu-24.04-arm` outside a `linux/arm64` matrix entry;
- a job has no numeric `timeout-minutes`;
- a third-party action is not pinned to a full commit SHA;
- a `scripts/verify.mjs` phase (`typecheck`, `lint:check`, `format:check`, `test:arch`, `test`) is not run in `ci.yml`;
- `ci.yml` gets a `paths` filter on `pull_request`, or a heavier job stops skipping docs-only PRs;
- CI Status Check stops needing a job;
- a dispatch input is not read by any job, or a job reads one that is not declared;
- a restore drill is scheduled daily.

Each rule has a negative test in [`scripts/ci-workflows.spec.js`](../scripts/ci-workflows.spec.js).
