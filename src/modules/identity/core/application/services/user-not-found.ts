import { ErrorCode } from '../../../../../shared/kernel/exceptions/error-code';
import { ErrorFactory } from '../../../../../shared/kernel/exceptions/error.factory';
import { ErrorKind } from '../../../../../shared/kernel/exceptions/error-kind';
import { UseCaseError } from '../../../../../shared/kernel/exceptions/usecase.error';
import { Result } from '../../../../../shared/kernel/result';

export function userNotFoundError(userId: number): Result<never, UseCaseError> {
  return ErrorFactory.UseCaseError(`User with id ${userId} not found`, {
    kind: ErrorKind.NOT_FOUND,
    code: ErrorCode.USER_NOT_FOUND,
  });
}
