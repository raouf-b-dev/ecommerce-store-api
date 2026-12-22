import { Result } from '../../../../../shared/kernel/result';
import { RepositoryError } from '../../../../../shared/kernel/exceptions/repository.error';
import { Credential } from '../entities/credential';

export abstract class CredentialRepository {
  abstract save(
    credential: Credential,
  ): Promise<Result<Credential, RepositoryError>>;
  abstract findByUserId(
    userId: number,
  ): Promise<Result<Credential | null, RepositoryError>>;
  abstract update(
    credential: Credential,
  ): Promise<Result<void, RepositoryError>>;
  abstract deleteByUserId(
    userId: number,
  ): Promise<Result<void, RepositoryError>>;
}
