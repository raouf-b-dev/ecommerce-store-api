import { Injectable } from '@nestjs/common';
import { UseCase } from '../../../../../../shared/application/usecases/base.usecase';
import { Result } from '../../../../../../shared/kernel/result';
import { UseCaseError } from '../../../../../../shared/kernel/exceptions/usecase.error';
import { ErrorFactory } from '../../../../../../shared/kernel/exceptions/error.factory';
import { ReservationRepository } from '../../../domain/repositories/reservation.repository';
import { Reservation } from '../../../domain/entities/reservation';

@Injectable()
export class GetOrderReservationsUseCase implements UseCase<
  number,
  Reservation[],
  UseCaseError
> {
  constructor(private readonly reservationRepository: ReservationRepository) {}

  async execute(orderId: number): Promise<Result<Reservation[], UseCaseError>> {
    const result = await this.reservationRepository.findAllByOrderId(orderId);
    if (result.isFailure) {
      return ErrorFactory.UseCaseError('Failed to fetch reservations', {
        cause: result.error,
      });
    }
    return Result.success(result.value);
  }
}
