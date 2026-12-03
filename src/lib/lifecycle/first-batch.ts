/**
 * Owner-approved first reactivation batch order (emails only — no sends until approved).
 * Etsy Team and Heattok intentionally excluded from batch 1.
 */
export const FIRST_REACTIVATION_BATCH_EMAILS = [
  "cnuwss@gmail.com",
  "hyanik321@gmail.com",
  "progenetixza@gmail.com",
  "info@vitaldiscenter.com",
  "hamza.memon@paripex.com",
] as const;

export function firstBatchRank(email: string): number {
  const list = FIRST_REACTIVATION_BATCH_EMAILS as readonly string[];
  const i = list.indexOf(email.trim().toLowerCase());
  return i === -1 ? 1000 : i;
}

export function isFirstReactivationBatchEmail(email: string): boolean {
  return firstBatchRank(email) < 1000;
}
