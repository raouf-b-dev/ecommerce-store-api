#!/usr/bin/env node
/**
 * The agent's check before a push. Scope is the worktree plus the commits on
 * this branch since develop, or since the epic branch it was cut from.
 * Steps run two at a time, and every step runs, also after a failure.
 * Pass: one line. Fail: the errors of each failed step, nothing else.
 * `--dry-run` prints the plan. `npm run verify` runs once, before the merge.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { finish, listRepoChanges } from '@raouf-b-dev/agent-kit/output';
import { runSteps, stepReport } from '@raouf-b-dev/agent-kit/steps';
import { selectVitestCommands } from './agent-plan.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bases = ['origin/develop', 'develop', 'origin/epic/*', 'epic/*'];

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();

async function main() {
  const { files, base } = listRepoChanges(root, bases);
  const existing = files.filter((file) => fs.existsSync(path.join(root, file)));
  const plan = selectVitestCommands(files, existing, 'api');
  const steps = plan.commands.map(([label, command]) => ({ label, command }));
  if (files.some((file) => /^scripts\/agent-/.test(file))) {
    steps.push({ label: 'agent-check tests', command: 'node --test scripts/agent-check.spec.mjs' });
  }
  const scope = `${files.length} file(s) changed since ${base}${plan.wide ? ', wide diff' : ''}`;
  if (steps.length === 0) finish(0, [`check:agent: skipped (${scope}; nothing to run)`]);
  if (process.argv.includes('--dry-run')) {
    finish(0, [`check:agent: plan (${scope})`, ...steps.map((step) => `$ ${step.label}: ${step.command}`)]);
  }

  const start = performance.now();
  const results = await runSteps(steps, { cwd: root });
  const report = stepReport('check:agent', scope, results, performance.now() - start);
  finish(report.code, [...report.lines]);
}
