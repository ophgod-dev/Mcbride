import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { resolveEvaluatorByToken } from "@/lib/evaluator";
import { json, assertSameOrigin, rateLimit, clientKey, tooManyRequests } from "@/lib/security";
import { draftSchema } from "@/lib/validation";
import { QUESTION_KEYS } from "@/lib/questions";

type Params = { params: Promise<{ token: string }> };

export async function POST(req: NextRequest, { params }: Params) {
  if (!assertSameOrigin(req)) {
    return json({ error: "잘못된 요청 출처입니다." }, { status: 403 });
  }
  const limit = rateLimit(clientKey(req, "eval-draft"), 120, 60 * 1000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  const { token } = await params;
  const evaluator = await resolveEvaluatorByToken(token);
  if (!evaluator) return json({ error: "유효하지 않은 링크입니다." }, { status: 404 });
  if (evaluator.completed) {
    return json({ error: "이미 제출이 완료되었습니다.", completed: true }, { status: 409 });
  }
  if (evaluator.round.status !== "ACTIVE") {
    return json({ error: "현재 저장할 수 없는 회차 상태입니다." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: "잘못된 요청입니다." }, { status: 400 });
  }
  const parsed = draftSchema.safeParse(body);
  if (!parsed.success) return json({ error: "입력값이 올바르지 않습니다." }, { status: 400 });

  const validResidentIds = new Set(evaluator.round.residents.map((r) => r.id));

  // Upsert each provided resident's draft scores.
  for (const rating of parsed.data.ratings) {
    if (!validResidentIds.has(rating.residentId)) continue;
    const data = Object.fromEntries(
      QUESTION_KEYS.map((k) => [k, rating[k] ?? null]),
    );
    await prisma.draft.upsert({
      where: {
        evaluatorId_residentId: {
          evaluatorId: evaluator.id,
          residentId: rating.residentId,
        },
      },
      create: {
        roundId: evaluator.roundId,
        evaluatorId: evaluator.id,
        residentId: rating.residentId,
        ...data,
      },
      update: data,
    });
  }

  return json({ ok: true, savedAt: new Date().toISOString() });
}
