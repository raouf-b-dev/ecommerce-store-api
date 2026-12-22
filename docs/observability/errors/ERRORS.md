# Error Tracking

Unexpected server errors go to [Sentry](https://sentry.io) as grouped events, next to the logs, metrics and traces described in [ARCHITECTURE.md](../ARCHITECTURE.md). It is off unless a deployment sets `SENTRY_DSN`.

## What is reported

- Every request that ends with a 5xx status, from `GlobalExceptionFilter` ([`src/filters/global-exception.filter.ts`](../../../src/filters/global-exception.filter.ts)). Validation errors, 4xx `HttpException`s and rule violations are not reported.
- Uncaught exceptions and unhandled promise rejections in the process. The process still exits with code 1 once the event is sent, as it does without Sentry.

Each event carries the stack, the method, the path without its query string and the status code. Every data collection switch is off (`NO_PERSONAL_DATA` in [`error-tracking.ts`](../../../src/infrastructure/error-tracking/error-tracking.ts)): no headers, cookies, bodies, query strings, local variables or user data, and `beforeSend` strips any request data an integration adds.

Sentry runs without performance tracing and without its own OpenTelemetry setup: [`tracing.ts`](../../../src/infrastructure/tracing/tracing.ts) owns the tracer provider, and Sentry must not register a competing one.

## Configuration

| Variable             | Default                                 | Notes                                                        |
| :------------------- | :-------------------------------------- | :----------------------------------------------------------- |
| `SENTRY_DSN`         | empty                                   | Empty means off. Set it in the deployment's env, not in git. |
| `SENTRY_ENVIRONMENT` | `NODE_ENV`                              | For example `production` or `demo`.                          |
| `SENTRY_RELEASE`     | `ecommerce-store-api@<package version>` | Set to the image tag or commit when deploying builds.        |

Local development and tests leave `SENTRY_DSN` empty, so nothing is sent.

## Adding error tracking to another service

1. Add the SDK for the runtime and start it before the framework, only when a DSN is set.
2. Turn every data collection switch off and keep tracing with the existing OpenTelemetry setup.
3. Report only failures the client did not cause (5xx), with method, path and status as tags.
4. Document the variables in `.env.example` with empty values and validate them with the rest of the env.
