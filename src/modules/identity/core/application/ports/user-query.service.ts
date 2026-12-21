import { ListUsersQuery } from '../queries/list-users.query';
import { UserListItemDTO } from '../queries/results/user-list-item.result';
import { UserDetailDTO } from '../queries/results/user-detail.result';
import { PaginatedQueryResult } from '../../../../../shared/application/results/paginated-query-result';
import { Result } from '../../../../../shared/kernel/result';
import { QueryError } from '../../../../../shared/kernel/exceptions/query.error';

export abstract class UserQueryService {
  abstract list(
    query: ListUsersQuery,
  ): Promise<Result<PaginatedQueryResult<UserListItemDTO>, QueryError>>;

  abstract getById(
    id: number,
    authorizedUserId?: number,
  ): Promise<Result<UserDetailDTO | null, QueryError>>;
}
