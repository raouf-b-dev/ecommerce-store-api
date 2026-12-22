import { Injectable } from '@nestjs/common';
import { ErrorFactory } from '../../../../../../shared/kernel/exceptions/error.factory';
import { UseCaseError } from '../../../../../../shared/kernel/exceptions/usecase.error';
import { UseCase } from '../../../../../../shared/application/usecases/base.usecase';
import { Result, isFailure } from '../../../../../../shared/kernel/result';
import { InventoryReservationGateway } from '../../ports/inventory-reservation.gateway';
import { DomainEventPublisher } from '../../../../../../shared/application/ports/domain-event-publisher.port';

@Injectable()
export class ReleaseCheckoutStockUseCase implements UseCase<
  number,
  void,
  UseCaseError
> {
  constructor(
    private readonly inventoryGateway: InventoryReservationGateway,
    private readonly domainEventPublisher: DomainEventPublisher,
  ) {}

  async execute(reservationId: number): Promise<Result<void, UseCaseError>> {
    const result = await this.inventoryGateway.releaseStock(reservationId);

    if (isFailure(result)) {
      return ErrorFactory.UseCaseError('Failed to release checkout stock', {
        cause: result.error,
      });
    }

    this.domainEventPublisher.publish('checkout.saga.compensation', {
      step: 'release-stock',
      reservationId,
    });

    return Result.success(undefined);
  }
}
