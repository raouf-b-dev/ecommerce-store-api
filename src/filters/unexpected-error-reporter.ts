/** Where a request failed, for an error tracker. Never carries the body, headers or query. */
export interface UnexpectedErrorContext {
  readonly method: string;
  /** Request path with the query string removed (see `logSafePath`). */
  readonly path: string;
  readonly statusCode: number;
}

/**
 * Reports an error that ended a request with a 5xx status. The default does
 * nothing; `main.ts` passes the error tracker's reporter when one is set up.
 */
export type UnexpectedErrorReporter = (
  error: unknown,
  context: UnexpectedErrorContext,
) => void;

export const UNEXPECTED_ERROR_REPORTER = Symbol('UNEXPECTED_ERROR_REPORTER');

export const ignoreUnexpectedError: UnexpectedErrorReporter = () => undefined;
