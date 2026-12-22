import { CallerContext } from '../../../../../shared/application/caller/caller-context';

export interface UpdateCartItemCommand {
  cartId: number;
  itemId: number;
  quantity: number;
  callerContext: CallerContext | null;
}
