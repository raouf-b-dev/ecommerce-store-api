import { ErrorCode } from '../../../../../shared/kernel/exceptions/error-code';
import { ErrorFactory } from '../../../../../shared/kernel/exceptions/error.factory';
import { ErrorKind } from '../../../../../shared/kernel/exceptions/error-kind';
import { UseCaseError } from '../../../../../shared/kernel/exceptions/usecase.error';
import { Result } from '../../../../../shared/kernel/result';

/** Shared not-found UseCaseError for GET and cancel (same body, no existence oracle). */
export function orderNotFoundError(
  orderId: number,
): Result<never, UseCaseError> {
  return ErrorFactory.UseCaseError(`Order with id ${orderId} not found`, {
    kind: ErrorKind.NOT_FOUND,
    code: ErrorCode.ORDER_NOT_FOUND,
  });
}
