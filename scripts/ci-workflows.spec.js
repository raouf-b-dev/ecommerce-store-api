'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const {
  loadWorkflows,
  readVerifyPhases,
  checkWorkflows,
} = require('./lib/ci-workflows');

const repoRoot = path.join(__dirname, '..');

function load() {
  return {
    workflows: loadWorkflows(path.join(repoRoot, '.github/workflows')),
    verifyPhases: readVerifyPhases(path.join(repoRoot, 'scripts/verify.mjs')),
  };
}

function errorsAfter(mutate) {
  const input = load();
  mutate(input.workflows);
  return checkWorkflows(input);
}

function assertCaught(errors, pattern) {
  assert.ok(
    errors.some((e) => pattern.test(e)),
    `expected an error matching ${pattern}, got:\n${errors.join('\n') || '(none)'}`,
  );
}

describe('CI workflow drift guard', () => {
  it('passes on the committed workflows', () => {
    assert.deepEqual(checkWorkflows(load()), []);
  });

  it('reads every verify.mjs phase', () => {
    assert.deepEqual(load().verifyPhases, [
      'typecheck',
      'lint:check',
      'format:check',
      'test:arch',
      'test',
    ]);
  });

  it('catches ubuntu-latest', () => {
    assertCaught(
      errorsAfter((w) => {
        w['ci.yml'].jobs['unit-tests']['runs-on'] = 'ubuntu-latest';
      }),
      /ci\.yml unit-tests: runner "ubuntu-latest"/,
    );
  });

  it('catches the arm runner outside an arm64 matrix entry', () => {
    assertCaught(
      errorsAfter((w) => {
        w['ci.yml'].jobs['e2e-tests']['runs-on'] = 'ubuntu-24.04-arm';
      }),
      /ci\.yml e2e-tests: runner "ubuntu-24\.04-arm"/,
    );
  });

  it('catches a missing timeout-minutes', () => {
    assertCaught(
      errorsAfter((w) => {
        delete w['weekly-restore-drill.yml'].jobs['restore-drill'][
          'timeout-minutes'
        ];
      }),
      /weekly-restore-drill\.yml restore-drill: no numeric timeout-minutes/,
    );
  });

  it('catches a verify.mjs phase dropped from PR CI', () => {
    assertCaught(
      errorsAfter((w) => {
        const steps = w['ci.yml'].jobs['static-checks'].steps;
        w['ci.yml'].jobs['static-checks'].steps = steps.filter(
          (s) => !/typecheck/.test(s.run || ''),
        );
      }),
      /ci\.yml: verify\.mjs phase "typecheck" is not run/,
    );
  });

  it('catches a paths filter on the pull_request trigger', () => {
    assertCaught(
      errorsAfter((w) => {
        w['ci.yml'].on.pull_request.paths = ['src/**'];
      }),
      /ci\.yml: pull_request must not use paths/,
    );
  });

  it('catches a heavy job that runs on docs-only PRs', () => {
    assertCaught(
      errorsAfter((w) => {
        w['ci.yml'].jobs['integration-tests'].if =
          "github.event_name != 'push'";
      }),
      /ci\.yml integration-tests: must skip docs-only PRs/,
    );
  });

  it('catches a job missing from CI Status Check', () => {
    assertCaught(
      errorsAfter((w) => {
        w['ci.yml'].jobs.ci.needs = w['ci.yml'].jobs.ci.needs.filter(
          (n) => n !== 'docker-validate',
        );
      }),
      /ci\.yml ci: CI Status Check does not need docker-validate/,
    );
  });

  it('catches a dispatch input no job reads, and a job reading a missing input', () => {
    const errors = errorsAfter((w) => {
      w['ci.yml'].on.workflow_dispatch.inputs.unused = {
        type: 'boolean',
        default: true,
      };
      w['ci.yml'].jobs['e2e-tests'].if += ' && inputs.typo';
    });
    assertCaught(
      errors,
      /ci\.yml: dispatch input "unused" is not read by any job/,
    );
    assertCaught(errors, /ci\.yml e2e-tests: reads inputs\.typo/);
  });

  it('catches a daily restore-drill schedule', () => {
    assertCaught(
      errorsAfter((w) => {
        w['weekly-restore-drill.yml'].on.schedule = [{ cron: '0 3 * * *' }];
      }),
      /weekly-restore-drill\.yml: restore drill cron "0 3 \* \* \*" runs daily/,
    );
  });

  it('catches an action pinned by tag instead of SHA', () => {
    assertCaught(
      errorsAfter((w) => {
        w['ci.yml'].jobs['unit-tests'].steps[0].uses = 'actions/checkout@v7';
      }),
      /ci\.yml unit-tests: "actions\/checkout@v7" is not pinned to a full commit SHA/,
    );
  });
});
