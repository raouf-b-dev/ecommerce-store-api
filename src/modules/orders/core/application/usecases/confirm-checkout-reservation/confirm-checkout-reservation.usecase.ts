import { Injectable } from '@nestjs/common';
import { ErrorFactory } from '../../../../../../shared/kernel/exceptions/error.factory';
import { UseCaseError } from '../../../../../../shared/kernel/exceptions/usecase.error';
import { UseCase } from '../../../../../../shared/application/usecases/base.usecase';
import { Result, isFailure } from '../../../../../../shared/kernel/result';
import { InventoryReservationGateway } from '../../ports/inventory-reservation.gateway';

@Injectable()
export class ConfirmCheckoutReservationUseCase implements UseCase<
  number,
  void,
  UseCaseError
> {
  constructor(private readonly inventoryGateway: InventoryReservationGateway) {}

  async execute(reservationId: number): Promise<Result<void, UseCaseError>> {
    const result =
      await this.inventoryGateway.confirmReservation(reservationId);

    if (isFailure(result)) {
      return ErrorFactory.UseCaseError(
        'Failed to confirm checkout reservation',
        { cause: result.error },
      );
    }

    return Result.success(undefined);
  }
}
