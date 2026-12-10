import type { ApiErrorDetail } from '@cadence/shared-types';
import { BadRequestException, ValidationError, ValidationPipe } from '@nestjs/common';

function flattenValidationErrors(errors: ValidationError[], parentPath = ''): ApiErrorDetail[] {
  const details: ApiErrorDetail[] = [];

  for (const error of errors) {
    const fieldPath = parentPath ? `${parentPath}.${error.property}` : error.property;

    if (error.constraints) {
      for (const [code, message] of Object.entries(error.constraints)) {
        details.push({
          field: fieldPath,
          message,
          code,
        });
      }
    }

    if (error.children && error.children.length > 0) {
      details.push(...flattenValidationErrors(error.children, fieldPath));
    }
  }

  return details;
}

/**
 * Builds the global NestJS `ValidationPipe` configured to emit structured
 * field-level errors compatible with frontend form error mapping.
 */
export function createAppValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    transformOptions: {
      enableImplicitConversion: true,
    },
    exceptionFactory: (errors: ValidationError[]) => {
      const details = flattenValidationErrors(errors);
      return new BadRequestException({
        statusCode: 400,
        error: 'Bad Request',
        message: 'Validation failed',
        details,
      });
    },
  });
}
