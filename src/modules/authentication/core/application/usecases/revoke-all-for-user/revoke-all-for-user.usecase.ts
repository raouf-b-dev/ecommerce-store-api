import { Injectable } from '@nestjs/common';
import { UseCaseError } from '../../../../../../shared/kernel/exceptions/usecase.error';
import { UseCase } from '../../../../../../shared/application/usecases/base.usecase';
import { Result } from '../../../../../../shared/kernel/result';
import { SessionTokenRepository } from '../../../domain/repositories/session-token.repository';

@Injectable()
export class RevokeAllForUserUsecase implements UseCase<
  number,
  void,
  UseCaseError
> {
  constructor(
    private readonly sessionTokenRepository: SessionTokenRepository,
  ) {}
  async execute(userId: number): Promise<Result<void, UseCaseError>> {
    const revokeResult =
      await this.sessionTokenRepository.revokeAllForUser(userId);
    return revokeResult;
  }
}
