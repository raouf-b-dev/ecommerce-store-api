import { CallerContext } from '../../../../../shared/application/caller/caller-context';

export interface CancelOrderCommand {
  orderId: number;
  reason?: string;
  isSagaCompensation?: boolean;
  callerContext: CallerContext;
}
