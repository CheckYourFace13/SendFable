import { createHmac, timingSafeEqual } from "node:crypto";

function secret(): string {
  return (
    process.env.LIFECYCLE_UNSUB_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "lifecycle-dev-secret"
  );
}

export function signLifecycleUnsubToken(userId: string): string {
  const payload = Buffer.from(JSON.stringify({ u: userId, t: Date.now() })).toString(
    "base64url"
  );
  const sig = createHmac("sha256", secret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyLifecycleUnsubToken(
  token: string
): { userId: string } | null {
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = createHmac("sha256", secret()).update(payload).digest("base64url");
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  } catch {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      u?: string;
    };
    if (!parsed.u || typeof parsed.u !== "string") return null;
    return { userId: parsed.u };
  } catch {
    return null;
  }
}
