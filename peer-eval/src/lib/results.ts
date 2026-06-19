import { prisma } from "./db";
import {
  computeQuestionStats,
  overallAverage,
  round2,
  mean,
  type ScoreRow,
  type QuestionStat,
} from "./stats";
import { QUESTION_KEYS, type QuestionKey } from "./questions";

export interface RaterRawRow {
  raterCode: string;
  scores: Record<QuestionKey, number>;
}

export interface ResidentResult {
  residentId: string;
  residentName: string;
  n: number;
  questionStats: Record<QuestionKey, QuestionStat>;
  overallAverage: number;
  /**
   * Anonymous raw rows. Sorted by raterCode (NEVER by time) so ordering can
   * never be used to re-identify who submitted when.
   */
  rawRows: RaterRawRow[];
}

export interface RoundResults {
  roundId: string;
  roundName: string;
  minResponses: number;
  totalEvaluators: number;
  completedCount: number;
  /** Whether the minimum-response threshold is met (anonymity protection). */
  revealed: boolean;
  residents: ResidentResult[];
}

/**
 * Compute the full results for a round, enforcing the minimum-response
 * anonymity threshold. When the threshold is not met, `revealed` is false and
 * `residents` is returned empty so callers cannot leak protected data.
 */
export async function computeRoundResults(roundId: string): Promise<RoundResults | null> {
  const round = await prisma.evaluationRound.findUnique({
    where: { id: roundId },
    include: {
      residents: { orderBy: { name: "asc" } },
      responses: true,
      _count: { select: { evaluators: true } },
    },
  });
  if (!round) return null;

  const completedCount = await prisma.evaluator.count({
    where: { roundId, completed: true },
  });

  // The number of distinct raters equals the number of completed submissions.
  const revealed = completedCount >= round.minResponses;

  const base: RoundResults = {
    roundId: round.id,
    roundName: round.name,
    minResponses: round.minResponses,
    totalEvaluators: round._count.evaluators,
    completedCount,
    revealed,
    residents: [],
  };

  if (!revealed) return base;

  // Group responses by resident.
  const byResident = new Map<string, typeof round.responses>();
  for (const r of round.responses) {
    const list = byResident.get(r.residentId) ?? [];
    list.push(r);
    byResident.set(r.residentId, list);
  }

  base.residents = round.residents.map((resident) => {
    const responses = byResident.get(resident.id) ?? [];
    const rows: ScoreRow[] = responses.map((r) => ({
      q1: r.q1, q2: r.q2, q3: r.q3, q4: r.q4,
      q5: r.q5, q6: r.q6, q7: r.q7, q8: r.q8,
    }));

    const rawRows: RaterRawRow[] = responses
      .map((r) => ({
        raterCode: r.raterCode,
        scores: {
          q1: r.q1, q2: r.q2, q3: r.q3, q4: r.q4,
          q5: r.q5, q6: r.q6, q7: r.q7, q8: r.q8,
        },
      }))
      .sort((a, b) => a.raterCode.localeCompare(b.raterCode));

    return {
      residentId: resident.id,
      residentName: resident.name,
      n: responses.length,
      questionStats: computeQuestionStats(rows),
      overallAverage: overallAverage(rows),
      rawRows,
    };
  });

  return base;
}

export { QUESTION_KEYS, round2, mean };
