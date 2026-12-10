import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { createAppValidationPipe } from './common/pipes/app-validation.pipe';
import type { AppEnvironment } from './config/env.validation';

/**
 * Applies global middleware, prefixing, validation, exception handling,
 * CORS, and Swagger documentation to a NestJS application instance.
 */
export function configureApp(app: INestApplication): {
  port: number;
  apiPrefix: string;
  swaggerPath: string;
} {
  const configService = app.get(ConfigService<AppEnvironment, true>);
  const port = configService.get('PORT', { infer: true });
  const apiPrefix = configService.get('API_PREFIX', { infer: true });
  const corsOriginRaw = configService.get('CORS_ORIGIN', { infer: true });
  const corsOrigins = corsOriginRaw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.setGlobalPrefix(apiPrefix);
  app.enableCors({
    origin: corsOrigins.length === 1 ? corsOrigins[0] : corsOrigins,
    credentials: true,
  });

  app.useGlobalPipes(createAppValidationPipe());
  app.useGlobalFilters(new AllExceptionsFilter());

  const swaggerPath = 'api/docs';
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Cadence API')
    .setDescription('Agile Sprint & Engineering Task Management Suite API')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup(swaggerPath, app, document);

  return { port, apiPrefix, swaggerPath };
}
