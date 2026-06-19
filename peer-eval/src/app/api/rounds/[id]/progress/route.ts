import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { guardAdminRead } from "@/lib/api";
import { json } from "@/lib/security";
import { QUESTION_KEYS } from "@/lib/questions";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const denied = await guardAdminRead();
  if (denied) return denied;

  const { id } = await params;
  const round = await prisma.evaluationRound.findUnique({
    where: { id },
    include: {
      _count: { select: { residents: true } },
      evaluators: {
        orderBy: [{ role: "asc" }, { name: "asc" }],
        include: { drafts: true },
      },
    },
  });
  if (!round) return json({ error: "회차를 찾을 수 없습니다." }, { status: 404 });

  const totalResidents = round._count.residents;

  const evaluators = round.evaluators.map((e) => {
    // Count residents fully scored (all 8 answers present) in this draft set.
    const fullyScored = e.drafts.filter((d) =>
      QUESTION_KEYS.every((k) => d[k as keyof typeof d] !== null && d[k as keyof typeof d] !== undefined),
    ).length;

    const progress = e.completed
      ? 100
      : totalResidents === 0
        ? 0
        : Math.round((fullyScored / totalResidents) * 100);

    return {
      id: e.id,
      name: e.name,
      role: e.role,
      completed: e.completed,
      completedAt: e.completedAt,
      progress,
    };
  });

  const completedCount = evaluators.filter((e) => e.completed).length;

  return json({
    roundName: round.name,
    status: round.status,
    totalResidents,
    totalEvaluators: evaluators.length,
    completedCount,
    minResponses: round.minResponses,
    evaluators,
  });
}
