import { isValidSprintDateRange, SPRINT_VALIDATION } from '@cadence/shared-types';
import { z } from 'zod';

export const sprintFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, SPRINT_VALIDATION.name.requiredMessage)
      .min(SPRINT_VALIDATION.name.minLength, SPRINT_VALIDATION.name.minLengthMessage)
      .max(SPRINT_VALIDATION.name.maxLength, SPRINT_VALIDATION.name.maxLengthMessage),
    goal: z
      .string()
      .trim()
      .max(SPRINT_VALIDATION.goal.maxLength, SPRINT_VALIDATION.goal.maxLengthMessage),
    startDate: z.string().trim(),
    endDate: z.string().trim(),
  })
  .refine((data) => isValidSprintDateRange(data.startDate || null, data.endDate || null), {
    path: ['endDate'],
    message: SPRINT_VALIDATION.dates.invalidRangeMessage,
  });

export type SprintFormValues = z.infer<typeof sprintFormSchema>;

export function toDateInputValue(isoString: string | null | undefined): string {
  if (!isoString) return '';
  return isoString.slice(0, 10);
}

export function toIsoDateOrNull(dateInput: string): string | null {
  const trimmed = dateInput.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return `${trimmed}T00:00:00.000Z`;
  }
  return trimmed;
}
