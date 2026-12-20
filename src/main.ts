import { NestFactory, Reflector } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { Logger, ValidationPipe, VersioningType } from '@nestjs/common';
import { EnvConfigService } from './config/env-config.service';
import { SwaggerModule } from '@nestjs/swagger';
import { buildSwaggerDocumentConfig } from './infrastructure/swagger/swagger-document.config';
import { ResultInterceptor } from './interceptors/result.interceptor';
import { SanitizeInterceptor } from './interceptors/sanitize.interceptor';
import { RedisIoAdapter } from './infrastructure/websocket/adapters/redis-io.adapter';
import { GlobalExceptionFilter } from './filters/global-exception.filter';
import {
  captureUnexpectedError,
  initErrorTracking,
  readErrorTrackingSettings,
} from './infrastructure/error-tracking/error-tracking';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { WinstonLoggerService } from './infrastructure/logging/winston-logger.service';
import { DEFAULT_API_VERSION } from './infrastructure/http/api-version';
import { parseTrustProxy } from './infrastructure/http/parse-trust-proxy';
import {
  DEMO_MEDIA_DIR,
  serveDemoMedia,
} from './infrastructure/http/serve-demo-media';
import { ApplicationLifecyclePort } from './shared-kernel/domain/interfaces/application-lifecycle.port';
import {
  DEMO_MEDIA_ROUTE,
  DEMO_MEDIA_VERSION,
} from './modules/products/core/application/seed/demo-media';

async function bootstrap() {
  // Before Nest starts, so bootstrap failures reach the tracker too. Off without SENTRY_DSN.
  initErrorTracking(readErrorTrackingSettings(process.env));

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
    rawBody: true,
  });

  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: DEFAULT_API_VERSION,
  });

  const winstonLogger = app.get(WinstonLoggerService);
  app.useLogger(winstonLogger);

  app.use(helmet());
  app.use(cookieParser());

  serveDemoMedia(app, {
    rootDir: DEMO_MEDIA_DIR,
    route: DEMO_MEDIA_ROUTE,
    version: DEMO_MEDIA_VERSION,
  });

  const reflector = app.get(Reflector);
  app.useGlobalInterceptors(
    new SanitizeInterceptor(reflector),
    new ResultInterceptor(),
  );
  app.useGlobalFilters(new GlobalExceptionFilter(captureUnexpectedError));

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.enableShutdownHooks();

  const configService = app.get(EnvConfigService);
  const nodeEnv = configService.node.env;

  app.set('trust proxy', parseTrustProxy(configService.http.trustProxy));

  const redisIoAdapter = new RedisIoAdapter(app);
  await redisIoAdapter.connectToRedis();
  app.useWebSocketAdapter(redisIoAdapter);

  app.enableCors({
    origin: configService.cors.allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  });

  if (configService.swaggerEnabled) {
    const document = SwaggerModule.createDocument(
      app,
      buildSwaggerDocumentConfig(),
    );
    SwaggerModule.setup('api/docs', app, document);

    Logger.log(
      `📖 Swagger docs available at http://localhost:${configService.node.port}/api/docs`,
      'Bootstrap',
    );
  }

  const port = process.env.DEBUG_PORT
    ? parseInt(process.env.DEBUG_PORT, 10)
    : configService.node.port;

  try {
    await app.listen(port);

    const lifecycle = app.get(ApplicationLifecyclePort);
    if (!lifecycle.isShuttingDown) {
      Logger.log(
        `🚀 Server is running on port ${port} in ${nodeEnv} mode`,
        'Bootstrap',
      );
    }
  } catch (error: any) {
    if (error.code === 'EADDRINUSE') {
      Logger.error(
        `Port ${port} is already in use. Another process (or container) is ` +
          `already listening on this port. Stop the other process or change ` +
          `the PORT environment variable, then try again.`,
        'Bootstrap',
      );
      process.exit(1);
    }
    throw error;
  }
}
void bootstrap();
