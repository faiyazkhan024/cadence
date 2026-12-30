import { normalizeTaskTags, TASK_VALIDATION } from '@cadence/shared-types';
import { X } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';

export interface TagChipInputProps {
  id: string;
  tags: string[];
  pendingInput: string;
  onPendingInputChange: (value: string) => void;
  onChange: (nextTags: string[]) => void;
  disabled?: boolean;
  error?: string;
}

export function TagChipInput({
  id,
  tags,
  pendingInput,
  onPendingInputChange,
  onChange,
  disabled = false,
  error,
}: TagChipInputProps) {
  const [localError, setLocalError] = useState<string | null>(null);

  const commitTag = (raw: string) => {
    const candidate = raw.trim().toLowerCase();
    if (!candidate) {
      onPendingInputChange('');
      setLocalError(null);
      return;
    }

    if (candidate.length > TASK_VALIDATION.tags.maxTagLength) {
      setLocalError(TASK_VALIDATION.tags.maxLengthMessage);
      return;
    }

    if (!TASK_VALIDATION.tags.pattern.test(candidate)) {
      setLocalError(TASK_VALIDATION.tags.invalidMessage);
      return;
    }

    if (tags.includes(candidate)) {
      onPendingInputChange('');
      setLocalError(null);
      return;
    }

    if (tags.length >= TASK_VALIDATION.tags.maxItems) {
      setLocalError(TASK_VALIDATION.tags.maxItemsMessage);
      return;
    }

    onChange(normalizeTaskTags([...tags, candidate]));
    onPendingInputChange('');
    setLocalError(null);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      commitTag(pendingInput);
      return;
    }

    if (event.key === 'Backspace' && pendingInput.length === 0 && tags.length > 0) {
      event.preventDefault();
      onChange(tags.slice(0, -1));
      setLocalError(null);
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    if (disabled) return;
    onChange(tags.filter((tag) => tag !== tagToRemove));
    setLocalError(null);
  };

  const displayError = error ?? localError;

  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
      >
        Tags (optional, up to {TASK_VALIDATION.tags.maxItems})
      </label>

      <div
        className={`flex min-h-10 flex-wrap items-center gap-1.5 rounded-lg border bg-white px-2.5 py-1.5 focus-within:ring-2 dark:bg-slate-950 ${
          displayError
            ? 'border-rose-500 focus-within:border-rose-500 focus-within:ring-rose-500/20'
            : 'border-slate-300 focus-within:border-indigo-600 focus-within:ring-indigo-500/20 dark:border-slate-700 dark:focus-within:border-indigo-500'
        } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
      >
        {tags.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-300"
          >
            <span>{tag}</span>
            <button
              type="button"
              disabled={disabled}
              aria-label={`Remove tag ${tag}`}
              onClick={() => handleRemoveTag(tag)}
              className="rounded-sm text-indigo-500 transition-colors hover:text-indigo-900 dark:text-indigo-300 dark:hover:text-white"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          </span>
        ))}

        <input
          id={id}
          type="text"
          value={pendingInput}
          disabled={disabled}
          placeholder={tags.length === 0 ? 'Add tag and press Enter…' : 'Add tag…'}
          aria-invalid={displayError ? 'true' : undefined}
          aria-describedby={displayError ? `${id}-error` : undefined}
          onChange={(event) => {
            const next = event.target.value;
            if (next.endsWith(',')) {
              commitTag(next.slice(0, -1));
            } else {
              onPendingInputChange(next);
              if (localError) setLocalError(null);
            }
          }}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            if (pendingInput.trim()) {
              commitTag(pendingInput);
            }
          }}
          className="min-w-32 flex-1 bg-transparent py-1 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
        />
      </div>

      {displayError ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-1.5 text-xs text-rose-600 dark:text-rose-400"
        >
          {displayError}
        </p>
      ) : null}
    </div>
  );
}
