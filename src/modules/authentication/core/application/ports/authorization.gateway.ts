import { Result } from '../../../../../shared/kernel/result';
import { InfrastructureError } from '../../../../../shared/kernel/exceptions/infrastructure-error';

export interface RoleRecord {
  id: number;
  code: string;
  permissions: string[];
}

export abstract class AuthorizationGateway {
  abstract assignRole(
    userId: number,
    roleCode: string,
  ): Promise<Result<void, InfrastructureError>>;
  abstract assignDefaultRole(
    userId: number,
  ): Promise<Result<void, InfrastructureError>>;
  abstract findRoleByUserId(
    userId: number,
  ): Promise<Result<RoleRecord | null, InfrastructureError>>;
}
