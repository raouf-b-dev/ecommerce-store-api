import { CallerContext } from '../../../../../shared/application/caller/caller-context';

export interface RemoveCartItemCommand {
  cartId?: number;
  productId: number;
  callerContext?: CallerContext | null;
}
