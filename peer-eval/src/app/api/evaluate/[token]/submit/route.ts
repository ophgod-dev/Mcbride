import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { resolveEvaluatorByToken } from "@/lib/evaluator";
import { json, assertSameOrigin, rateLimit, clientKey, tooManyRequests } from "@/lib/security";
import { submitSchema } from "@/lib/validation";
import { QUESTION_KEYS } from "@/lib/questions";
import { generateRaterCode } from "@/lib/tokens";

type Params = { params: Promise<{ token: string }> };

async function uniqueRaterCode(roundId: string): Promise<string> {
  // Extremely unlikely to collide, but guarantee uniqueness within the round.
  for (let i = 0; i < 10; i++) {
    const code = generateRaterCode();
    const existing = await prisma.response.findFirst({
      where: { roundId, raterCode: code },
      select: { id: true },
    });
    if (!existing) return code;
  }
  // Fallback with extra entropy.
  return `${generateRaterCode()}${Date.now().toString(36).slice(-3).toUpperCase()}`;
}

export async function POST(req: NextRequest, { params }: Params) {
  if (!assertSameOrigin(req)) {
    return json({ error: "잘못된 요청 출처입니다." }, { status: 403 });
  }
  const limit = rateLimit(clientKey(req, "eval-submit"), 20, 60 * 1000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  const { token } = await params;
  const evaluator = await resolveEvaluatorByToken(token);
  if (!evaluator) return json({ error: "유효하지 않은 링크입니다." }, { status: 404 });
  if (evaluator.completed) {
    return json({ error: "이미 제출이 완료되었습니다.", completed: true }, { status: 409 });
  }
  if (evaluator.round.status !== "ACTIVE") {
    return json({ error: "현재 제출할 수 없는 회차 상태입니다." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: "잘못된 요청입니다." }, { status: 400 });
  }
  const parsed = submitSchema.safeParse(body);
  if (!parsed.success) {
    return json({ error: "모든 문항을 빠짐없이 평가해 주세요." }, { status: 400 });
  }

  // Require exactly one fully-scored rating per resident in the round.
  const residentIds = evaluator.round.residents.map((r) => r.id);
  const submittedIds = new Set(parsed.data.ratings.map((r) => r.residentId));
  const allCovered =
    submittedIds.size === residentIds.length &&
    residentIds.every((id) => submittedIds.has(id));
  if (!allCovered) {
    return json(
      { error: "모든 전공의에 대한 평가를 완료해야 제출할 수 있습니다." },
      { status: 400 },
    );
  }

  const raterCode = await uniqueRaterCode(evaluator.roundId);

  try {
    await prisma.$transaction(async (tx) => {
      // Atomically claim completion; guards against double-submit races.
      const claim = await tx.evaluator.updateMany({
        where: { id: evaluator.id, completed: false },
        data: { completed: true, completedAt: new Date() },
      });
      if (claim.count === 0) {
        throw new Error("ALREADY_COMPLETED");
      }

      // Write the anonymous responses (no identity columns).
      await tx.response.createMany({
        data: parsed.data.ratings.map((r) => {
          const scores = Object.fromEntries(QUESTION_KEYS.map((k) => [k, r[k]]));
          return {
            roundId: evaluator.roundId,
            raterCode,
            residentId: r.residentId,
            ...(scores as Record<(typeof QUESTION_KEYS)[number], number>),
          };
        }),
      });

      // Destroy identity-linked drafts so no path remains from scores to person.
      await tx.draft.deleteMany({ where: { evaluatorId: evaluator.id } });
    });
  } catch (e) {
    if (e instanceof Error && e.message === "ALREADY_COMPLETED") {
      return json({ error: "이미 제출이 완료되었습니다.", completed: true }, { status: 409 });
    }
    throw e;
  }

  return json({ ok: true });
}
