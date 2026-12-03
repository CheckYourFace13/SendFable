import { NextResponse } from "next/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const INTERNAL_COOKIE = "sf_internal";
const bodySchema = z.object({
  secret: z.string().min(8).max(200),
  enabled: z.boolean().optional(),
});

/**
 * Marks the browser session as internal/team traffic via httpOnly cookie.
 * Requires ANALYTICS_INTERNAL_SECRET (server-only). No IP hardcoding.
 */
export async function POST(req: Request) {
  const expected = process.env.ANALYTICS_INTERNAL_SECRET;
  if (!expected || expected.length < 8) {
    return NextResponse.json({ error: "not_configured" }, { status: 503 });
  }

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success || parsed.data.secret !== expected) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const enabled = parsed.data.enabled !== false;
  const res = NextResponse.json({ ok: true, internal: enabled });
  if (enabled) {
    res.cookies.set(INTERNAL_COOKIE, "1", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 90,
    });
  } else {
    res.cookies.set(INTERNAL_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
  }
  return res;
}
