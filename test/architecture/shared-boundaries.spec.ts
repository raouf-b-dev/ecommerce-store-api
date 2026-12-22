import * as fs from 'fs';
import * as path from 'path';
import {
  formatViolations,
  KERNEL_FORBIDDEN_FOLDERS,
  kernelPurityViolations,
  legacyKernelViolations,
  LEGACY_SHARED_KERNEL,
  LEGACY_SHARED_KERNEL_ROOT,
  readSourceFiles,
  REPO_ROOT,
  sharedApplicationViolations,
  SourceFile,
} from './support/shared-boundaries';

const LEGACY = LEGACY_SHARED_KERNEL;

function file(filePath: string, content: string): SourceFile {
  return { path: filePath, content };
}

describe('Shared kernel and shared application boundaries', () => {
  const sourceFiles = readSourceFiles(['src', 'test', 'scripts']);

  describe('on the real source tree', () => {
    it('keeps src/shared/kernel pure domain', () => {
      expect(formatViolations(kernelPurityViolations(sourceFiles))).toEqual([]);
    });

    it('lets src/shared/application use the kernel but not modules or infrastructure', () => {
      expect(
        formatViolations(sharedApplicationViolations(sourceFiles)),
      ).toEqual([]);
    });

    it(`keeps ${LEGACY_SHARED_KERNEL_ROOT} removed from disk and from imports`, () => {
      expect(fs.existsSync(path.join(REPO_ROOT, 'src', LEGACY))).toBe(false);
      expect(formatViolations(legacyKernelViolations(sourceFiles))).toEqual([]);
    });

    it('finds the shared folders it guards', () => {
      const scanned = (root: string): number =>
        sourceFiles.filter((f) => f.path.startsWith(root)).length;
      expect(scanned('src/shared/kernel/')).toBeGreaterThan(0);
      expect(scanned('src/shared/application/')).toBeGreaterThan(0);
    });
  });

  describe('negative fixtures: kernel purity', () => {
    const cases: ReadonlyArray<readonly [string, string, string]> = [
      [
        'NestJS',
        `import { Injectable } from '@nestjs/common';`,
        'kernel-package',
      ],
      ['TypeORM', `import { Column } from 'typeorm';`, 'kernel-package'],
      ['Express', `import type { Request } from 'express';`, 'kernel-package'],
      ['process.env', `export const port = process.env.PORT;`, 'kernel-env'],
      [
        'a module',
        `import { Order } from 'src/modules/orders/core/domain/entities/order';`,
        'kernel-import',
      ],
      [
        'infrastructure (relative)',
        `import { RedisService } from '../../../infrastructure/redis/redis.service';`,
        'kernel-import',
      ],
      [
        'shared application',
        `import { UseCase } from '../../application/usecases/base.usecase';`,
        'kernel-import',
      ],
      [
        'shared helpers',
        `import { toError } from 'src/shared/helpers/lang/error.utils';`,
        'kernel-import',
      ],
    ];

    it.each(cases)(
      'flags a kernel file that imports %s',
      (_label, line, rule) => {
        const violations = kernelPurityViolations([
          file('src/shared/kernel/value-objects/sample.ts', `${line}\n`),
        ]);
        expect(violations.map((v) => v.rule)).toEqual([rule]);
      },
    );

    it.each(KERNEL_FORBIDDEN_FOLDERS)(
      'flags an application-shaped "%s/" folder inside the kernel',
      (folder) => {
        const violations = kernelPurityViolations([
          file(`src/shared/kernel/${folder}/sample.ts`, 'export {};\n'),
        ]);
        expect(violations.map((v) => v.rule)).toEqual(['kernel-folder']);
      },
    );

    it('allows kernel-internal imports and lets specs use test helpers', () => {
      const violations = kernelPurityViolations([
        file(
          'src/shared/kernel/value-objects/money.ts',
          `import { Result } from '../result';\nimport { ErrorFactory } from 'src/shared/kernel/exceptions/error.factory';\n`,
        ),
        file(
          'src/shared/kernel/value-objects/money.spec.ts',
          `import { ResultAssertionHelper } from '../../../testing';\n`,
        ),
      ]);
      expect(violations).toEqual([]);
    });

    it('ignores forbidden names that only appear in comments', () => {
      const violations = kernelPurityViolations([
        file(
          'src/shared/kernel/result.ts',
          `// reads process.env elsewhere\n/* import x from 'express'; */\nexport {};\n`,
        ),
      ]);
      expect(violations).toEqual([]);
    });
  });

  describe('negative fixtures: shared application', () => {
    it('flags shared application code that imports a module', () => {
      const violations = sharedApplicationViolations([
        file(
          'src/shared/application/caller/sample.ts',
          `import { Role } from '../../../modules/authorization/core/domain/role';\n`,
        ),
      ]);
      expect(violations.map((v) => v.rule)).toEqual(['application-import']);
    });

    it('flags shared application code that imports infrastructure', () => {
      const violations = sharedApplicationViolations([
        file(
          'src/shared/application/ports/sample.ts',
          `import { CacheService } from 'src/infrastructure/redis/cache/cache.service';\n`,
        ),
      ]);
      expect(violations.map((v) => v.rule)).toEqual(['application-import']);
    });

    it('allows shared application code to import the kernel', () => {
      const violations = sharedApplicationViolations([
        file(
          'src/shared/application/usecases/base.usecase.ts',
          `import { Result } from '../../kernel/result';\n`,
        ),
      ]);
      expect(violations).toEqual([]);
    });
  });

  describe('negative fixtures: removed shared kernel folder', () => {
    it('flags a file recreated under the removed folder', () => {
      const violations = legacyKernelViolations([
        file(`src/${LEGACY}/domain/result.ts`, 'export {};\n'),
      ]);
      expect(violations.map((v) => v.rule)).toEqual(['legacy-file']);
    });

    it.each([
      ['an absolute import', `src/${LEGACY}/domain/result`],
      ['a relative import', `../../${LEGACY}/domain/result`],
      ['a dynamic import', `src/${LEGACY}/helpers/lang/duration`],
    ])('flags %s of the removed folder', (label, specifier) => {
      const statement =
        label === 'a dynamic import'
          ? `void import('${specifier}');`
          : `import { x } from '${specifier}';`;
      const violations = legacyKernelViolations([
        file('src/modules/orders/core/application/sample.ts', `${statement}\n`),
      ]);
      expect(violations.map((v) => v.rule)).toEqual(['legacy-import']);
    });
  });
});
