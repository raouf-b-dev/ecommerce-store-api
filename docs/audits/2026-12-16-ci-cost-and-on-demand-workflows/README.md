# Audit: GitHub Actions CI cost, on-demand suites, and ruleset alignment (2026-12-16)

> **Scope:** `raouf-b-dev/ecommerce-store-api` only (`.github/workflows/ci.yml`, `.github/workflows/nightly-restore-drill.yml`, `.github/actions/setup-node-ci/action.yml`, `.github/dependabot.yml`, `scripts/`, and live repository rulesets).

## Summary verdict

PR CI (`ci.yml`, 954 lines) splits 18 jobs across uncached parallel runners without path filters or Draft PR skipping, billing **~31 minutes** per green PR run (`41071563948`) even when no application code changed. Meanwhile, `nightly-restore-drill.yml` (219 lines) runs every day (`0 3 * * *`) across 4 separate jobs (~7 billed min/day = ~210 min/month), and live GitHub rulesets (`#8053576` and `#11491856`) require 17 split contexts plus dead legacy check names that conflict with consolidated workflows.

## Measured baseline

### PR workflow (`.github/workflows/ci.yml`) - run `41071563948` (2026-10-30, `pull_request`)

| Job                             | Active duration | Billed min (rounded up) | Observation                                             |
| :------------------------------ | :-------------- | :---------------------- | :------------------------------------------------------ |
| `Resolve env (.env.example)`    | 5s              | 1m                      | Parses 6 values from `.env.example`                     |
| `Code Quality`                  | 69s             | 2m                      | Runs `setup-node-ci`, lint, format                      |
| `Type Check`                    | 32s             | 1m                      | Repeats `setup-node-ci`                                 |
| `Architecture Tests`            | 44s             | 1m                      | Repeats `setup-node-ci`                                 |
| `Dependency Audit`              | 37s             | 1m                      | Repeats `setup-node-ci`                                 |
| `Dependency Review`             | 6s              | 1m                      | PR dependency diff                                      |
| `Build`                         | 30s             | 1m                      | Repeats `setup-node-ci` + uploads `dist`                |
| `Unit Tests (1/2)`              | 122s            | 3m                      | Repeats `setup-node-ci` + `test:scripts`                |
| `Unit Tests (2/2)`              | 73s             | 2m                      | Repeats `setup-node-ci`                                 |
| `OpenAPI Audit`                 | 71s             | 2m                      | Postgres + Redis services                               |
| `Integration Tests`             | 80s             | 2m                      | Testcontainers                                          |
| `Redis Chaos Tests`             | 61s             | 2m                      | Every PR (not gated to heavy/release)                   |
| `E2E Tests`                     | 100s            | 2m                      | Postgres + Redis services                               |
| `Smoke Tests`                   | 76s             | 2m                      | Postgres + Redis + downloaded `dist`                    |
| `Restore Drill`                 | 96s             | 2m                      | Postgres DB backup/restore drill                        |
| `CI Status Check`               | 4s              | 1m                      | Aggregate wrapper (`if: always()`)                      |
| `Docker Validate (linux/amd64)` | 160s            | 3m                      | Runs on every PR regardless of Dockerfile change        |
| `Docker Validate (linux/arm64)` | 120s            | 2m                      | Native arm64 image build on every PR                    |
| **Total (PR)**                  | **1,186s**      | **~31m**                | Across 18 executed jobs (`Restore Drill Smoke` skipped) |

### Nightly restore drill (`.github/workflows/nightly-restore-drill.yml`) - run `49666739589` (daily `0 3 * * *`)

| Job                          | Active duration | Billed min                |
| :--------------------------- | :-------------- | :------------------------ |
| `Resolve env (.env.example)` | 5s              | 1m                        |
| `Build`                      | 77s             | 2m                        |
| `Restore Drill`              | 112s            | 2m                        |
| `Restore Drill Smoke`        | 116s            | 2m                        |
| **Daily / Monthly Total**    | **310s/day**    | **~7m/day (~210m/month)** |

### Live repository rulesets inspected (`2026-12-16`)

