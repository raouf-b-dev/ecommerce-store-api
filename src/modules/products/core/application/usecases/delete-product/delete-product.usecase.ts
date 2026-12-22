import { Injectable } from '@nestjs/common';
import { ProductRepository } from '../../../domain/repositories/product-repository';
import { UseCase } from '../../../../../../shared/application/usecases/base.usecase';
import { isFailure, Result } from '../../../../../../shared/kernel/result';
import { UseCaseError } from '../../../../../../shared/kernel/exceptions/usecase.error';
@Injectable()
export class DeleteProductUseCase extends UseCase<number, void, UseCaseError> {
  constructor(private readonly productRepository: ProductRepository) {
    super();
  }

  async execute(id: number): Promise<Result<void, UseCaseError>> {
    const productResult = await this.productRepository.deleteById(id);

    if (isFailure(productResult)) {
      return productResult;
    }

    return Result.success(productResult.value);
  }
}
