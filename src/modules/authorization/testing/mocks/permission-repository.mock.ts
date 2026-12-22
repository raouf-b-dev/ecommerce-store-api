import { PermissionRepository } from '../../core/domain/repositories/permission.repository';
import { Result } from '../../../../shared/kernel/result';
import { Permission } from '../../core/domain/entities/permission';
import { RepositoryError } from '../../../../shared/kernel/exceptions/repository.error';

export class MockPermissionRepository implements PermissionRepository {
  findByCode = jest.fn<
    Promise<Result<Permission | null, RepositoryError>>,
    [string]
  >();
  findAll = jest.fn<Promise<Result<Permission[], RepositoryError>>, []>();
  saveMany = jest.fn<
    Promise<Result<Permission[], RepositoryError>>,
    [Permission[]]
  >();
}
