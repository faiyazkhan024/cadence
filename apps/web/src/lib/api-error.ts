import type { ApiErrorDetail, ApiErrorResponse } from '@cadence/shared-types';

export interface ApiClientErrorOptions {
  statusCode: number;
  error: string;
  message: string;
  details?: ApiErrorDetail[];
  path?: string;
  timestamp?: string;
  isNetworkError?: boolean;
}

/**
 * Normalized API error wrapping backend `ApiErrorResponse` payloads and network failures.
 */
export class ApiClientError extends Error {
  readonly statusCode: number;
  readonly error: string;
  readonly details: ApiErrorDetail[];
  readonly path?: string;
  readonly timestamp?: string;
  readonly isNetworkError: boolean;

  constructor(options: ApiClientErrorOptions) {
    super(options.message);
    this.name = 'ApiClientError';
    this.statusCode = options.statusCode;
    this.error = options.error;
    this.details = options.details ?? [];
    this.path = options.path;
    this.timestamp = options.timestamp;
    this.isNetworkError = Boolean(options.isNetworkError);
  }
}

export function isApiClientError(value: unknown): value is ApiClientError {
  return value instanceof ApiClientError;
}

/**
 * Parses a failed HTTP `Response` into `ApiClientError`, handling both JSON `ApiErrorResponse`
 * and non-JSON fallback payloads.
 */
export async function parseApiErrorResponse(response: Response): Promise<ApiClientError> {
  const fallbackMessage = response.statusText || `Request failed with status ${response.status}`;

  try {
    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      return new ApiClientError({
        statusCode: response.status,
        error: response.statusText || 'Error',
        message: fallbackMessage,
      });
    }

    const body = (await response.json()) as Partial<ApiErrorResponse>;
    return new ApiClientError({
      statusCode: typeof body.statusCode === 'number' ? body.statusCode : response.status,
      error: typeof body.error === 'string' ? body.error : response.statusText || 'Error',
      message: typeof body.message === 'string' ? body.message : fallbackMessage,
      details: Array.isArray(body.details) ? body.details : [],
      path: typeof body.path === 'string' ? body.path : undefined,
      timestamp: typeof body.timestamp === 'string' ? body.timestamp : undefined,
    });
  } catch {
    return new ApiClientError({
      statusCode: response.status,
      error: response.statusText || 'Error',
      message: fallbackMessage,
    });
  }
}

/**
 * Converts `ApiErrorDetail[]` into a first-message-per-field dictionary for form error mapping.
 */
export function toFieldErrorMap(error: unknown): Record<string, string> {
  if (!isApiClientError(error)) {
    return {};
  }

  const fieldErrors: Record<string, string> = {};
  for (const detail of error.details) {
    if (detail.field && !(detail.field in fieldErrors)) {
      fieldErrors[detail.field] = detail.message;
    }
  }
  return fieldErrors;
}
