import * as Sentry from '@sentry/node';
import type { ErrorEvent, ExhaustiveDataCollection } from '@sentry/node';
import type {
  UnexpectedErrorContext,
  UnexpectedErrorReporter,
} from '../../filters/unexpected-error-reporter';
import { getAppVersion } from '../../shared/helpers/lang/app-version';

/**
 * Error tracking with Sentry, off unless `SENTRY_DSN` is set.
 *
 * Only errors are sent: no performance tracing (OpenTelemetry already owns
 * traces, see `infrastructure/tracing`), no request bodies, headers, cookies
 * query strings, local variables or user data (`NO_PERSONAL_DATA`).
 */
export interface ErrorTrackingSettings {
  readonly dsn: string;
  readonly environment: string;
  readonly release: string;
}

/** Every collection switch off: an error event carries the stack and the tags we set. */
export const NO_PERSONAL_DATA = {
  userInfo: false,
  cookies: false,
  httpHeaders: { request: false, response: false },
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
  frameContextLines: 5,
} satisfies ExhaustiveDataCollection;

/** Returns null when error tracking is off (no DSN), which is the local default. */
export function readErrorTrackingSettings(
  env: NodeJS.ProcessEnv,
): ErrorTrackingSettings | null {
  const dsn = env.SENTRY_DSN?.trim() ?? '';
  if (dsn.length === 0) return null;
  return {
    dsn,
    environment:
      nonEmpty(env.SENTRY_ENVIRONMENT) ??
      nonEmpty(env.NODE_ENV) ??
      'development',
    release:
      nonEmpty(env.SENTRY_RELEASE) ?? `ecommerce-store-api@${getAppVersion()}`,
  };
}

/** Starts the Sentry client. Returns false and does nothing without settings. */
export function initErrorTracking(
  settings: ErrorTrackingSettings | null,
): boolean {
  if (settings === null) return false;
  Sentry.init({
    dsn: settings.dsn,
    environment: settings.environment,
    release: settings.release,
    dataCollection: NO_PERSONAL_DATA,
    // tracing.ts owns the OpenTelemetry tracer provider; Sentry must not
    // register a competing one or patch modules at load time.
    enableOpenTelemetrySetup: false,
    enableRuntimeChannelInjection: false,
    // Keep only the integrations that read errors and process context.
    defaultIntegrations: false,
    integrations: [
      Sentry.eventFiltersIntegration(),
      Sentry.functionToStringIntegration(),
      Sentry.linkedErrorsIntegration(),
      Sentry.dedupeIntegration(),
      Sentry.nodeContextIntegration(),
      Sentry.contextLinesIntegration(),
      Sentry.onUncaughtExceptionIntegration(),
      // The default only warns, which would keep a process alive that Node ends.
      Sentry.onUnhandledRejectionIntegration({ mode: 'strict' }),
    ],
    // Dropped-event counts are not errors; keep the SDK from sending them.
    sendClientReports: false,
    beforeSend: stripRequestData,
  });
  return true;
}

/** Reporter for `GlobalExceptionFilter`; a no-op while Sentry is not started. */
export const captureUnexpectedError: UnexpectedErrorReporter = (
  error: unknown,
  context: UnexpectedErrorContext,
) => {
  if (!Sentry.isInitialized()) return;
  Sentry.withScope((scope) => {
    scope.setTag('http.method', context.method);
    scope.setTag('http.status_code', String(context.statusCode));
    scope.setContext('request', {
      method: context.method,
      path: context.path,
    });
    Sentry.captureException(error);
  });
};

/** Drops anything a request could carry about a user, even if an integration adds it later. */
export function stripRequestData(event: ErrorEvent): ErrorEvent {
  if (event.request === undefined) return event;
  const { method, url } = event.request;
  return {
    ...event,
    request: {
      method,
      url: url === undefined ? undefined : url.split('?')[0],
    },
  };
}

function nonEmpty(value: string | undefined): string | undefined {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : undefined;
}
