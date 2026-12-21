import { ErrorKind } from '../../../../../../shared/kernel/exceptions/error-kind';

import { ErrorFactory } from '../../../../../../shared/kernel/exceptions/error.factory';
import { CustomerPiiPolicy } from '../../../../../../shared/kernel/policies/customer-pii.policy';
import { Injectable } from '@nestjs/common';
import { UseCase } from '../../../../../../shared/application/usecases/base.usecase';
import { Result } from '../../../../../../shared/kernel/result';
import { UseCaseError } from '../../../../../../shared/kernel/exceptions/usecase.error';
import { PaginatedQueryResult } from '../../../../../../shared/application/results/paginated-query-result';
import { CallerContext } from '../../../../../../shared/application/caller/caller-context';
import {
  PAYMENT_ACCESS_PERMISSIONS,
  OwnedResourceAccessPolicy,
} from '../../../../../../shared/application/caller/owned-resource-access.policy';
import { PaymentQueryService } from '../../ports/payment-query.service';
import { ListPaymentsQuery } from '../../queries/list-payments.query';
import { PaymentListItemDTO } from '../../queries/results/payment-list-item.result';

export interface ListPaymentsInput {
  query: ListPaymentsQuery;
  callerContext: CallerContext;
}

@Injectable()
export class ListPaymentsUseCase implements UseCase<
  ListPaymentsInput,
  PaginatedQueryResult<PaymentListItemDTO>,
  UseCaseError
> {
  constructor(private readonly paymentQueryService: PaymentQueryService) {}

  async execute(
    input: ListPaymentsInput,
  ): Promise<Result<PaginatedQueryResult<PaymentListItemDTO>, UseCaseError>> {
    const { query, callerContext } = input;
    const targetUserId = query.requestedUserId ?? query.userId;

    const scope = OwnedResourceAccessPolicy.resolveListScope(
      callerContext,
      PAYMENT_ACCESS_PERMISSIONS,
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
        'Filtering payments by customer contact data requires view_customer_pii',
        { kind: ErrorKind.FORBIDDEN },
      );
    }

    const filteredQuery: ListPaymentsQuery = {
      ...query,
      authorizedUserId: scope.userId,
    };

    const result = await this.paymentQueryService.list(filteredQuery);
    if (result.isFailure) {
      return result;
    }

    return Result.success({
      ...result.value,
      items: result.value.items.map((item) =>
        CustomerPiiPolicy.present(item, callerContext),
      ),
    });
  }
}
