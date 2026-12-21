import { Result } from '../../../../../shared/kernel/result';
import { InfrastructureError } from '../../../../../shared/kernel/exceptions/infrastructure-error';
import { UseCaseError } from '../../../../../shared/kernel/exceptions/usecase.error';
import { CallerContext } from '../../../../../shared/application/caller/caller-context';

export interface CheckoutCartItem {
  productId: number;
  productName: string;
  imageUrl: string | null;
  sku: string | null;
  price: number;
  quantity: number;
  currency: string;
}

export interface CheckoutCartInfo {
  id: number | null;
  userId: number;
  items: CheckoutCartItem[];
}

export abstract class CartGateway {
  abstract validateCart(
    cartId: number,
  ): Promise<Result<CheckoutCartInfo, InfrastructureError>>;
  abstract validateCartForCheckout(input: {
    cartId: number;
    callerContext: CallerContext | null;
  }): Promise<Result<CheckoutCartInfo, UseCaseError>>;
  abstract getCart(
    userId: number,
  ): Promise<Result<CheckoutCartInfo, InfrastructureError>>;
  abstract clearCart(
    cartId: number,
  ): Promise<Result<void, InfrastructureError>>;
}
