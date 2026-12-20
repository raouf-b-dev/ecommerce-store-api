import { CallerContext } from '../../../../../shared/application/caller/caller-context';
import { PaymentMethodType } from '../../../../../shared/kernel/value-objects/payment-method';

export interface CreatePaymentIntentCommand {
  orderId: number;
  amount: number;
  currency: string;
  paymentMethod: PaymentMethodType;
  userId: number;
  metadata?: Record<string, string>;
  callerContext?: CallerContext | null;
}
