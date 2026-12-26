// Repo-specific planning for check:agent. The runner and the generic output
// helpers (failureExcerpt, runQuiet, listRepoChanges, ...) come from the agent kit.
import { quoteArg } from '@raouf-b-dev/agent-kit/output';

export const WIDE = 30;

export function selectVitestCommands(allFiles, existing, kind) {
  const code = existing.filter(isUnitSource);
  const specs = existing.filter(isVitestSpec);
  const generated = existing.filter(isGenerated);
  const wide = code.length + specs.length > WIDE;
  const toolingOnly = allFiles.length > 0 && allFiles.every((file) => isDoc(file) || isTooling(file));
  const commands = [];

  if (wide) {
    // Past this size "related" is nearly everything, so run the whole suite once.
    commands.push(['unit tests (all)', 'npm test -- --reporter=minimal']);
    commands.push(['typecheck', 'npm run typecheck']);
    commands.push(['lint', kind === 'api' ? 'npm run lint:check' : 'npm run lint']);
    if (kind === 'api') commands.push(['format', 'npm run format:check']);
  } else if (!toolingOnly && (code.length > 0 || specs.length > 0)) {
    const lintTargets = [...code, ...specs];
    if (lintTargets.length > 0) {
      commands.push(['eslint', `npx eslint --max-warnings 0 ${lintTargets.map(quoteArg).join(' ')}`]);
    }
    if (kind === 'api') {
      const formatTargets = existing.filter(isFormatFile);
      if (formatTargets.length > 0) {
        commands.push(['format', `npx prettier --check ${formatTargets.map(quoteArg).join(' ')}`]);
      }
    }
    if (code.length > 0) {
      commands.push(['typecheck', 'npm run typecheck']);
      commands.push([
        'vitest related',
        `npx vitest related --run --reporter=minimal --passWithNoTests ${code.map(quoteArg).join(' ')}`,
      ]);
    } else {
      commands.push(['vitest', `npx vitest run --reporter=minimal ${specs.map(quoteArg).join(' ')}`]);
    }
  } else if (generated.length > 0 && code.length === 0 && specs.length === 0) {
    commands.push(['typecheck', 'npm run typecheck']);
  }

  if (kind === 'api' && allFiles.some(needsArch)) {
    commands.push(['test:arch', 'npm run test:arch -- --silent --forceExit']);
  }

  const scriptSpecs = existing.filter((file) => /^scripts\/.+\.spec\.js$/.test(file));
  if (kind === 'api' && scriptSpecs.length > 0) {
    commands.push(['script tests', `node --test ${scriptSpecs.map(quoteArg).join(' ')}`]);
  }

  // The lint script already covers prose on a wide diff.
  if (!wide && existing.length > 0) commands.push(['ascii-prose', 'node scripts/lint-ascii-prose.cjs']);

  return { commands, wide, code, specs, toolingOnly };
}

export function needsWebBuild(files) {
  return files.some(
    (file) =>
      file === 'next.config.ts' ||
      file.startsWith('src/app/') ||
      /\/(layout|page|template|default|metadata)\.(ts|tsx)$/.test(file),
  );
}

export function isDoc(file) {
  if (
    file === 'AGENTS.md' ||
    file === 'CLAUDE.md' ||
    file === 'README.md' ||
    file === 'CONTRIBUTING.md' ||
    file === 'CHANGELOG.md' ||
    file === 'SECURITY.md' ||
    file === 'LICENSE' ||
    file === 'AUTHORS' ||
    file === 'CODE_OF_CONDUCT.md' ||
    file === 'CITATION.cff'
  ) {
    return true;
  }
  if (file.startsWith('docs/') || file.startsWith('.agents/')) return true;
  if (file.endsWith('.md')) return true;
  if (file === '.cursorignore' || file === '.cursorindexingignore' || file === '.gitignore' || file === '.prettierignore') {
    return true;
  }
  return false;
}

export function isTooling(file) {
  if (file === 'package.json' || file === 'package-lock.json') return true;
  if (/^scripts\/agent-[\w.-]+\.mjs$/.test(file)) return true;
  if (/^(vitest|vite|eslint|prettier|tsconfig|playwright|nest-cli).*\.(mts|ts|js|mjs|cjs|json)$/.test(file)) {
    return true;
  }
  return false;
}

function isGenerated(file) {
  return file.includes('/api/generated/');
}

function isSpec(file) {
  return /\.(spec|test)\.(ts|tsx|js|mjs)$/.test(file);
}

function isVitestSpec(file) {
  return /^src\/.+\.(spec|test)\.(ts|tsx)$/.test(file);
}

function isUnitSource(file) {
  if (isSpec(file) || isDoc(file) || isTooling(file) || isGenerated(file)) return false;
  return /^src\/.+\.(ts|tsx)$/.test(file);
}

function isFormatFile(file) {
  return /^(src|test)\/.+\.(ts|tsx|js|json|md)$/.test(file);
}

function needsArch(file) {
  if (isDoc(file)) return false;
  return file.startsWith('test/architecture/') || /(^|\/)(core|domain|ports|adapters)\//.test(file);
}
