import { ErrorKind } from '../../../../../shared/kernel/exceptions/error-kind';
import { DomainError } from '../../../../../shared/kernel/exceptions/domain.error';
import { ErrorFactory } from '../../../../../shared/kernel/exceptions/error.factory';
import { Result } from '../../../../../shared/kernel/result';

/** Shared 409 when an order cannot be cancelled in its current state. */
export function orderCannotBeCancelledError(): Result<never, DomainError> {
  return ErrorFactory.DomainError(
    'Order cannot be cancelled in current state',
    { kind: ErrorKind.CONFLICT },
  );
}
