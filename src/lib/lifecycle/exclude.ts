/**
 * Real external owner filter — excludes internal/QA/cert/smoke/fixtures.
 * Stricter than the earlier loose audit heuristic.
 */

const EMAIL_EXCLUDE_RE =
  /(^qa\.|^test\.|playwright|cypress|@example\.|@test\.|mailinator|guerrillamail|yopmail|sendfable\+test|cert@|fixture|@sendfable\.com|prod-smoke|\+sfcert|\+sfpay|\+flow|smoke\+|grokbot|iscreamstudio\.com)/i;

const WORKSPACE_EXCLUDE_RE =
  /(qa\b|cert ws|pay cert|smoke|flow test|fixture|demo workspace|playwright|sendfable qa)/i;

export function isExcludedLifecycleEmail(email: string): boolean {
  return EMAIL_EXCLUDE_RE.test(email.trim().toLowerCase());
}

export function isExcludedLifecycleWorkspaceName(name: string): boolean {
  return WORKSPACE_EXCLUDE_RE.test(name.trim().toLowerCase());
}

export function isRealExternalCandidate(input: {
  email: string;
  platformRole: string;
  isInternal: boolean;
  workspaceName: string;
}): boolean {
  if (input.platformRole === "OWNER_ADMIN") return false;
  if (input.isInternal) return false;
  if (isExcludedLifecycleEmail(input.email)) return false;
  if (isExcludedLifecycleWorkspaceName(input.workspaceName)) return false;
  return true;
}
