import { NextRequest } from "next/server";
import { verifyCredentials, createSession } from "@/lib/auth";
import { loginSchema } from "@/lib/validation";
import { json, assertSameOrigin, rateLimit, clientKey, tooManyRequests } from "@/lib/security";

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return json({ error: "잘못된 요청 출처입니다." }, { status: 403 });
  }

  // Throttle brute-force: 10 attempts / 5 min per IP.
  const limit = rateLimit(clientKey(req, "login"), 10, 5 * 60 * 1000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: "잘못된 요청입니다." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return json({ error: "이메일과 비밀번호를 입력해 주세요." }, { status: 400 });
  }

  const { email, password } = parsed.data;
  if (!verifyCredentials(email, password)) {
    return json({ error: "이메일 또는 비밀번호가 올바르지 않습니다." }, { status: 401 });
  }

  await createSession(email.trim().toLowerCase());
  return json({ ok: true });
}
