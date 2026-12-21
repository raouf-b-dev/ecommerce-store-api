import { CallerContext } from '../../../../../shared/application/caller/caller-context';

export interface AddCartItemCommand {
  cartId: number;
  productId: number;
  quantity: number;
  callerContext: CallerContext | null;
}
