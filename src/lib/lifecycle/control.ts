import { prisma } from "@/lib/prisma";

export type LifecycleControlState = {
  id: string;
  enabled: boolean;
  /** Initial existing-user reactivation requires owner approval once. */
  initialReactivationApproved: boolean;
  initialReactivationPaused: boolean;
  lastTickAt: Date | null;
  updatedAt: Date;
};

export async function ensureLifecycleControl(): Promise<LifecycleControlState> {
  const row = await prisma.lifecycleControl.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      enabled: true,
      initialReactivationApproved: false,
      initialReactivationPaused: true,
    },
    update: {},
  });
  return row;
}

export function lifecycleGeneralEnabled(): boolean {
  // Master kill switch — default on for infrastructure; sends still gated.
  return process.env.LIFECYCLE_ENABLED !== "false";
}

export function lifecycleTestMode(): boolean {
  return process.env.LIFECYCLE_TEST_MODE === "true";
}

export function lifecycleTestAllowlist(): string[] {
  const raw = process.env.LIFECYCLE_TEST_ALLOWLIST || "";
  return [
    ...new Set(
      raw
        .split(/[,;\s]+/)
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e.includes("@"))
    ),
  ].slice(0, 5);
}

/** After owner reviews the preview, set LIFECYCLE_INITIAL_REACTIVATION_APPROVED=true once. */
export function envInitialReactivationApproved(): boolean {
  return process.env.LIFECYCLE_INITIAL_REACTIVATION_APPROVED === "true";
}
