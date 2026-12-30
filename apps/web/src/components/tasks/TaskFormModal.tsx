import {
  normalizeTaskDescription,
  normalizeTaskTags,
  normalizeTaskTitle,
  TASK_CATEGORIES,
  TASK_CATEGORY,
  TASK_PRIORITIES,
  TASK_PRIORITY,
  TASK_STATUS,
  TASK_STATUSES,
  TASK_VALIDATION,
  type TaskDetail,
  type TaskStatus,
  type TaskSummary,
} from '@cadence/shared-types';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { applyServerFormErrors } from '../../lib/form-errors';
import { sprintApi } from '../../lib/sprint-api';
import { toDateInputValue, toIsoDateOrNull } from '../../lib/sprint-schemas';
import { taskApi } from '../../lib/task-api';
import {
  parseOptionalHours,
  TASK_CATEGORY_LABELS,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  taskFormSchema,
  type TaskFormValues,
} from '../../lib/task-schemas';
import { workspaceApi } from '../../lib/workspace-api';
import { AuthErrorBanner } from '../auth/AuthErrorBanner';
import { FormField } from '../ui/FormField';
import { textInputClassName } from '../ui/input-styles';
import { TagChipInput } from './TagChipInput';

export interface TaskFormModalProps {
  open: boolean;
  workspaceId: string;
  task: TaskSummary | TaskDetail | null;
  defaultStatus?: TaskStatus;
  defaultSprintId?: string | null;
  onClose: () => void;
  onSaved?: (task: TaskSummary, mode: 'create' | 'edit') => void;
}

const SELECT_CLASS_NAME =
  'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-indigo-500';

