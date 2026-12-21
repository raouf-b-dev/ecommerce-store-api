import { CallerContext } from '../../../../../shared/application/caller/caller-context';

export interface ClearCartCommand {
  cartId?: number;
  callerContext?: CallerContext | null;
}
