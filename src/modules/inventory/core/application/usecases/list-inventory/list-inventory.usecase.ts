import { Injectable } from '@nestjs/common';
import { UseCase } from '../../../../../../shared/application/usecases/base.usecase';
import { Result } from '../../../../../../shared/kernel/result';
import { UseCaseError } from '../../../../../../shared/kernel/exceptions/usecase.error';
import { PaginatedQueryResult } from '../../../../../../shared/application/results/paginated-query-result';
import { InventoryQueryService } from '../../ports/inventory-query.service';
import { ListInventoryQuery } from '../../queries/list-inventory.query';
import { InventoryListItemDTO } from '../../queries/results/inventory-list-item.result';

@Injectable()
export class ListInventoryUseCase implements UseCase<
  ListInventoryQuery,
  PaginatedQueryResult<InventoryListItemDTO>,
  UseCaseError
> {
  constructor(private readonly inventoryQueryService: InventoryQueryService) {}

  async execute(
    query: ListInventoryQuery,
  ): Promise<Result<PaginatedQueryResult<InventoryListItemDTO>, UseCaseError>> {
    const result = await this.inventoryQueryService.list(query);
    if (result.isFailure) {
      return result;
    }
    return Result.success(result.value);
  }
}
