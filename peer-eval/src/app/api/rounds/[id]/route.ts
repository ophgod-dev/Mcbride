import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { guardAdminRead, guardAdminWrite, readJson } from "@/lib/api";
import { json } from "@/lib/security";
import { updateRoundSchema } from "@/lib/validation";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const denied = await guardAdminRead();
  if (denied) return denied;

  const { id } = await params;
  const round = await prisma.evaluationRound.findUnique({
    where: { id },
    include: {
      residents: { orderBy: { name: "asc" } },
      evaluators: {
        orderBy: [{ role: "asc" }, { name: "asc" }],
        select: { id: true, name: true, email: true, role: true, completed: true, completedAt: true },
      },
    },
  });
  if (!round) return json({ error: "회차를 찾을 수 없습니다." }, { status: 404 });

  return json({ round });
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const denied = await guardAdminWrite(req);
  if (denied) return denied;

  const { id } = await params;
  const body = await readJson(req);
  const parsed = updateRoundSchema.safeParse(body);
  if (!parsed.success) return json({ error: "입력값이 올바르지 않습니다." }, { status: 400 });

  const existing = await prisma.evaluationRound.findUnique({ where: { id } });
  if (!existing) return json({ error: "회차를 찾을 수 없습니다." }, { status: 404 });

  const round = await prisma.evaluationRound.update({
    where: { id },
    data: parsed.data,
  });
  return json({ round });
}

export async function DELETE(req: NextRequest, { params }: Params) {
  const denied = await guardAdminWrite(req);
  if (denied) return denied;

  const { id } = await params;
  const existing = await prisma.evaluationRound.findUnique({ where: { id } });
  if (!existing) return json({ error: "회차를 찾을 수 없습니다." }, { status: 404 });

  await prisma.evaluationRound.delete({ where: { id } });
  return json({ ok: true });
}
