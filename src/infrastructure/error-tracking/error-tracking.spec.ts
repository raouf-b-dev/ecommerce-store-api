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
