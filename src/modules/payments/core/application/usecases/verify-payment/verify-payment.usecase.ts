import { Injectable } from '@nestjs/common';
import { UseCase } from '../../../../../../shared/application/usecases/base.usecase';
import { Result, isFailure } from '../../../../../../shared/kernel/result';
import { UseCaseError } from '../../../../../../shared/kernel/exceptions/usecase.error';
import { PaymentRepository } from '../../../domain/repositories/payment.repository';
import { IPayment } from '../../../domain/interfaces/payment.interface';
import { ErrorKind } from '../../../../../../shared/kernel/exceptions/error-kind';
import { CallerContext } from '../../../../../../shared/application/caller/caller-context';
import {
  PAYMENT_ACCESS_PERMISSIONS,
  OwnedResourceAccessPolicy,
} from '../../../../../../shared/application/caller/owned-resource-access.policy';
import { paymentNotFoundError } from '../../services/payment-not-found';

export interface VerifyPaymentInput {
  paymentId: number;
  callerContext: CallerContext;
}

@Injectable()
export class VerifyPaymentUseCase extends UseCase<
  VerifyPaymentInput,
  IPayment,
  UseCaseError
> {
  constructor(private readonly paymentRepository: PaymentRepository) {
    super();
  }

  async execute(
    input: VerifyPaymentInput,
  ): Promise<Result<IPayment, UseCaseError>> {
    const { paymentId, callerContext } = input;
    const result = await this.paymentRepository.findById(paymentId);

    if (isFailure(result)) {
      if (result.error.kind === ErrorKind.NOT_FOUND) {
        return paymentNotFoundError(paymentId);
      }
      return result;
    }

    const payment = result.value;
    if (!payment) {
      return paymentNotFoundError(paymentId);
    }

    if (
      !OwnedResourceAccessPolicy.canViewResource(
        callerContext,
        payment.userId,
        PAYMENT_ACCESS_PERMISSIONS,
      )
    ) {
      return paymentNotFoundError(paymentId);
    }

    return Result.success(payment.toPrimitives());
  }
}
