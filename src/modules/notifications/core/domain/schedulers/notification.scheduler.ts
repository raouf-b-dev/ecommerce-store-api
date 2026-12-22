import { Result } from 'src/shared/kernel/result';
import { InfrastructureError } from 'src/shared/kernel/exceptions/infrastructure-error';
import { Notification } from '../entities/notification';

export abstract class NotificationScheduler {
  abstract scheduleNotification(
    notification: Notification,
  ): Promise<Result<{ jobId: string }, InfrastructureError>>;
}
