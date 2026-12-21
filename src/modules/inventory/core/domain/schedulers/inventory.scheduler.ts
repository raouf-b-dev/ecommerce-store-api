import { Result } from 'src/shared/kernel/result';
import { InfrastructureError } from 'src/shared/kernel/exceptions/infrastructure-error';

export abstract class InventoryScheduler {
  abstract scheduleReconciliationJob(): Promise<
    Result<{ jobId: string }, InfrastructureError>
  >;
  abstract scheduleSweeperJob(): Promise<
    Result<{ jobId: string }, InfrastructureError>
  >;
}
