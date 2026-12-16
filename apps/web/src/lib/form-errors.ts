import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { isApiClientError, toFieldErrorMap } from './api-error';

/**
 * Maps backend `ApiErrorResponse.details` onto matching React Hook Form fields.
 * Returns a top-level banner error message if no fields were mapped (e.g., 401/500/network).
 */
export function applyServerFormErrors<TFieldValues extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<TFieldValues>,
  allowedFields: readonly Path<TFieldValues>[],
): string {
  const fieldErrors = toFieldErrorMap(error);
  let mappedCount = 0;

  for (const field of allowedFields) {
    const message = fieldErrors[field];
    if (message) {
      setError(field, { type: 'server', message });
      mappedCount += 1;
    }
  }

  if (mappedCount > 0) {
    return '';
  }

  if (isApiClientError(error)) {
    return error.message;
  }

  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}
