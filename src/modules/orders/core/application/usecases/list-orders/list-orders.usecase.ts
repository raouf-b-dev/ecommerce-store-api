import { ErrorKind } from '../../../../../../shared/kernel/exceptions/error-kind';
import { Injectable } from '@nestjs/common';
import { UseCase } from '../../../../../../shared/application/usecases/base.usecase';
import { OrderQueryService } from '../../ports/order-query.service';
import { UseCaseError } from '../../../../../../shared/kernel/exceptions/usecase.error';
import { ErrorFactory } from '../../../../../../shared/kernel/exceptions/error.factory';
import { Result } from '../../../../../../shared/kernel/result';
import { ListOrdersQuery } from '../../queries/list-orders.query';
import { OrderListItemDTO } from '../../queries/results/order-list-item.result';
import { PaginatedQueryResult } from '../../../../../../shared/application/results/paginated-query-result';

import { CustomerPiiPolicy } from '../../../../../../shared/kernel/policies/customer-pii.policy';
import { CallerContext } from '../../../../../../shared/application/caller/caller-context';
import {
  ORDER_ACCESS_PERMISSIONS,
  OwnedResourceAccessPolicy,
} from '../../../../../../shared/application/caller/owned-resource-access.policy';

export interface ListOrdersInput {
  query: ListOrdersQuery;
  callerContext: CallerContext;
}

@Injectable()
export class ListOrdersUsecase implements UseCase<
  ListOrdersInput,
  PaginatedQueryResult<OrderListItemDTO>,
  UseCaseError
> {
  constructor(private readonly orderQueryService: OrderQueryService) {}

  async execute(
    input: ListOrdersInput,
  ): Promise<Result<PaginatedQueryResult<OrderListItemDTO>, UseCaseError>> {
    const { query, callerContext } = input;
    const targetUserId = query.requestedUserId ?? query.userId;
    const scope = OwnedResourceAccessPolicy.resolveListScope(
      callerContext,
      ORDER_ACCESS_PERMISSIONS,
      targetUserId,
    );

    if (!scope.allowed) {
      return Result.success({
        items: [],
        total: 0,
        page: query.page || 1,
        limit: query.limit || 10,
        totalPages: 0,
      });
    }

    if (
      !CustomerPiiPolicy.canFilterByContact(callerContext, query, scope.userId)
    ) {
      return ErrorFactory.UseCaseError(
        'Filtering orders by customer contact data requires view_customer_pii',
        { kind: ErrorKind.FORBIDDEN },
      );
    }

    const filteredQuery: ListOrdersQuery = {
      ...query,
      authorizedUserId: scope.userId,
    };

    const ordersResult = await this.orderQueryService.list(filteredQuery);
    if (ordersResult.isFailure) {
      return ErrorFactory.UseCaseError(ordersResult.error.message, {
        cause: ordersResult.error,
      });
    }

    return Result.success({
      ...ordersResult.value,
      items: ordersResult.value.items.map((item) =>
        CustomerPiiPolicy.present(item, callerContext),
      ),
    });
  }
}
