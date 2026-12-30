import {
  normalizeCommentBody,
  TASK_VALIDATION,
  type TaskActivity,
  type TaskComment,
} from '@cadence/shared-types';
import { Loader2, MessageSquare, History } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { isApiClientError } from '../../lib/api-error';
import { taskApi } from '../../lib/task-api';
import { AuthErrorBanner } from '../auth/AuthErrorBanner';
import { UserAvatar } from '../ui/UserAvatar';
import { formatActivitySummary, formatShortDate } from './task-badge-styles';

export interface TaskCollaborationPanelProps {
  workspaceId: string;
  taskId: string;
  comments: TaskComment[];
  activities: TaskActivity[];
  currentUserId?: string;
  isAdmin: boolean;
  onMutated: () => void;
}

export function TaskCollaborationPanel({
  workspaceId,
  taskId,
  comments,
  activities,
  currentUserId,
  isAdmin,
  onMutated,
}: TaskCollaborationPanelProps) {
  const [activeTab, setActiveTab] = useState<'comments' | 'activity'>('comments');
  const [newBody, setNewBody] = useState('');
  const [isPosting, setIsPosting] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleAddComment = async (event: FormEvent) => {
    event.preventDefault();
    const clean = normalizeCommentBody(newBody);
    if (!clean) {
      setErrorMessage(TASK_VALIDATION.comment.requiredMessage);
      return;
    }
    if (clean.length > TASK_VALIDATION.comment.maxLength) {
      setErrorMessage(TASK_VALIDATION.comment.maxLengthMessage);
      return;
    }

    setErrorMessage(null);
    setIsPosting(true);

    try {
      await taskApi.addComment(workspaceId, taskId, { body: clean });
      setNewBody('');
      onMutated();
    } catch (error) {
      setErrorMessage(
        isApiClientError(error) || error instanceof Error
          ? error.message
          : 'Unable to post comment.',
      );
    } finally {
      setIsPosting(false);
    }
  };

  const handleSaveEdit = async (commentId: string) => {
    const clean = normalizeCommentBody(editBody);
    if (!clean) {
      setErrorMessage(TASK_VALIDATION.comment.requiredMessage);
      return;
    }
    if (clean.length > TASK_VALIDATION.comment.maxLength) {
      setErrorMessage(TASK_VALIDATION.comment.maxLengthMessage);
      return;
    }

    setErrorMessage(null);
    setIsSavingEdit(true);

    try {
      await taskApi.updateComment(workspaceId, taskId, commentId, { body: clean });
      setEditingCommentId(null);
      setEditBody('');
      onMutated();
    } catch (error) {
      setErrorMessage(
        isApiClientError(error) || error instanceof Error
          ? error.message
          : 'Unable to update comment.',
      );
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    setErrorMessage(null);
    setDeletingId(commentId);

    try {
      await taskApi.deleteComment(workspaceId, taskId, commentId);
      setConfirmDeleteId(null);
      onMutated();
    } catch (error) {
      setConfirmDeleteId(null);
      setErrorMessage(
        isApiClientError(error) || error instanceof Error
          ? error.message
          : 'Unable to delete comment.',
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section aria-label="Task comments and activity" className="space-y-4">
      <div
        role="tablist"
        aria-label="Task collaboration tabs"
        className="flex items-center gap-6 border-b border-slate-200 dark:border-slate-800"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'comments'}
          onClick={() => setActiveTab('comments')}
          className={`inline-flex items-center gap-1.5 border-b-2 pb-2.5 text-sm transition-colors ${
            activeTab === 'comments'
              ? 'border-indigo-600 font-medium text-indigo-700 dark:border-indigo-400 dark:text-indigo-300'
              : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Comments ({comments.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'activity'}
          onClick={() => setActiveTab('activity')}
          className={`inline-flex items-center gap-1.5 border-b-2 pb-2.5 text-sm transition-colors ${
            activeTab === 'activity'
              ? 'border-indigo-600 font-medium text-indigo-700 dark:border-indigo-400 dark:text-indigo-300'
              : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          <History className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Activity ({activities.length})</span>
        </button>
      </div>

      <AuthErrorBanner message={errorMessage} />

      {activeTab === 'comments' ? (
        <div role="tabpanel" aria-label="Comments" className="space-y-4">
          {comments.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No comments yet. Start the discussion below.
            </p>
          ) : (
            <ul className="space-y-3.5">
              {comments.map((comment) => {
                const isAuthor = Boolean(currentUserId && comment.authorId === currentUserId);
                const canDelete = isAuthor || isAdmin;
                const isEditingThis = editingCommentId === comment.id;
                const isConfirmingDelete = confirmDeleteId === comment.id;
                const authorName = comment.author?.name ?? 'Deleted user';

                return (
                  <li key={comment.id} className="flex items-start gap-3">
                    <UserAvatar name={authorName} avatarUrl={comment.author?.avatarUrl} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {authorName}
                          </span>
                          {isAuthor ? (
                            <span className="rounded-full border border-slate-200 bg-slate-100 px-1.5 py-0.2 text-[10px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              You
                            </span>
                          ) : null}
                        </div>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500">
                          {formatShortDate(comment.createdAt, false)}
                        </span>
                      </div>

                      {isEditingThis ? (
                        <div className="mt-2 space-y-2">
                          <textarea
                            rows={2}
                            aria-label="Edit comment body"
                            value={editBody}
                            disabled={isSavingEdit}
                            onChange={(event) => setEditBody(event.target.value)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isSavingEdit}
                              onClick={() => void handleSaveEdit(comment.id)}
                              className="inline-flex h-7 items-center rounded-md bg-indigo-600 px-2.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              disabled={isSavingEdit}
                              onClick={() => {
                                setEditingCommentId(null);
                                setEditBody('');
                              }}
                              className="inline-flex h-7 items-center rounded-md border border-slate-200 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">
                            {comment.body}
                          </p>

                          {isAuthor || canDelete ? (
                            <div className="mt-1.5 flex items-center gap-3 text-xs">
                              {isAuthor ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setErrorMessage(null);
                                    setEditingCommentId(comment.id);
                                    setEditBody(comment.body);
                                  }}
                                  className="font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                                >
                                  Edit
                                </button>
                              ) : null}

                              {canDelete ? (
                                isConfirmingDelete ? (
                                  <span className="inline-flex items-center gap-2">
                                    <button
                                      type="button"
                                      disabled={deletingId === comment.id}
                                      onClick={() => void handleDeleteComment(comment.id)}
                                      className="font-medium text-rose-600 hover:text-rose-700 dark:text-rose-400"
                                    >
                                      Confirm
                                    </button>
                                    <button
                                      type="button"
                                      disabled={deletingId === comment.id}
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="text-slate-500 hover:text-slate-800 dark:text-slate-400"
                                    >
                                      Cancel
                                    </button>
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setErrorMessage(null);
                                      setConfirmDeleteId(comment.id);
                                    }}
                                    className="font-medium text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400"
                                  >
                                    Delete
                                  </button>
                                )
                              ) : null}
                            </div>
                          ) : null}
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <form onSubmit={(event) => void handleAddComment(event)} className="space-y-2.5 pt-2">
            <label htmlFor="new-comment-body" className="sr-only">
              Write a comment
            </label>
            <textarea
              id="new-comment-body"
              rows={2}
              value={newBody}
              disabled={isPosting}
              placeholder="Write a comment…"
              onChange={(event) => {
                setNewBody(event.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isPosting}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-medium text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:opacity-60 dark:hover:bg-indigo-500"
              >
                {isPosting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span>Posting…</span>
                  </>
                ) : (
                  <span>Comment</span>
                )}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div role="tabpanel" aria-label="Activity">
          {activities.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">No activity recorded yet.</p>
          ) : (
            <ul className="space-y-3">
              {activities.map((activity) => {
                const actorName = activity.actor?.name ?? 'System';
                return (
                  <li key={activity.id} className="flex items-start gap-2.5 text-xs">
                    <UserAvatar name={actorName} avatarUrl={activity.actor?.avatarUrl} size="sm" />
                    <div className="min-w-0 flex-1 pt-0.5">
                      <p className="text-slate-700 dark:text-slate-300">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {actorName}
                        </span>{' '}
                        {formatActivitySummary(activity)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">
                        {formatShortDate(activity.createdAt, false)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
