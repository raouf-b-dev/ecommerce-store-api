import { vi } from 'vitest';
import * as Sentry from '@sentry/node';
import type { ErrorEvent } from '@sentry/node';
import {
  NO_PERSONAL_DATA,
  captureUnexpectedError,
  initErrorTracking,
  readErrorTrackingSettings,
  stripRequestData,
} from './error-tracking';

describe('error tracking', () => {
  describe('readErrorTrackingSettings', () => {
    it('is off without a DSN, so local runs send nothing', () => {
      expect(readErrorTrackingSettings({})).toBeNull();
      expect(readErrorTrackingSettings({ SENTRY_DSN: '   ' })).toBeNull();
    });

    it('falls back to NODE_ENV and the package version', () => {
      const settings = readErrorTrackingSettings({
        SENTRY_DSN: 'https://key@example.invalid/1',
        NODE_ENV: 'staging',
      });

      expect(settings).toEqual({
        dsn: 'https://key@example.invalid/1',
        environment: 'staging',
        release: expect.stringMatching(/^ecommerce-store-api@\d+\.\d+\.\d+/),
      });
    });

    it('prefers explicit environment and release values', () => {
      const settings = readErrorTrackingSettings({
        SENTRY_DSN: 'https://key@example.invalid/1',
        SENTRY_ENVIRONMENT: 'demo',
        SENTRY_RELEASE: 'api@abc123',
        NODE_ENV: 'production',
      });

      expect(settings?.environment).toBe('demo');
      expect(settings?.release).toBe('api@abc123');
    });
  });

  it('does not start a client without settings', () => {
    expect(initErrorTracking(null)).toBe(false);
  });

  describe('with a DSN', () => {
    afterEach(async () => {
      await Sentry.close(0);
      vi.restoreAllMocks();
    });

    it('starts errors-only, with no OpenTelemetry provider and no personal data', () => {
      const started = initErrorTracking({
        dsn: 'https://key@o1.ingest.example.invalid/1',
        environment: 'test',
        release: 'ecommerce-store-api@0.0.0-test',
      });

      const options = Sentry.getClient()?.getOptions();
      expect(started).toBe(true);
      expect(options).toMatchObject({
        environment: 'test',
        release: 'ecommerce-store-api@0.0.0-test',
        enableOpenTelemetrySetup: false,
        dataCollection: NO_PERSONAL_DATA,
      });
      expect(options?.tracesSampleRate).toBeUndefined();
      expect(
        options?.integrations.map((integration) => integration.name),
      ).not.toContain('Http');
    });

    it('still ends the process on an unhandled rejection, as Node does without Sentry', async () => {
      const exit = vi
        .spyOn(process, 'exit')
        .mockImplementation(vi.fn<typeof process.exit>());
      vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const before = process.listeners('unhandledRejection');
      initErrorTracking({
        dsn: 'https://key@o1.ingest.example.invalid/1',
        environment: 'test',
        release: 'ecommerce-store-api@0.0.0-test',
      });
      Sentry.getGlobalScope().addEventProcessor((event) =>
        event.exception?.values?.[0]?.value === 'lost' ? null : event,
      );
      const added = process
        .listeners('unhandledRejection')
        .filter((listener) => !before.includes(listener));

      expect(added).toHaveLength(1);
      added[0]?.(new Error('lost'), Promise.resolve());

      await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(1));
    });

    it('reports an unexpected error with the method, path and status only', async () => {
      initErrorTracking({
        dsn: 'https://key@o1.ingest.example.invalid/1',
        environment: 'test',
        release: 'ecommerce-store-api@0.0.0-test',
      });
      const sent: Sentry.Event[] = [];
      Sentry.getGlobalScope().addEventProcessor((event) => {
        sent.push(event);
        return null;
      });

      captureUnexpectedError(new Error('database down'), {
        method: 'POST',
        path: '/orders',
        statusCode: 503,
      });

      await vi.waitFor(() => expect(sent).toHaveLength(1));
      expect(sent[0]?.tags).toMatchObject({
        'http.method': 'POST',
        'http.status_code': '503',
      });
      expect(sent[0]?.contexts?.request).toEqual({
        method: 'POST',
        path: '/orders',
      });
      expect(sent[0]?.exception?.values?.[0]?.value).toBe('database down');
    });
  });

  it('reports nothing and does not throw while the client is not started', () => {
    expect(() =>
      captureUnexpectedError(new Error('boom'), {
        method: 'GET',
        path: '/orders',
        statusCode: 500,
      }),
    ).not.toThrow();
  });

  it('turns every personal data switch off', () => {
    expect(NO_PERSONAL_DATA).toMatchObject({
      userInfo: false,
      cookies: false,
      httpHeaders: { request: false, response: false },
      httpBodies: [],
      urlQueryParams: false,
      stackFrameVariables: false,
    });
  });

  describe('stripRequestData', () => {
    it('keeps only the method and the path of a request', () => {
      const event: ErrorEvent = {
        type: undefined,
        request: {
          method: 'POST',
          url: 'https://api.example.invalid/v1/auth/login?email=a@b.c',
          headers: { authorization: 'Bearer secret', cookie: 'sid=1' },
          cookies: { sid: '1' },
          data: { password: 'hunter2' },
          query_string: 'email=a@b.c',
        },
      };

      expect(stripRequestData(event).request).toEqual({
        method: 'POST',
        url: 'https://api.example.invalid/v1/auth/login',
      });
    });

    it('leaves events without a request untouched', () => {
      const event: ErrorEvent = { type: undefined, message: 'boom' };

      expect(stripRequestData(event)).toBe(event);
    });
  });
});
