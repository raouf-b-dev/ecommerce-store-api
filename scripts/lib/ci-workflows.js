'use strict';

/**
 * Structural guard for .github/workflows/*.yml (run by npm run test:scripts).
 * Keeps the CI shape that docs/ci.md describes: pinned runners and
 * actions, timeouts everywhere, every verify.mjs phase in PR CI, docs-only PRs
 * skipping the heavy jobs, CI Status Check gating every job, dispatch inputs
 * wired to their jobs, and no daily restore drill.
 */
const fs = require('fs');
const path = require('path');
const YAML = require('yaml');

const RUNNERS = new Set(['ubuntu-26.04', 'ubuntu-24.04-arm']);
const ARM_RUNNER = 'ubuntu-24.04-arm';
const FAST_JOBS = new Set(['static-checks', 'unit-tests']);
// Jobs that follow CI Status Check instead of feeding it.
const AFTER_GATE = new Set(['ci', 'docker-publish', 'docker-publish-merge']);
const SHA_PIN = /^[^@\s]+@[0-9a-f]{40}$/;

/** @param {string} dir */
function loadWorkflows(dir) {
  const out = {};
  for (const name of fs.readdirSync(dir).sort()) {
    if (!/\.ya?ml$/.test(name)) continue;
    out[name] = YAML.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
  }
  return out;
}

/** Phase labels from the `const phases = [...]` table in scripts/verify.mjs. */
function readVerifyPhases(file) {
  const src = fs.readFileSync(file, 'utf8');
  const table = src.match(/const phases = \[([\s\S]*?)\n\];/);
  if (!table) throw new Error(`${file}: no phases table`);
  return [...table[1].matchAll(/^\s*\['([^']+)',/gm)].map((m) => m[1]);
}

/** Runner labels a job can use, resolving `${{ matrix.runner }}` from matrix.include. */
function runnersOf(job) {
  const runsOn = job['runs-on'];
  if (
    typeof runsOn === 'string' &&
    /\$\{\{\s*matrix\.runner\s*\}\}/.test(runsOn)
  ) {
    const include =
      (job.strategy && job.strategy.matrix && job.strategy.matrix.include) ||
      [];
    return include.map((e) => ({
      runner: e.runner,
      arm64: e.platform === 'linux/arm64',
    }));
  }
  return [].concat(runsOn).map((runner) => ({ runner, arm64: false }));
}

function onEvents(wf) {
  const on = wf.on;
  if (typeof on === 'string') return { [on]: null };
  if (Array.isArray(on)) return Object.fromEntries(on.map((e) => [e, null]));
  return on || {};
}

function runsPhase(steps, phase) {
  return steps.some((s) => {
    const run = s.run || '';
    if (
      new RegExp(
        `npm run ${phase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s|$)`,
      ).test(run)
    )
      return true;
    return (
      phase === 'test' &&
      /(^|\s)(npm test|npm run test|vitest run)(\s|$)/.test(run)
    );
  });
}

/**
 * @param {{ workflows: Record<string, any>, verifyPhases: string[] }} input
 * @returns {string[]} one message per violation; empty when clean
 */
function checkWorkflows({ workflows, verifyPhases }) {
  const errors = [];

  for (const [file, wf] of Object.entries(workflows)) {
    const jobs = wf.jobs || {};
    for (const [id, job] of Object.entries(jobs)) {
      for (const { runner, arm64 } of runnersOf(job)) {
        if (!RUNNERS.has(runner) || (runner === ARM_RUNNER && !arm64)) {
          errors.push(
            `${file} ${id}: runner "${runner}" (use ubuntu-26.04; ${ARM_RUNNER} only for linux/arm64 matrix entries)`,
          );
        }
      }
      if (typeof job['timeout-minutes'] !== 'number') {
        errors.push(`${file} ${id}: no numeric timeout-minutes`);
      }
      for (const step of job.steps || []) {
        if (
          step.uses &&
          !step.uses.startsWith('./') &&
          !SHA_PIN.test(step.uses)
        ) {
          errors.push(
            `${file} ${id}: "${step.uses}" is not pinned to a full commit SHA`,
          );
        }
      }
    }

    // Workflow-level dispatch inputs must each be read, and only those read.
    const inputs = (onEvents(wf).workflow_dispatch || {}).inputs || {};
    const declared = new Set(Object.keys(inputs));
    const read = new Set();
    for (const [id, job] of Object.entries(jobs)) {
      for (const m of String(job.if || '').matchAll(
        /\binputs\.([A-Za-z0-9_-]+)/g,
      )) {
        read.add(m[1]);
        if (!declared.has(m[1]))
          errors.push(
            `${file} ${id}: reads inputs.${m[1]}, which workflow_dispatch does not declare`,
          );
      }
    }
    for (const name of declared) {
      if (!read.has(name))
        errors.push(`${file}: dispatch input "${name}" is not read by any job`);
    }

    // Restore drills run weekly at most: the day-of-week field must be set.
    const isDrill = /restore.drill/i.test(`${file} ${wf.name || ''}`);
    for (const { cron } of [].concat(onEvents(wf).schedule || [])) {
      const fields = String(cron).trim().split(/\s+/);
      if (
        isDrill &&
        fields.length === 5 &&
        fields[4] === '*' &&
        fields[2] === '*'
      ) {
        errors.push(
          `${file}: restore drill cron "${cron}" runs daily (pin a day of the week)`,
        );
      }
    }
  }

  const ci = workflows['ci.yml'];
  if (!ci) return [...errors, 'ci.yml: missing'];
  const jobs = ci.jobs || {};
  const pr = onEvents(ci).pull_request || {};

  // A path-skipped workflow leaves the required CI Status Check pending.
  if (pr && (pr.paths || pr['paths-ignore'])) {
    errors.push(
      'ci.yml: pull_request must not use paths or paths-ignore (docs-only PRs are classified inside Static Checks)',
    );
  }

  const allSteps = Object.values(jobs).flatMap((j) => j.steps || []);
  for (const phase of verifyPhases) {
    if (!runsPhase(allSteps, phase))
      errors.push(`ci.yml: verify.mjs phase "${phase}" is not run by any job`);
  }

  for (const [id, job] of Object.entries(jobs)) {
    if (FAST_JOBS.has(id) || AFTER_GATE.has(id)) continue;
    if (
      !/needs\.static-checks\.outputs\.code == 'true'/.test(
        String(job.if || ''),
      )
    ) {
      errors.push(
        `ci.yml ${id}: must skip docs-only PRs (gate on needs.static-checks.outputs.code == 'true')`,
      );
    }
  }

  const gate = new Set([].concat((jobs.ci || {}).needs || []));
  for (const id of Object.keys(jobs)) {
    if (!AFTER_GATE.has(id) && !gate.has(id))
      errors.push(`ci.yml ci: CI Status Check does not need ${id}`);
  }

  return errors;
}

module.exports = { loadWorkflows, readVerifyPhases, checkWorkflows };
