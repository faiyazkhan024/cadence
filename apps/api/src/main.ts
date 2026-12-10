import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();

  const { port, apiPrefix, swaggerPath } = configureApp(app);
  await app.listen(port);

  const logger = new Logger('Bootstrap');
  logger.log(`Cadence API listening on http://localhost:${port}/${apiPrefix}`);
  logger.log(`Swagger docs available at http://localhost:${port}/${swaggerPath}`);
}

void bootstrap();
