import { ErrorKind } from '../shared-kernel/domain/exceptions/error-kind';
import { Test, TestingModule } from '@nestjs/testing';
import { GlobalExceptionFilter } from './global-exception.filter';
import {
  ArgumentsHost,
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Logger,
  MethodNotAllowedException,
  NotFoundException,
  PayloadTooLargeException,
  UnauthorizedException,
} from '@nestjs/common';
import { AppError } from '../shared-kernel/domain/exceptions/app.error';
import { ErrorCode } from '../shared-kernel/domain/exceptions/error-code';
import { OptimisticLockVersionMismatchError } from 'typeorm';
import { createMockArgumentsHost } from '../testing';
import type { UnexpectedErrorReporter } from './unexpected-error-reporter';

class TestAppError extends AppError {
  constructor(message: string) {
    super(message, {
      kind: ErrorKind.RULE_VIOLATION,
      code: ErrorCode.DOMAIN_ERROR,
      retryable: false,
    });
  }
}

describe('GlobalExceptionFilter', () => {
  let filter: GlobalExceptionFilter;
  let mockArgumentsHost: jest.Mocked<ArgumentsHost>;
  let mockResponse: any;
  let mockRequest: any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [GlobalExceptionFilter],
    }).compile();

    filter = module.get<GlobalExceptionFilter>(GlobalExceptionFilter);

    // Mock Express Request
    mockRequest = {
      method: 'GET',
      url: '/test-route',
    };

    // Mock Express Response
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };

    // Mock ArgumentsHost
    mockArgumentsHost = createMockArgumentsHost(mockRequest, mockResponse);

    // Spy on logger to prevent console spam during tests
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.clearAllMocks();
    delete process.env.NODE_ENV;
  });

  it('should be defined', () => {
    expect(filter).toBeDefined();
  });

  it('should handle BadRequestException (class-validator errors)', () => {
    const exception = new BadRequestException({
      message: ['name should not be empty', 'email must be an email'],
      error: 'Bad Request',
      statusCode: 400,
    });

    filter.catch(exception, mockArgumentsHost);

    expect(mockResponse.status).toHaveBeenCalledWith(400);
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: 400,
        message: 'Validation failed',
        errors: ['name should not be empty', 'email must be an email'],
        code: ErrorCode.VALIDATION_FAILED,
      }),
    );
    expect(mockResponse.json.mock.calls[0][0]).toHaveProperty('timestamp');
  });

  it('should expose machine-readable code in production for HttpException', () => {
    process.env.NODE_ENV = 'production';
    const exception = new HttpException(
      {
        statusCode: 403,
        message: 'Password change required before accessing this resource',
        code: 'MUST_CHANGE_PASSWORD',
        error: 'Forbidden',
      },
      403,
    );

    filter.catch(exception, mockArgumentsHost);

    expect(mockResponse.status).toHaveBeenCalledWith(403);
    const jsonResponse = mockResponse.json.mock.calls[0][0];

    expect(jsonResponse).toEqual(
      expect.objectContaining({
        success: false,
        statusCode: 403,
        message: 'Password change required before accessing this resource',
        code: 'MUST_CHANGE_PASSWORD',
      }),
    );
    expect(jsonResponse).not.toHaveProperty('stack');
    expect(jsonResponse).not.toHaveProperty('error');
  });

  it('prefers explicit MUST_CHANGE_PASSWORD over HttpStatus name and Nest error', () => {
    process.env.NODE_ENV = 'production';
    const exception = new HttpException(
      {
        statusCode: 403,
        message: 'Password change required before accessing this resource',
        code: 'MUST_CHANGE_PASSWORD',
        error: 'Forbidden',
      },
      403,
    );

    filter.catch(exception, mockArgumentsHost);

    expect(mockResponse.json.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        code: 'MUST_CHANGE_PASSWORD',
      }),
    );
  });

  it('should handle HttpException with code (e.g., from ResultInterceptor)', () => {
    const exception = new HttpException(
      {
        statusCode: 409,
        message: 'Record already exists',
        code: 'CONFLICT_ERROR',
        error: 'CONFLICT_ERROR',
      },
      409,
    );

    filter.catch(exception, mockArgumentsHost);

    expect(mockResponse.status).toHaveBeenCalledWith(409);
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: 409,
        message: 'Record already exists',
        code: 'CONFLICT_ERROR',
      }),
    );
  });

  it('returns UNAUTHORIZED for a 401 guard UnauthorizedException', () => {
    const exception = new UnauthorizedException('Missing authentication token');

    filter.catch(exception, mockArgumentsHost);

    expect(mockResponse.status).toHaveBeenCalledWith(401);
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: 401,
        message: 'Missing authentication token',
        code: ErrorCode.UNAUTHORIZED,
      }),
    );
  });

  it('returns FORBIDDEN for a 403 guard ForbiddenException', () => {
    const exception = new ForbiddenException('Forbidden resource');

    filter.catch(exception, mockArgumentsHost);

    expect(mockResponse.status).toHaveBeenCalledWith(403);
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: 403,
        message: 'Forbidden resource',
        code: ErrorCode.FORBIDDEN,
      }),
    );
  });

  it('returns TOO_MANY_REQUESTS for a string-body 429 HttpException', () => {
    const exception = new HttpException(
      'ThrottlerException: Too Many Requests',
      HttpStatus.TOO_MANY_REQUESTS,
    );

    filter.catch(exception, mockArgumentsHost);

    expect(mockResponse.status).toHaveBeenCalledWith(429);
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: 429,
        message: 'ThrottlerException: Too Many Requests',
        code: ErrorCode.TOO_MANY_REQUESTS,
      }),
    );
  });

  it('returns PAYLOAD_TOO_LARGE for a 413 HttpException', () => {
    const exception = new PayloadTooLargeException();

    filter.catch(exception, mockArgumentsHost);

    expect(mockResponse.status).toHaveBeenCalledWith(413);
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: 413,
        code: 'PAYLOAD_TOO_LARGE',
      }),
    );
  });

  it('returns METHOD_NOT_ALLOWED for a 405 HttpException', () => {
    const exception = new MethodNotAllowedException();

    filter.catch(exception, mockArgumentsHost);

    expect(mockResponse.status).toHaveBeenCalledWith(405);
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: 405,
        code: 'METHOD_NOT_ALLOWED',
      }),
    );
  });

  it('returns NOT_FOUND for an unknown-route NotFoundException', () => {
    const exception = new NotFoundException('Cannot GET /v1/missing');

    filter.catch(exception, mockArgumentsHost);

    expect(mockResponse.status).toHaveBeenCalledWith(404);
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: 404,
        message: 'Cannot GET /v1/missing',
        code: ErrorCode.NOT_FOUND,
      }),
    );
  });

  it('does not log the query string of a 404 URL (no customer email)', () => {
    const url = '/v1/orderz?userEmail=jane%40example.com';
    mockRequest.url = url;
    mockRequest.originalUrl = url;
    const warn = jest.spyOn(Logger.prototype, 'warn');
    const exception = new NotFoundException(`Cannot GET ${url}`);

    filter.catch(exception, mockArgumentsHost);

    expect(mockResponse.status).toHaveBeenCalledWith(404);
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: ErrorCode.NOT_FOUND,
      }),
    );
    const logged = warn.mock.calls.map((c) => String(c[0])).join('\n');
    expect(logged).toContain('/v1/orderz');
    expect(logged).not.toContain('@');
    expect(logged).not.toContain('%40');
    expect(logged).not.toContain('userEmail');
  });

  it('should handle direct AppError escapes', () => {
    const exception = new TestAppError('A domain error occurred');

    filter.catch(exception, mockArgumentsHost);

    expect(mockResponse.status).toHaveBeenCalledWith(
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: HttpStatus.UNPROCESSABLE_ENTITY,
        message: 'A domain error occurred',
        code: ErrorCode.DOMAIN_ERROR,
      }),
    );
  });

  it('should handle OptimisticLockVersionMismatchError (409 Conflict)', () => {
    const exception = new OptimisticLockVersionMismatchError(
      'ProductEntity',
      1,
      2,
    );

    filter.catch(exception, mockArgumentsHost);

    expect(mockResponse.status).toHaveBeenCalledWith(409);
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: 409,
        message:
          'Resource was modified by another request. Please reload and retry.',
      }),
    );
  });

  describe('Unhandled Generic Errors', () => {
    it('should handle generic Error in development (includes stack and error details)', () => {
      process.env.NODE_ENV = 'development';
      const exception = new TypeError('Cannot read property of undefined');

      filter.catch(exception, mockArgumentsHost);

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      const jsonResponse = mockResponse.json.mock.calls[0][0];

      expect(jsonResponse).toEqual(
        expect.objectContaining({
          success: false,
          statusCode: 500,
          message: 'An unexpected server error occurred.',
          error: 'Cannot read property of undefined',
        }),
      );
      expect(jsonResponse).toHaveProperty('stack');
      expect(Logger.prototype.error).toHaveBeenCalled();
    });

    it('should handle generic Error in production (hides stack and error details)', () => {
      process.env.NODE_ENV = 'production';
      const exception = new TypeError('Cannot read property of undefined');

      filter.catch(exception, mockArgumentsHost);

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      const jsonResponse = mockResponse.json.mock.calls[0][0];

      expect(jsonResponse).toEqual({
        success: false,
        statusCode: 500,
        message: 'An unexpected server error occurred.',
        code: ErrorCode.INTERNAL_ERROR,
        timestamp: expect.any(String),
      });
      expect(jsonResponse).not.toHaveProperty('stack');
      expect(jsonResponse).not.toHaveProperty('error');
      expect(Logger.prototype.error).toHaveBeenCalled();
    });

    it('should handle unknown non-Error objects gracefully', () => {
      process.env.NODE_ENV = 'development';
      const exception = 'Just a raw string thrown';

      filter.catch(exception, mockArgumentsHost);

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          statusCode: 500,
          message: 'An unexpected server error occurred.',
          error: 'An unknown error type was caught.',
        }),
      );
    });
  });

  describe('error tracker reporting', () => {
    let report: jest.MockedFunction<UnexpectedErrorReporter>;
    let reportingFilter: GlobalExceptionFilter;

    beforeEach(() => {
      report = jest.fn();
      reportingFilter = new GlobalExceptionFilter(report);
      jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    });

    it('reports an unexpected error with the method, safe path and status', () => {
      const error = new Error('database down');
      mockRequest.url = '/orders?userEmail=a@b.c';

      reportingFilter.catch(error, mockArgumentsHost);

      expect(report).toHaveBeenCalledWith(error, {
        method: 'GET',
        path: '/orders',
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      });
    });

    it('reports a 5xx HttpException', () => {
      const error = new HttpException('upstream', HttpStatus.BAD_GATEWAY);

      reportingFilter.catch(error, mockArgumentsHost);

      expect(report).toHaveBeenCalledWith(
        error,
        expect.objectContaining({ statusCode: HttpStatus.BAD_GATEWAY }),
      );
    });

    it('does not report client errors', () => {
      reportingFilter.catch(new NotFoundException(), mockArgumentsHost);
      reportingFilter.catch(new TestAppError('rule'), mockArgumentsHost);
      reportingFilter.catch(
        new BadRequestException(['name must be a string']),
        mockArgumentsHost,
      );

      expect(report).not.toHaveBeenCalled();
    });

    it('still answers 500 when the reporter throws', () => {
      report.mockImplementation(() => {
        throw new Error('tracker offline');
      });

      reportingFilter.catch(new Error('boom'), mockArgumentsHost);

      expect(mockResponse.status).toHaveBeenCalledWith(
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    });
  });
});
