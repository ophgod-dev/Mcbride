import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { guardAdminRead, guardAdminWrite, readJson } from "@/lib/api";
import { json } from "@/lib/security";
import { residentSchema } from "@/lib/validation";
import { parseResidentCsv } from "@/lib/csv";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const denied = await guardAdminRead();
  if (denied) return denied;

  const { id } = await params;
  const residents = await prisma.resident.findMany({
    where: { roundId: id },
    orderBy: { name: "asc" },
  });
  return json({ residents });
}

export async function POST(req: NextRequest, { params }: Params) {
  const denied = await guardAdminWrite(req);
  if (denied) return denied;

  const { id } = await params;
  const round = await prisma.evaluationRound.findUnique({ where: { id } });
  if (!round) return json({ error: "회차를 찾을 수 없습니다." }, { status: 404 });

  const body = await readJson<{ name?: string; csv?: string; residents?: unknown[] }>(req);
  if (!body) return json({ error: "잘못된 요청입니다." }, { status: 400 });

  let names: string[] = [];
  if (typeof body.csv === "string") {
    names = parseResidentCsv(body.csv).map((r) => r.name);
  } else if (Array.isArray(body.residents)) {
    for (const r of body.residents) {
      const parsed = residentSchema.safeParse(r);
      if (parsed.success) names.push(parsed.data.name);
    }
  } else {
    const parsed = residentSchema.safeParse(body);
    if (parsed.success) names.push(parsed.data.name);
  }

  if (names.length === 0) {
    return json({ error: "추가할 전공의 이름이 없습니다." }, { status: 400 });
  }

  await prisma.resident.createMany({
    data: names.map((name) => ({ roundId: id, name })),
  });

  const residents = await prisma.resident.findMany({
    where: { roundId: id },
    orderBy: { name: "asc" },
  });
  return json({ residents, count: names.length }, { status: 201 });
}
