import { CallerContext } from '../../../../../shared/application/caller/caller-context';

export interface UpdateUserCommand {
  id: number;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string | null;
  callerContext?: CallerContext | null;
}
