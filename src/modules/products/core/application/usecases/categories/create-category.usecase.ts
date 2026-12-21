import { ErrorKind } from '../../../../../../shared/kernel/exceptions/error-kind';
import { Injectable } from '@nestjs/common';
import { UseCase } from '../../../../../../shared/application/usecases/base.usecase';
import { isFailure, Result } from '../../../../../../shared/kernel/result';
import { UseCaseError } from '../../../../../../shared/kernel/exceptions/usecase.error';
import { ErrorFactory } from '../../../../../../shared/kernel/exceptions/error.factory';
import { Category } from '../../../domain/entities/category';
import { CategoryRepository } from '../../../domain/repositories/category-repository';
import { CreateCategoryCommand } from '../../commands/create-category.command';
import {
  CategoryResult,
  toCategoryResult,
} from '../../queries/results/category.result';

@Injectable()
export class CreateCategoryUseCase extends UseCase<
  CreateCategoryCommand,
  CategoryResult,
  UseCaseError
> {
  constructor(private readonly categoryRepository: CategoryRepository) {
    super();
  }

  async execute(
    command: CreateCategoryCommand,
  ): Promise<Result<CategoryResult, UseCaseError>> {
    try {
      const category = Category.create({
        name: command.name,
        slug: command.slug,
        description: command.description,
      });

      const nameExists = await this.categoryRepository.existsByName(
        category.name,
      );
      if (isFailure(nameExists)) {
        return ErrorFactory.UseCaseError(
          'Failed to validate category name uniqueness',
          { cause: nameExists.error },
        );
      }
      if (nameExists.value) {
        return ErrorFactory.UseCaseError(
          `Category with name ${category.name} already exists`,
          { kind: ErrorKind.CONFLICT },
        );
      }

      const slugExists = await this.categoryRepository.existsBySlug(
        category.slug,
      );
      if (isFailure(slugExists)) {
        return ErrorFactory.UseCaseError(
          'Failed to validate category slug uniqueness',
          { cause: slugExists.error },
        );
      }
      if (slugExists.value) {
        return ErrorFactory.UseCaseError(
          `Category with slug ${category.slug} already exists`,
          { kind: ErrorKind.CONFLICT },
        );
      }

      const saveResult = await this.categoryRepository.save(category);
      if (isFailure(saveResult)) {
        return ErrorFactory.UseCaseError('Failed to create category', {
          cause: saveResult.error,
        });
      }

      return Result.success(toCategoryResult(saveResult.value));
    } catch (error) {
      if (error instanceof Error) {
        return ErrorFactory.UseCaseError(error.message);
      }
      return ErrorFactory.UseCaseError('Failed to create category');
    }
  }
}
