-- CreateEnum
CREATE TYPE "sprint_status" AS ENUM ('planned', 'active', 'completed');

-- CreateTable
CREATE TABLE "sprints" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "goal" TEXT,
    "status" "sprint_status" NOT NULL DEFAULT 'planned',
    "start_date" TIMESTAMPTZ(6),
    "end_date" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "sprints_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sprints_workspace_id_idx" ON "sprints"("workspace_id");

-- CreateIndex
CREATE INDEX "sprints_workspace_id_status_idx" ON "sprints"("workspace_id", "status");

-- AddForeignKey
ALTER TABLE "sprints" ADD CONSTRAINT "sprints_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