| Ruleset        | ID         | Targets                                 | Current required status checks                                                                                                                                                                                                                                                                                                                                                      | Issue                                              |
| :------------- | :--------- | :-------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------- |
| `main`         | `8053576`  | `~DEFAULT_BRANCH`, `refs/heads/develop` | 17 individual job contexts (`Code Quality`, `Type Check`, `Architecture Tests`, `Dependency Audit`, `Dependency Review`, `Build`, `Integration Tests`, `E2E Tests`, `Smoke Tests`, `CI Status Check`, `Docker Validate (linux/amd64)`, `Docker Validate (linux/arm64)`, `Redis Chaos Tests`, `Resolve env (.env.example)`, `Unit Tests (1/2)`, `Unit Tests (2/2)`, `OpenAPI Audit`) | Blocks path-skipped docs PRs and job consolidation |
| `Protect Tags` | `11491856` | `~ALL`                                  | 11 contexts including stale dead names (`lint`, `integration`, `unit-tests`, `CodeRabbit`, `build`, `typecheck`, `arch`, `setup`, plus `Unit Tests (1/2)`, `Unit Tests (2/2)`, `E2E Tests`)                                                                                                                                                                                         | Stale legacy check names no longer emitted         |

## Findings

| ID      | Severity | Area                                         | Finding                                                                                                                                                                                                     | Planned fix                                                                       |
| :------ | :------- | :------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------- |
| `CI-01` | High     | `ci.yml`                                     | No Draft PR guard (`types` unfiltered) and no `paths:` filter; docs-only and Draft PRs start all 18 jobs                                                                                                    | Stage 1 child (docs `paths:` + `docs-ci.yml`, draft guard) & Stage 2 drift guard  |
| `CI-02` | High     | `ci.yml`                                     | 7 separate fast jobs (`lint`, `typecheck`, `arch`, `audit`, `build`, `unit-tests` 1/2 & 2/2) spend ~12 billed min repeating `setup-node-ci`                                                                 | Stage 1 child (consolidate into fail-fast step chain)                             |
| `CI-03` | Medium   | `setup-node-ci/action.yml`, `dependabot.yml` | `npm ci` runs online audit/fund roundtrips; `github-actions` Dependabot runs weekly ungrouped                                                                                                               | Stage 1 child (`--no-audit --no-fund --prefer-offline`, grouped monthly actions)  |
| `CI-04` | Medium   | `ci.yml`, `nightly-restore-drill.yml`        | Jobs float on `ubuntu-latest` and 14+ jobs omit `timeout-minutes`                                                                                                                                           | Stage 1 child (`ubuntu-26.04` + explicit `timeout-minutes`) & Stage 2 drift guard |
| `CI-05` | High     | `ci.yml`                                     | Billed 5s `Resolve env (.env.example)` (1m) and 4s `CI Status Check` (1m) wrapper overhead on every run                                                                                                     | Stage 1 ruleset & routing cleanup child                                           |
| `CI-06` | High     | Rulesets `#8053576`, `#11491856`             | Hardcoded 17 PR contexts + stale dead contexts block workflow streamlining and docs-only path skips                                                                                                         | Stage 1 ruleset & routing cleanup child                                           |
| `CI-07` | High     | `ci.yml`                                     | `Redis Chaos Tests`, `Restore Drill`, and dual-arch `Docker Validate` run on every feature PR with no `workflow_dispatch` inputs for on-demand suite selection; `push` to `master` re-runs full test matrix | Stage 2 on-demand heavy suites child                                              |
| `CI-08` | High     | `nightly-restore-drill.yml`                  | Daily schedule (`0 3 * * *`) across 4 split jobs consumes ~210 billed min/month                                                                                                                             | Stage 2 weekly (`0 3 * * 1`) 1-job consolidated drill (~15 min/month)             |

## Decisions locked

1. Split `docs-ci.yml` (`docs/**`, `*.md`, `.agents/**`, running `node scripts/lint-ascii-prose.cjs`) from code/infra `ci.yml` using workflow-level `paths:` filtering so prose PRs cost <=1 billed min.
2. Pin standard Linux runners to `ubuntu-26.04` (keep `ubuntu-24.04-arm` only for native arm64 Docker jobs) and require `timeout-minutes` on every job.
3. Move `Redis Chaos Tests`, `Restore Drill`, `Restore Drill Smoke`, and non-Dockerfile `Docker Validate` off everyday feature PRs onto release PRs targeting `master` (`base_ref == 'master'`), relevant path triggers, and explicit `workflow_dispatch` suite inputs.
4. Change the scheduled restore drill from daily 4-job (~210 min/mo) to weekly (`0 3 * * 1`) 1-job consolidated execution (~15 min/mo).
5. Enforce runner pins, `timeout-minutes`, verify-phase parity, and `workflow_dispatch` consistency via a `scripts/*.spec.js` test in `npm run test:scripts` plus `docs/ci.md`.
