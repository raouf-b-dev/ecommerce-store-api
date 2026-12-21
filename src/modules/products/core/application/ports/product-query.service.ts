import { ListProductsQuery } from '../queries/list-products.query';
import { ProductListItemDTO } from '../queries/results/product-list-item.result';
import { ProductDetailDTO } from '../queries/results/product-detail.result';
import { PaginatedQueryResult } from '../../../../../shared/application/results/paginated-query-result';
import { Result } from '../../../../../shared/kernel/result';
import { QueryError } from '../../../../../shared/kernel/exceptions/query.error';

export abstract class ProductQueryService {
  abstract list(
    query: ListProductsQuery,
  ): Promise<Result<PaginatedQueryResult<ProductListItemDTO>, QueryError>>;

  abstract getById(
    id: number,
  ): Promise<Result<ProductDetailDTO | null, QueryError>>;

  abstract getBySlug(
    slug: string,
  ): Promise<Result<ProductDetailDTO | null, QueryError>>;
}
