import { ApplicationLifecyclePort } from '../../shared/application/ports/application-lifecycle.port';

export class MockApplicationLifecycle implements ApplicationLifecyclePort {
  isShuttingDown = false;
}
