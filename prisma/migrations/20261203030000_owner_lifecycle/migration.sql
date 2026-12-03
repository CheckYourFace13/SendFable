-- Owner lifecycle / re-engagement (central engine; initial reactivation paused)

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "lifecycleUnsubscribedAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "lifecycleMutedUntil" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "LifecycleControl" (
    "id" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "initialReactivationApproved" BOOLEAN NOT NULL DEFAULT false,
    "initialReactivationPaused" BOOLEAN NOT NULL DEFAULT true,
    "lastTickAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LifecycleControl_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "LifecycleSendLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "stage" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "recipientMask" TEXT NOT NULL,
    "messageId" TEXT,
    "meta" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LifecycleSendLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "LifecycleSendLog_userId_createdAt_idx" ON "LifecycleSendLog"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "LifecycleSendLog_templateId_createdAt_idx" ON "LifecycleSendLog"("templateId", "createdAt");
CREATE INDEX IF NOT EXISTS "LifecycleSendLog_status_createdAt_idx" ON "LifecycleSendLog"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "LifecycleSendLog_createdAt_idx" ON "LifecycleSendLog"("createdAt");

DO $$ BEGIN
  ALTER TABLE "LifecycleSendLog" ADD CONSTRAINT "LifecycleSendLog_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

INSERT INTO "LifecycleControl" ("id", "enabled", "initialReactivationApproved", "initialReactivationPaused", "updatedAt")
VALUES ('default', true, false, true, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;
