import * as fs from 'fs';
import * as path from 'path';

export interface SourceFile {
  /** Repo-relative POSIX path, for example `src/shared/kernel/result.ts`. */
  readonly path: string;
  readonly content: string;
}

export interface BoundaryViolation {
  readonly file: string;
  readonly rule: string;
  readonly detail: string;
}

export const REPO_ROOT = path.join(__dirname, '../../..');

export const KERNEL_ROOT = 'src/shared/kernel/';
export const SHARED_APPLICATION_ROOT = 'src/shared/application/';

/**
 * The removed folder name, built at runtime so this file never names it as a
 * literal import path.
 */
export const LEGACY_SHARED_KERNEL = ['shared', 'kernel'].join('-');
export const LEGACY_SHARED_KERNEL_ROOT = `src/${LEGACY_SHARED_KERNEL}/`;

const KERNEL_FORBIDDEN_PACKAGES: readonly RegExp[] = [
  /^@nestjs\//,
  /^typeorm(\/|$)/,
  /^express(\/|$)/,
];

const KERNEL_FORBIDDEN_TARGETS: readonly string[] = [
  'src/modules/',
  'src/infrastructure/',
  'src/shared/application/',
  'src/shared/helpers/',
];

const APPLICATION_FORBIDDEN_TARGETS: readonly string[] = [
  'src/modules/',
  'src/infrastructure/',
];

/** Folder names that hold application concepts and never belong in the kernel. */
export const KERNEL_FORBIDDEN_FOLDERS: readonly string[] = [
  'ports',
  'stores',
  'usecases',
  'handlers',
  'caller',
  'results',
];

const SPECIFIER_PATTERNS: readonly RegExp[] = [
  /\bfrom\s+['"]([^'"]+)['"]/g,
  /\bimport\s+['"]([^'"]+)['"]/g,
  /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
];

export function importSpecifiers(content: string): string[] {
  const specifiers: string[] = [];
  for (const pattern of SPECIFIER_PATTERNS) {
    for (const match of content.matchAll(pattern)) {
      specifiers.push(match[1]);
    }
  }
  return specifiers;
}

/**
 * Resolves a specifier to a repo-relative path when it points inside the repo
 * (relative or `src/` absolute). Package imports come back unchanged.
 */
export function resolveSpecifier(fromFile: string, specifier: string): string {
  if (specifier.startsWith('.')) {
    return path.posix.normalize(
      path.posix.join(path.posix.dirname(fromFile), specifier),
    );
  }
  return specifier;
}

function isSpecFile(filePath: string): boolean {
  return /\.(spec|test)\.ts$/.test(filePath);
}

function targetsAny(target: string, roots: readonly string[]): string | null {
  for (const root of roots) {
    const bare = root.slice(0, -1);
    if (target === bare || target.startsWith(root)) return bare;
  }
  return null;
}

function stripComments(content: string): string {
  return content.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
}

/**
 * Production files under `src/shared/kernel` stay pure domain: no framework,
 * persistence, transport or env access, no imports from modules,
 * infrastructure, shared application contracts or helpers, and no
 * application-shaped subfolders. Specs may use test helpers.
 */
export function kernelPurityViolations(
  files: readonly SourceFile[],
): BoundaryViolation[] {
  const violations: BoundaryViolation[] = [];

  for (const file of files) {
    if (!file.path.startsWith(KERNEL_ROOT)) continue;

    const folders = file.path.slice(KERNEL_ROOT.length).split('/').slice(0, -1);
    for (const folder of folders) {
      if (KERNEL_FORBIDDEN_FOLDERS.includes(folder)) {
        violations.push({
          file: file.path,
          rule: 'kernel-folder',
          detail: `application-shaped folder "${folder}/" inside the kernel`,
        });
      }
    }

    if (isSpecFile(file.path)) continue;

    const code = stripComments(file.content);
    if (/\bprocess\.env\b/.test(code)) {
      violations.push({
        file: file.path,
        rule: 'kernel-env',
        detail: 'reads process.env',
      });
    }

    for (const specifier of importSpecifiers(code)) {
      if (
        KERNEL_FORBIDDEN_PACKAGES.some((pattern) => pattern.test(specifier))
      ) {
        violations.push({
          file: file.path,
          rule: 'kernel-package',
          detail: `imports framework package "${specifier}"`,
        });
        continue;
      }
      const target = resolveSpecifier(file.path, specifier);
      const hit = targetsAny(target, KERNEL_FORBIDDEN_TARGETS);
      if (hit) {
        violations.push({
          file: file.path,
          rule: 'kernel-import',
          detail: `imports ${hit} via "${specifier}"`,
        });
      }
    }
  }

  return violations;
}

/**
 * Shared application contracts may build on the kernel but never reach into a
 * bounded context or an infrastructure implementation.
 */
export function sharedApplicationViolations(
  files: readonly SourceFile[],
): BoundaryViolation[] {
  const violations: BoundaryViolation[] = [];

  for (const file of files) {
    if (!file.path.startsWith(SHARED_APPLICATION_ROOT)) continue;
    if (isSpecFile(file.path)) continue;

    for (const specifier of importSpecifiers(stripComments(file.content))) {
      const target = resolveSpecifier(file.path, specifier);
      const hit = targetsAny(target, APPLICATION_FORBIDDEN_TARGETS);
      if (hit) {
        violations.push({
          file: file.path,
          rule: 'application-import',
          detail: `imports ${hit} via "${specifier}"`,
        });
      }
    }
  }

  return violations;
}

/** The old mixed folder stays gone: no files under it and no imports of it. */
export function legacyKernelViolations(
  files: readonly SourceFile[],
): BoundaryViolation[] {
  const violations: BoundaryViolation[] = [];

  for (const file of files) {
    if (file.path.startsWith(LEGACY_SHARED_KERNEL_ROOT)) {
      violations.push({
        file: file.path,
        rule: 'legacy-file',
        detail: `file exists under ${LEGACY_SHARED_KERNEL_ROOT}`,
      });
    }

    for (const specifier of importSpecifiers(stripComments(file.content))) {
      const target = resolveSpecifier(file.path, specifier);
      if (
        target.includes(`/${LEGACY_SHARED_KERNEL}/`) ||
        target.startsWith(`${LEGACY_SHARED_KERNEL}/`) ||
        target.endsWith(`/${LEGACY_SHARED_KERNEL}`)
      ) {
        violations.push({
          file: file.path,
          rule: 'legacy-import',
          detail: `imports the removed folder via "${specifier}"`,
        });
      }
    }
  }

  return violations;
}

/** Reads every `.ts` file under the given repo-relative roots. */
export function readSourceFiles(roots: readonly string[]): SourceFile[] {
  const files: SourceFile[] = [];

  const walk = (absoluteDir: string): void => {
    if (!fs.existsSync(absoluteDir)) return;
    for (const entry of fs.readdirSync(absoluteDir, { withFileTypes: true })) {
      if (entry.name === 'node_modules') continue;
      const absolutePath = path.join(absoluteDir, entry.name);
      if (entry.isDirectory()) {
        walk(absolutePath);
        continue;
      }
      if (!entry.name.endsWith('.ts')) continue;
      files.push({
        path: path.relative(REPO_ROOT, absolutePath).split(path.sep).join('/'),
        content: fs.readFileSync(absolutePath, 'utf8'),
      });
    }
  };

  for (const root of roots) walk(path.join(REPO_ROOT, root));
  return files;
}

export function formatViolations(
  violations: readonly BoundaryViolation[],
): string[] {
  return violations.map((v) => `${v.file} [${v.rule}] ${v.detail}`);
}
