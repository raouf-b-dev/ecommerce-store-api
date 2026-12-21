import { Result } from '../../../../shared/kernel/result';
import { InfrastructureError } from 'src/shared/kernel/exceptions/infrastructure-error';
import {
  CartInventoryGateway,
  StockCheckResult,
} from '../../core/application/ports/inventory.gateway';

export class MockCartInventoryGateway implements CartInventoryGateway {
  checkStock = jest.fn<
    Promise<Result<StockCheckResult, InfrastructureError>>,
    [number, number]
  >();

  mockSuccessfulCheckStock(result: StockCheckResult): void {
    this.checkStock.mockResolvedValue(Result.success(result));
  }

  mockCheckStockError(error: InfrastructureError): void {
    this.checkStock.mockResolvedValue(Result.failure(error));
  }

  reset(): void {
    jest.clearAllMocks();
  }

  verifyNoUnexpectedCalls(): void {
    expect(this.checkStock).not.toHaveBeenCalled();
  }
}
