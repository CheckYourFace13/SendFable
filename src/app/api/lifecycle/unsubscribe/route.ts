import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyLifecycleUnsubToken } from "@/lib/lifecycle/token";

export const runtime = "nodejs";

/**
 * One-click unsubscribe from owner lifecycle / setup emails only.
 * Does not affect campaign subscriber lists or transactional security mail.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token") || "";
  const parsed = verifyLifecycleUnsubToken(token);
  if (!parsed) {
    return NextResponse.json({ ok: false, error: "invalid_token" }, { status: 400 });
  }

  await prisma.user.update({
    where: { id: parsed.userId },
    data: { lifecycleUnsubscribedAt: new Date() },
  });

  return new NextResponse(
    `<!DOCTYPE html><html><body style="font-family:system-ui;padding:40px;max-width:480px;margin:0 auto;">
      <h1 style="font-size:18px;">You're unsubscribed</h1>
      <p style="color:#374151;line-height:1.5;">You won't get SendFable setup or re-engagement emails anymore. Transactional messages (sign-in, billing, sender verification) are unchanged.</p>
    </body></html>`,
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}