export function TaskFormModal({
  open,
  workspaceId,
  task,
  defaultStatus = TASK_STATUS.BACKLOG,
  defaultSprintId = null,
  onClose,
  onSaved,
}: TaskFormModalProps) {
  const queryClient = useQueryClient();
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [pendingTagInput, setPendingTagInput] = useState('');
  const isEditing = Boolean(task);

  const sprintsQuery = useQuery({
    queryKey: ['workspaces', workspaceId, 'sprints'],
    queryFn: () => sprintApi.listSprints(workspaceId),
    enabled: open && Boolean(workspaceId),
  });

  const workspaceDetailQuery = useQuery({
    queryKey: ['workspaces', workspaceId],
    queryFn: () => workspaceApi.getWorkspace(workspaceId),
    enabled: open && Boolean(workspaceId),
  });

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    values: {
      title: task?.title ?? '',
      description: task?.description ?? '',
      status: task?.status ?? defaultStatus,
      priority: task?.priority ?? TASK_PRIORITY.MEDIUM,
      category: task?.category ?? TASK_CATEGORY.FEATURE,
      sprintId: task ? (task.sprintId ?? '') : (defaultSprintId ?? ''),
      assigneeId: task?.assigneeId ?? '',
      dueDate: toDateInputValue(task?.dueDate),
      estimatedHours:
        task?.estimatedHours !== null && task?.estimatedHours !== undefined
          ? String(task.estimatedHours)
          : '',
      actualHours:
        task?.actualHours !== null && task?.actualHours !== undefined
          ? String(task.actualHours)
          : '',
      tags: task?.tags ?? [],
    },
  });

  const watchedTags = useWatch({ control, name: 'tags', defaultValue: task?.tags ?? [] });

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        setBannerError(null);
        setPendingTagInput('');
        reset();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, isSubmitting, reset, onClose]);

  if (!open) {
    return null;
  }

  const handleClose = () => {
    if (isSubmitting) return;
    setBannerError(null);
    setPendingTagInput('');
    reset();
    onClose();
  };

  const sprints = sprintsQuery.data ?? [];
  const availableSprints = sprints.filter(
    (s) => s.status !== 'completed' || s.id === task?.sprintId,
  );
  const members = workspaceDetailQuery.data?.members ?? [];

  const onSubmit = async (values: TaskFormValues) => {
    setBannerError(null);

    let finalTags = [...values.tags];
    const pendingTag = pendingTagInput.trim().toLowerCase();
    if (pendingTag) {
      if (pendingTag.length > TASK_VALIDATION.tags.maxTagLength) {
        setError('tags', { type: 'manual', message: TASK_VALIDATION.tags.maxLengthMessage });
        return;
      }
      if (!TASK_VALIDATION.tags.pattern.test(pendingTag)) {
        setError('tags', { type: 'manual', message: TASK_VALIDATION.tags.invalidMessage });
        return;
      }
      if (!finalTags.includes(pendingTag)) {
        if (finalTags.length >= TASK_VALIDATION.tags.maxItems) {
          setError('tags', { type: 'manual', message: TASK_VALIDATION.tags.maxItemsMessage });
          return;
        }
        finalTags = normalizeTaskTags([...finalTags, pendingTag]);
        setValue('tags', finalTags, { shouldDirty: true });
      }
      setPendingTagInput('');
    }

    try {
      const payload = {
        title: normalizeTaskTitle(values.title),
        description: normalizeTaskDescription(values.description),
        status: values.status,
        priority: values.priority,
        category: values.category,
        sprintId: values.sprintId || null,
        assigneeId: values.assigneeId || null,
        dueDate: toIsoDateOrNull(values.dueDate),
        estimatedHours: parseOptionalHours(values.estimatedHours),
        actualHours: parseOptionalHours(values.actualHours),
        tags: normalizeTaskTags(finalTags),
      };

      const saved = task
        ? await taskApi.updateTask(workspaceId, task.id, payload)
        : await taskApi.createTask(workspaceId, payload);

      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'sprints'] });
      if (task) {
        void queryClient.invalidateQueries({
          queryKey: ['workspaces', workspaceId, 'tasks', task.id],
        });
      }

      setPendingTagInput('');
      reset();
      onSaved?.(saved, isEditing ? 'edit' : 'create');
      onClose();
    } catch (error) {
      const topLevelError = applyServerFormErrors(error, setError, [
        'title',
        'description',
        'status',
        'priority',
        'category',
        'tags',
        'sprintId',
        'assigneeId',
        'estimatedHours',
        'actualHours',
        'dueDate',
      ]);
      setBannerError(topLevelError || null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-[1px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          handleClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-form-modal-title"
        className="my-auto max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="task-form-modal-title"
              className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100"
            >
              {isEditing ? 'Edit task' : 'Create task'}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {isEditing
                ? 'Update task details, sprint schedule, assignee, and tags.'
                : 'Add task details, assign a teammate, and schedule into a sprint.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close task dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 space-y-4">
          <AuthErrorBanner message={bannerError} />

          <FormField id="task-title" label="Title" error={errors.title?.message}>
            <input
              id="task-title"
              type="text"
              placeholder="Implement Kanban drag-and-drop column reordering"
              disabled={isSubmitting}
              aria-invalid={errors.title ? 'true' : undefined}
              aria-describedby={errors.title ? 'task-title-error' : undefined}
              className={textInputClassName(Boolean(errors.title))}
              {...register('title')}
            />
          </FormField>

          <FormField
            id="task-description"
            label="Description (optional)"
            error={errors.description?.message}
          >
            <textarea
              id="task-description"
              rows={3}
              placeholder="Add acceptance criteria, links, or technical notes."
              disabled={isSubmitting}
              aria-invalid={errors.description ? 'true' : undefined}
              aria-describedby={errors.description ? 'task-description-error' : undefined}
              className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 ${
                errors.description
                  ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-300 focus:border-indigo-600 focus:ring-indigo-500/20 dark:border-slate-700 dark:focus:border-indigo-500'
              } disabled:cursor-not-allowed disabled:opacity-60`}
              {...register('description')}
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField id="task-status" label="Status" error={errors.status?.message}>
              <select
                id="task-status"
                disabled={isSubmitting}
                className={SELECT_CLASS_NAME}
                {...register('status')}
              >
                {TASK_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {TASK_STATUS_LABELS[status]}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="task-priority" label="Priority" error={errors.priority?.message}>
              <select
                id="task-priority"
                disabled={isSubmitting}
                className={SELECT_CLASS_NAME}
                {...register('priority')}
              >
                {TASK_PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {TASK_PRIORITY_LABELS[priority]}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="task-category" label="Category" error={errors.category?.message}>
              <select
                id="task-category"
                disabled={isSubmitting}
                className={SELECT_CLASS_NAME}
                {...register('category')}
              >
                {TASK_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {TASK_CATEGORY_LABELS[category]}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="task-sprint" label="Sprint" error={errors.sprintId?.message}>
              <select
                id="task-sprint"
                disabled={isSubmitting}
                aria-invalid={errors.sprintId ? 'true' : undefined}
                aria-describedby={errors.sprintId ? 'task-sprint-error' : undefined}
                className={SELECT_CLASS_NAME}
                {...register('sprintId')}
              >
                <option value="">Backlog (No sprint)</option>
                {availableSprints.map((sprint) => (
                  <option key={sprint.id} value={sprint.id}>
                    {sprint.name}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="task-assignee" label="Assignee" error={errors.assigneeId?.message}>
              <select
                id="task-assignee"
                disabled={isSubmitting}
                aria-invalid={errors.assigneeId ? 'true' : undefined}
                aria-describedby={errors.assigneeId ? 'task-assignee-error' : undefined}
                className={SELECT_CLASS_NAME}
                {...register('assigneeId')}
              >
                <option value="">Unassigned</option>
                {members.map((member) => (
                  <option key={member.userId} value={member.userId}>
                    {member.user.name}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              id="task-due-date"
              label="Due date (optional)"
              error={errors.dueDate?.message}
            >
              <input
                id="task-due-date"
                type="date"
                disabled={isSubmitting}
                aria-invalid={errors.dueDate ? 'true' : undefined}
                aria-describedby={errors.dueDate ? 'task-due-date-error' : undefined}
                className={textInputClassName(Boolean(errors.dueDate))}
                {...register('dueDate')}
              />
            </FormField>

            <FormField
              id="task-estimated-hours"
              label="Estimated hours (optional)"
              error={errors.estimatedHours?.message}
            >
              <input
                id="task-estimated-hours"
                type="number"
                step="0.5"
                min="0"
                max="1000"
                placeholder="8"
                disabled={isSubmitting}
                aria-invalid={errors.estimatedHours ? 'true' : undefined}
                aria-describedby={errors.estimatedHours ? 'task-estimated-hours-error' : undefined}
                className={textInputClassName(Boolean(errors.estimatedHours))}
                {...register('estimatedHours')}
              />
            </FormField>

            <FormField
              id="task-actual-hours"
              label="Actual hours (optional)"
              error={errors.actualHours?.message}
            >
              <input
                id="task-actual-hours"
                type="number"
                step="0.5"
                min="0"
                max="1000"
                placeholder="4.5"
                disabled={isSubmitting}
                aria-invalid={errors.actualHours ? 'true' : undefined}
                aria-describedby={errors.actualHours ? 'task-actual-hours-error' : undefined}
                className={textInputClassName(Boolean(errors.actualHours))}
                {...register('actualHours')}
              />
            </FormField>
          </div>

          <TagChipInput
            id="task-tags"
            tags={watchedTags}
            pendingInput={pendingTagInput}
            onPendingInputChange={setPendingTagInput}
            onChange={(nextTags) =>
              setValue('tags', nextTags, { shouldDirty: true, shouldValidate: true })
            }
            disabled={isSubmitting}
            error={errors.tags?.message}
          />

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className="inline-flex h-9 items-center rounded-lg border border-slate-200 px-3.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 dark:hover:bg-indigo-500"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>{isEditing ? 'Saving…' : 'Creating…'}</span>
                </>
              ) : (
                <span>{isEditing ? 'Save changes' : 'Create task'}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
