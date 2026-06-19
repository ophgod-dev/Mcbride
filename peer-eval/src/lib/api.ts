import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "./auth";
import { json, assertSameOrigin, rateLimit, clientKey, tooManyRequests } from "./security";

/**
 * Guard a read-only admin endpoint. Returns an error response if unauthorized,
 * otherwise null (caller proceeds).
 */
export async function guardAdminRead(): Promise<NextResponse | null> {
  const session = await requireAdmin();
  if (!session) return json({ error: "인증이 필요합니다." }, { status: 401 });
  return null;
}

/**
 * Guard a state-changing admin endpoint: same-origin (CSRF), rate limit, auth.
 */
export async function guardAdminWrite(req: NextRequest): Promise<NextResponse | null> {
  if (!assertSameOrigin(req)) {
    return json({ error: "잘못된 요청 출처입니다." }, { status: 403 });
  }
  const limit = rateLimit(clientKey(req, "admin-write"), 120, 60 * 1000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  const session = await requireAdmin();
  if (!session) return json({ error: "인증이 필요합니다." }, { status: 401 });
  return null;
}

export async function readJson<T = unknown>(req: NextRequest): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}
