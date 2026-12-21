import { ErrorKind } from '../../../../../../shared/kernel/exceptions/error-kind';
import { Injectable, Logger } from '@nestjs/common';
import { UseCase } from '../../../../../../shared/application/usecases/base.usecase';
import { Result, isFailure } from '../../../../../../shared/kernel/result';
import { ErrorFactory } from '../../../../../../shared/kernel/exceptions/error.factory';
import { UseCaseError } from '../../../../../../shared/kernel/exceptions/usecase.error';
import { ProductRepository } from '../../../domain/repositories/product-repository';

@Injectable()
export class ActivateProductUseCase extends UseCase<
  number,
  void,
  UseCaseError
> {
  private readonly logger = new Logger(ActivateProductUseCase.name);

  constructor(private readonly productRepository: ProductRepository) {
    super();
  }

  async execute(productId: number): Promise<Result<void, UseCaseError>> {
    const productResult =
      await this.productRepository.findByIdForUpdate(productId);

    if (isFailure(productResult)) {
      return ErrorFactory.UseCaseError(productResult.error.message, {
        kind: ErrorKind.NOT_FOUND,
      });
    }

    const { entity: product, expectedVersion } = productResult.value;

    if (product.categoryId == null) {
      return ErrorFactory.UseCaseError(
        'Cannot activate a product without a category',
        { kind: ErrorKind.INVALID },
      );
    }

    const activateResult = product.activate();
    if (activateResult.isFailure) {
      return activateResult;
    }

    const saveResult = await this.productRepository.save(
      product,
      expectedVersion,
    );
    if (isFailure(saveResult)) {
      return saveResult;
    }

    this.logger.log(`Product ${productId} activated.`);

    return Result.success(undefined);
  }
}
