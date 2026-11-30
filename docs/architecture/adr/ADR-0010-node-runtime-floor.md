# ADR-0010: Node.js runtime floor vs recommended LTS

- **Status**: Accepted
- **Date**: 2026-11-30
- **Deciders**: Engineering Core Team
- **Context**: Local `npm run verify` / `npm ci` rejected Node 24 with `EBADDEVENGINES` after `devEngines.runtime` was pinned to `>=26.0.0` with `onFail: "error"`.

---

## 1. Context & Problem Statement

Node 26 is the current upstream LTS. Contributors and lab machines still run Node 24 (previous Active LTS / Maintenance). Hard-failing `devEngines.runtime` on `>=26.0.0` blocks every npm script on those machines, including `verify`, even though the product does not require Node 26 APIs yet.

Treating "current LTS" and "supported floor" as the same field caused the same breakage whenever the LTS major jumped.

---

## 2. Decision

### Decision 1: Supported floor is Node 24

- **Decision**: `package.json` `engines.node` and `devEngines.runtime.version` are **`>=24.0.0`** with `devEngines.runtime.onFail: "error"`.
- **Rationale**: Enforce the oldest runtime we still support. Node 24 must be able to run `npm ci`, `npm run verify`, and day-to-day scripts.

### Decision 2: Recommended / CI / image pin may track a newer LTS

- **Decision**: `.nvmrc` and the `Dockerfile` base image may pin **Node 26** (or later) as the **recommended** runtime for CI and production images.
- **Rationale**: Prefer current LTS where we control the image and Actions runners, without rejecting floor-compatible developer machines.

### Decision 3: Raising the floor requires a new ADR

- **Decision**: Moving the enforced floor from 24 → 26 (or any later major) is a **new ADR** that supersedes this one. That PR updates `engines.node`, `devEngines.runtime.version`, and the docs that cite the floor in one change. Do not silently raise `onFail: "error"` to a newer major in a drive-by pin bump.
- **Rationale**: Floor bumps force every contributor to upgrade. They need an explicit supersession trail, not a Dependabot-style drift of `devEngines`.

### Decision 4: Keep the four Node write sites honest

| Site                                  | Role                                                         |
| :------------------------------------ | :----------------------------------------------------------- |
| `engines.node` / `devEngines.runtime` | **Floor** (reject below with `onFail: "error"`)              |
| `.nvmrc`                              | **Recommended** major for local nvm / CI `node-version-file` |
| `Dockerfile` `FROM node:…`            | **Recommended** major for images (digest-pinned)             |

Do not set `devEngines.runtime` equal to the recommended major while `onFail` is `error` unless that major is also the accepted floor (via ADR).

---

## 3. Consequences

- **Positive**: Node 24 developers can `npm run verify` again. Floor raises are deliberate.
- **Trade-off**: Local Node 24 vs CI/image Node 26 means two majors in active use until a floor-raise ADR. Prefer reproducing CI failures under the `.nvmrc` major when debugging runtime-specific bugs.
- **Rejected**: Soft `onFail: "ignore"` for the floor (loses the guardrail). Hard-requiring 26 while the team still develops on 24. Syncing all four sites to 26 without an ADR.

---

## 4. References

- CONTRIBUTING — Node version policy
- Companion control-plane policy: Pharma Invest workspace `docs/adr/0018-node-runtime-floor.md` and `conventions/runtime-policy.json` (`floorMajor` vs `currentLtsMajor`)
