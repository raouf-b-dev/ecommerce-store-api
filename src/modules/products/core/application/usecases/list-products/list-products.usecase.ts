import { Injectable } from '@nestjs/common';
import { UseCase } from '../../../../../../shared/application/usecases/base.usecase';
import { Result } from '../../../../../../shared/kernel/result';
import { UseCaseError } from '../../../../../../shared/kernel/exceptions/usecase.error';
import { PaginatedQueryResult } from '../../../../../../shared/application/results/paginated-query-result';
import { CallerContext } from '../../../../../../shared/application/caller/caller-context';
import { CatalogVisibilityPolicy } from '../../../domain/policies/catalog-visibility.policy';
import { ProductQueryService } from '../../ports/product-query.service';
import { ListProductsQuery } from '../../queries/list-products.query';
import { ProductListItemDTO } from '../../queries/results/product-list-item.result';

@Injectable()
export class ListProductsUseCase implements UseCase<
  ListProductsQuery | undefined,
  PaginatedQueryResult<ProductListItemDTO>,
  UseCaseError
> {
  constructor(private readonly productQueryService: ProductQueryService) {}

  async execute(
    query: ListProductsQuery = {},
    caller: CallerContext | null = null,
  ): Promise<Result<PaginatedQueryResult<ProductListItemDTO>, UseCaseError>> {
    const scopedQuery = CatalogVisibilityPolicy.constrainListFilter(
      query,
      caller,
    );
    const result = await this.productQueryService.list(scopedQuery);
    if (result.isFailure) {
      return result;
    }
    return Result.success(result.value);
  }
}
