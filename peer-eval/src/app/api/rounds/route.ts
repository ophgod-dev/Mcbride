import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { guardAdminRead, guardAdminWrite, readJson } from "@/lib/api";
import { json } from "@/lib/security";
import { createRoundSchema } from "@/lib/validation";

export async function GET() {
  const denied = await guardAdminRead();
  if (denied) return denied;

  const rounds = await prisma.evaluationRound.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { evaluators: true, residents: true } },
    },
  });

  const data = await Promise.all(
    rounds.map(async (r) => ({
      id: r.id,
      name: r.name,
      status: r.status,
      minResponses: r.minResponses,
      createdAt: r.createdAt,
      evaluatorCount: r._count.evaluators,
      residentCount: r._count.residents,
      completedCount: await prisma.evaluator.count({ where: { roundId: r.id, completed: true } }),
    })),
  );

  return json({ rounds: data });
}

export async function POST(req: NextRequest) {
  const denied = await guardAdminWrite(req);
  if (denied) return denied;

  const body = await readJson(req);
  const parsed = createRoundSchema.safeParse(body);
  if (!parsed.success) {
    return json({ error: "회차 이름을 입력해 주세요." }, { status: 400 });
  }

  const round = await prisma.evaluationRound.create({
    data: {
      name: parsed.data.name,
      minResponses: parsed.data.minResponses ?? 5,
    },
  });

  return json({ round }, { status: 201 });
}
