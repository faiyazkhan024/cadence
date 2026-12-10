import type { ApiErrorDetail, ApiErrorResponse } from '@cadence/shared-types';
import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

interface ExceptionPayload {
  message?: string | string[];
  error?: string;
  details?: ApiErrorDetail[];
}

/**
 * Global exception filter that normalizes all HTTP and unhandled errors
 * into the shared `ApiErrorResponse` contract.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const statusCode =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    const { error, message, details } = this.extractErrorDetails(exception, statusCode);
    const path = request.originalUrl || request.url;

    if (statusCode >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `${request.method} ${path} -> ${statusCode}: ${message}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    const body: ApiErrorResponse = {
      success: false,
      statusCode,
      error,
      message,
      ...(details && details.length > 0 ? { details } : {}),
      path,
      timestamp: new Date().toISOString(),
    };

    response.status(statusCode).json(body);
  }

  private extractErrorDetails(
    exception: unknown,
    statusCode: number,
  ): { error: string; message: string; details?: ApiErrorDetail[] } {
    const defaultErrorName = HttpStatus[statusCode] ?? 'Internal Server Error';

    if (!(exception instanceof HttpException)) {
      return {
        error: defaultErrorName,
        message: 'Internal server error',
      };
    }

    const rawResponse = exception.getResponse();
    if (typeof rawResponse === 'string') {
      return {
        error: exception.name.replace(/Exception$/, '') || defaultErrorName,
        message: rawResponse,
      };
    }

    const payload = rawResponse as ExceptionPayload;
    const errorName =
      payload.error ?? (exception.name.replace(/Exception$/, '') || defaultErrorName);

    if (Array.isArray(payload.details)) {
      const message = typeof payload.message === 'string' ? payload.message : 'Validation failed';
      return { error: errorName, message, details: payload.details };
    }

    if (Array.isArray(payload.message)) {
      return {
        error: errorName,
        message: 'Validation failed',
        details: payload.message.map((entry) => ({ message: entry })),
      };
    }

    return {
      error: errorName,
      message: payload.message ?? exception.message,
    };
  }
}
