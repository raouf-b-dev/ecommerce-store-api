import { ErrorKind } from '../../../../../../../shared/kernel/exceptions/error-kind';
import { ErrorCode } from '../../../../../../../shared/kernel/exceptions/error-code';
// src/modules/customers/application/usecases/get-customer/get-customer.usecase.ts
import { Injectable } from '@nestjs/common';
import { UseCase } from '../../../../../../../shared/application/usecases/base.usecase';
import { isFailure, Result } from '../../../../../../../shared/kernel/result';
import { UseCaseError } from '../../../../../../../shared/kernel/exceptions/usecase.error';
import { ErrorFactory } from '../../../../../../../shared/kernel/exceptions/error.factory';
import { UserRepository } from 'src/modules/identity/core/domain/repositories/user.repository';
import { IUser } from 'src/modules/identity/core/domain/interfaces/user.interface';
import { normalizeEmail } from 'src/modules/identity/core/domain/value-objects/email';

import { CallerContext } from '../../../../../../../shared/application/caller/caller-context';

import {
  USER_ACCESS_PERMISSIONS,
  OwnedResourceAccessPolicy,
} from '../../../../../../../shared/application/caller/owned-resource-access.policy';

export interface GetUserByEmailInput {
  email: string;
  callerContext: CallerContext;
}

@Injectable()
export class GetUserByEmailUseCase extends UseCase<
  GetUserByEmailInput,
  IUser,
  UseCaseError
> {
  constructor(private readonly userRepository: UserRepository) {
    super();
  }

  async execute(
    input: GetUserByEmailInput,
  ): Promise<Result<IUser, UseCaseError>> {
    const { email, callerContext } = input;
    const normalizedEmail = normalizeEmail(email);

    const userResult = await this.userRepository.findByEmail(normalizedEmail);

    if (isFailure(userResult)) return userResult;

    const user = userResult.value;
    if (!user) {
      return ErrorFactory.UseCaseError('User with the given email not found', {
        kind: ErrorKind.NOT_FOUND,
        code: ErrorCode.USER_NOT_FOUND,
      });
    }

    if (
      !OwnedResourceAccessPolicy.canViewResource(
        callerContext,
        user.id,
        USER_ACCESS_PERMISSIONS,
      )
    ) {
      return ErrorFactory.UseCaseError(
        'Access denied: You do not have permission to view this profile',
        { kind: ErrorKind.FORBIDDEN },
      );
    }

    return Result.success<IUser>(user);
  }
}
