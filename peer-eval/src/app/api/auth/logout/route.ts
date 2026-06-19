import { NextRequest } from "next/server";
import { destroySession } from "@/lib/auth";
import { json, assertSameOrigin } from "@/lib/security";

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return json({ error: "잘못된 요청 출처입니다." }, { status: 403 });
  }
  await destroySession();
  return json({ ok: true });
}
