import { Result } from '../../../../../shared/kernel/result';
import { InfrastructureError } from '../../../../../shared/kernel/exceptions/infrastructure-error';

export interface StockCheckResult {
  isAvailable: boolean;
  availableQuantity: number;
  requestedQuantity: number;
}

export interface CartInventoryGateway {
  checkStock(
    productId: number,
    quantity: number,
  ): Promise<Result<StockCheckResult, InfrastructureError>>;
}
