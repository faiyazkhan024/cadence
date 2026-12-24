import type { WorkspaceRole } from '@cadence/shared-types';
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

export interface ActiveWorkspaceMembership {
  id: string;
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
}

type WorkspaceRequest = Request & { workspaceMembership?: ActiveWorkspaceMembership };

/**
 * Injects the authenticated user's `WorkspaceMember` context populated by `WorkspaceRoleGuard`.
 */
export const CurrentWorkspaceMember = createParamDecorator(
  (data: keyof ActiveWorkspaceMembership | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<WorkspaceRequest>();
    const membership = request.workspaceMembership;
    if (!membership) {
      return undefined;
    }
    return data ? membership[data] : membership;
  },
);
