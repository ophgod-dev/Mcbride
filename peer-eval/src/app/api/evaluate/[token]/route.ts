import { NextRequest } from "next/server";
import { resolveEvaluatorByToken } from "@/lib/evaluator";
import { json, rateLimit, clientKey, tooManyRequests } from "@/lib/security";
import { QUESTIONS, QUESTION_KEYS } from "@/lib/questions";

type Params = { params: Promise<{ token: string }> };

export async function GET(req: NextRequest, { params }: Params) {
  const limit = rateLimit(clientKey(req, "eval-get"), 60, 60 * 1000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  const { token } = await params;
  const evaluator = await resolveEvaluatorByToken(token);

  if (!evaluator) {
    return json({ error: "유효하지 않은 링크입니다." }, { status: 404 });
  }

  // Already submitted — never re-expose prior answers.
  if (evaluator.completed) {
    return json({ completed: true }, { status: 200 });
  }

  if (evaluator.round.status === "CLOSED") {
    return json({ error: "이 평가 회차는 종료되었습니다.", closed: true }, { status: 403 });
  }
  if (evaluator.round.status === "DRAFT") {
    return json({ error: "아직 평가가 시작되지 않았습니다.", notStarted: true }, { status: 403 });
  }

  // Build the draft map for resuming.
  const drafts: Record<string, Record<string, number | null>> = {};
  for (const d of evaluator.drafts) {
    drafts[d.residentId] = Object.fromEntries(
      QUESTION_KEYS.map((k) => [k, d[k as keyof typeof d] as number | null]),
    );
  }

  return json({
    completed: false,
    roundName: evaluator.round.name,
    evaluatorName: evaluator.name,
    questions: QUESTIONS,
    residents: evaluator.round.residents.map((r) => ({ id: r.id, name: r.name })),
    drafts,
  });
}
