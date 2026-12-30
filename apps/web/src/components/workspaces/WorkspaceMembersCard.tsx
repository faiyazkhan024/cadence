import {
  normalizeEmail,
  WORKSPACE_ROLE,
  WORKSPACE_ROLES,
  type WorkspaceDetail,
  type WorkspaceMemberProfile,
  type WorkspaceRole,
  type WorkspaceSummary,
} from '@cadence/shared-types';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2, LogOut, Trash2, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { isApiClientError } from '../../lib/api-error';
import { applyServerFormErrors } from '../../lib/form-errors';
import { workspaceApi } from '../../lib/workspace-api';
import {
  addWorkspaceMemberSchema,
  type AddWorkspaceMemberFormValues,
} from '../../lib/workspace-schemas';
import { useWorkspaceStore } from '../../stores/workspace.store';
import { AuthErrorBanner } from '../auth/AuthErrorBanner';
import { SuccessPill } from '../ui/SuccessPill';
import { UserAvatar } from '../ui/UserAvatar';
import { textInputClassName } from '../ui/input-styles';

export interface WorkspaceMembersCardProps {
  workspace: WorkspaceDetail;
  currentUserId?: string;
  isAdmin: boolean;
}

export function WorkspaceMembersCard({
  workspace,
  currentUserId,
  isAdmin,
}: WorkspaceMembersCardProps) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const activeWorkspaceId = useWorkspaceStore((state) => state.activeWorkspaceId);
  const setActiveWorkspaceId = useWorkspaceStore((state) => state.setActiveWorkspaceId);

  const [addBannerError, setAddBannerError] = useState<string | null>(null);
  const [addSuccess, setAddSuccess] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [updatingMemberId, setUpdatingMemberId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [removingMemberId, setRemovingMemberId] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AddWorkspaceMemberFormValues>({
    resolver: zodResolver(addWorkspaceMemberSchema),
    defaultValues: {
      email: '',
      role: WORKSPACE_ROLE.MEMBER,
    },
  });

  const handleAddMember = async (values: AddWorkspaceMemberFormValues) => {
    setAddBannerError(null);
    setAddSuccess(null);
    setRowError(null);

    try {
      const added = await workspaceApi.addMember(workspace.id, {
        email: normalizeEmail(values.email),
        role: values.role,
      });

      queryClient.setQueryData<WorkspaceDetail>(['workspaces', workspace.id], (prev) =>
        prev
          ? {
              ...prev,
              memberCount: prev.members.length + 1,
              members: [...prev.members, added],
            }
          : prev,
      );
      queryClient.setQueryData<WorkspaceSummary[]>(['workspaces'], (prev = []) =>
        prev.map((ws) =>
          ws.id === workspace.id ? { ...ws, memberCount: ws.memberCount + 1 } : ws,
        ),
      );
      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspace.id] });
      void queryClient.invalidateQueries({ queryKey: ['workspaces'] });

      reset({ email: '', role: WORKSPACE_ROLE.MEMBER });
      setAddSuccess('Member added');
    } catch (error) {
      const topLevelError = applyServerFormErrors(error, setError, ['email', 'role']);
      setAddBannerError(topLevelError || null);
    }
  };

  const handleRoleChange = async (member: WorkspaceMemberProfile, nextRole: WorkspaceRole) => {
    if (member.role === nextRole) return;
    setRowError(null);
    setAddSuccess(null);
    setUpdatingMemberId(member.id);

    try {
      const updated = await workspaceApi.updateMemberRole(workspace.id, member.id, {
        role: nextRole,
      });

      queryClient.setQueryData<WorkspaceDetail>(['workspaces', workspace.id], (prev) =>
        prev
          ? {
              ...prev,
              members: prev.members.map((m) => (m.id === updated.id ? updated : m)),
            }
          : prev,
      );
      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspace.id] });
      void queryClient.invalidateQueries({ queryKey: ['workspaces'] });
    } catch (error) {
      setRowError(
        isApiClientError(error) || error instanceof Error
          ? error.message
          : 'Unable to update member role.',
      );
    } finally {
      setUpdatingMemberId(null);
    }
  };

  const handleRemoveMember = async (member: WorkspaceMemberProfile) => {
    setRowError(null);
    setAddSuccess(null);
    setRemovingMemberId(member.id);

    const isSelf = member.userId === currentUserId;

    try {
      await workspaceApi.removeMember(workspace.id, member.id);
      setConfirmRemoveId(null);

      if (isSelf) {
        queryClient.removeQueries({ queryKey: ['workspaces', workspace.id] });
        queryClient.setQueryData<WorkspaceSummary[]>(['workspaces'], (prev = []) =>
          prev.filter((ws) => ws.id !== workspace.id),
        );
        if (activeWorkspaceId === workspace.id) {
          setActiveWorkspaceId(null);
        }
        void queryClient.invalidateQueries({ queryKey: ['workspaces'] });
        void navigate('/', { replace: true });
        return;
      }

      queryClient.setQueryData<WorkspaceDetail>(['workspaces', workspace.id], (prev) =>
        prev
          ? {
              ...prev,
              memberCount: Math.max(0, prev.members.length - 1),
              members: prev.members.filter((m) => m.id !== member.id),
            }
          : prev,
      );
      queryClient.setQueryData<WorkspaceSummary[]>(['workspaces'], (prev = []) =>
        prev.map((ws) =>
          ws.id === workspace.id ? { ...ws, memberCount: Math.max(0, ws.memberCount - 1) } : ws,
        ),
      );
      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspace.id] });
      void queryClient.invalidateQueries({ queryKey: ['workspaces'] });
    } catch (error) {
      setConfirmRemoveId(null);
      setRowError(
        isApiClientError(error) || error instanceof Error
          ? error.message
          : 'Unable to remove workspace member.',
      );
    } finally {
      setRemovingMemberId(null);
    }
  };

  return (
    <section
      aria-labelledby="workspace-members-heading"
      className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="workspace-members-heading"
            className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100"
          >
            Members ({workspace.members.length})
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {isAdmin
              ? 'Add registered Cadence users by email and manage workspace access roles.'
              : 'People who have access to this workspace.'}
          </p>
        </div>
        <SuccessPill message={addSuccess} />
      </div>

      {isAdmin ? (
        <form onSubmit={handleSubmit(handleAddMember)} noValidate className="mt-5 space-y-3">
          <AuthErrorBanner message={addBannerError} />

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1">
              <label htmlFor="add-member-email" className="sr-only">
                Member email
              </label>
              <input
                id="add-member-email"
                type="email"
                placeholder="colleague@company.com"
                disabled={isSubmitting}
                aria-label="Member email"
                aria-invalid={errors.email ? 'true' : undefined}
                aria-describedby={errors.email ? 'add-member-email-error' : undefined}
                className={textInputClassName(Boolean(errors.email))}
                {...register('email')}
              />
              {errors.email?.message ? (
                <p
                  id="add-member-email-error"
                  role="alert"
                  className="mt-1.5 text-xs text-rose-600 dark:text-rose-400"
                >
                  {errors.email.message}
                </p>
              ) : null}
            </div>

            <div className="flex items-center gap-2.5">
              <div>
                <label htmlFor="add-member-role" className="sr-only">
                  Member role
                </label>
                <select
                  id="add-member-role"
                  aria-label="Member role"
                  disabled={isSubmitting}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm capitalize text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  {...register('role')}
                >
                  {WORKSPACE_ROLES.map((roleOption) => (
                    <option key={roleOption} value={roleOption}>
                      {roleOption === WORKSPACE_ROLE.ADMIN ? 'Admin' : 'Member'}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 dark:hover:bg-indigo-500"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Adding…</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    <span>Add member</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      ) : null}

      <div className="mt-5">
        <AuthErrorBanner message={rowError} />
      </div>

      <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
        {workspace.members.map((member) => {
          const isSelf = member.userId === currentUserId;
          const canManageAction = isAdmin || isSelf;
          const isUpdatingRole = updatingMemberId === member.id;
          const isRemoving = removingMemberId === member.id;
          const isConfirming = confirmRemoveId === member.id;

          return (
            <li
              key={member.id}
              className="flex flex-col gap-3 py-3.5 first:pt-2 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-center gap-3">
                <UserAvatar name={member.user.name} avatarUrl={member.user.avatarUrl} size="md" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {member.user.name}
                    </span>
                    {isSelf ? (
                      <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        You
                      </span>
                    ) : null}
                  </div>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {member.user.email}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center justify-end gap-2">
                {isAdmin ? (
                  <select
                    aria-label={`Role for ${member.user.name}`}
                    value={member.role}
                    disabled={isUpdatingRole || isRemoving}
                    onChange={(event) =>
                      void handleRoleChange(member, event.target.value as WorkspaceRole)
                    }
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    <option value={WORKSPACE_ROLE.ADMIN}>Admin</option>
                    <option value={WORKSPACE_ROLE.MEMBER}>Member</option>
                  </select>
                ) : (
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${
                      member.role === WORKSPACE_ROLE.ADMIN
                        ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {member.role}
                  </span>
                )}

                {canManageAction ? (
                  isConfirming ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isRemoving}
                        onClick={() => void handleRemoveMember(member)}
                        className="inline-flex h-9 items-center gap-1 rounded-lg bg-rose-600 px-2.5 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-60"
                      >
                        {isRemoving ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : null}
                        <span>Confirm</span>
                      </button>
                      <button
                        type="button"
                        disabled={isRemoving}
                        onClick={() => setConfirmRemoveId(null)}
                        className="inline-flex h-9 items-center rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : isSelf ? (
                    <button
                      type="button"
                      onClick={() => {
                        setRowError(null);
                        setConfirmRemoveId(member.id);
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:text-slate-300 dark:hover:border-rose-900/60 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Leave</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Remove ${member.user.name}`}
                      onClick={() => {
                        setRowError(null);
                        setConfirmRemoveId(member.id);
                      }}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:text-slate-400 dark:hover:border-rose-900/60 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
