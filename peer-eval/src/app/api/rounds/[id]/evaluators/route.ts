import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { guardAdminRead, guardAdminWrite, readJson } from "@/lib/api";
import { json } from "@/lib/security";
import { evaluatorSchema } from "@/lib/validation";
import { parseEvaluatorCsv } from "@/lib/csv";
import { generateToken, hashToken } from "@/lib/tokens";
import { inviteUrl } from "@/lib/invite";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const denied = await guardAdminRead();
  if (denied) return denied;

  const { id } = await params;
  const evaluators = await prisma.evaluator.findMany({
    where: { roundId: id },
    orderBy: [{ role: "asc" }, { name: "asc" }],
    select: { id: true, name: true, email: true, role: true, completed: true, completedAt: true },
  });
  return json({ evaluators });
}

export async function POST(req: NextRequest, { params }: Params) {
  const denied = await guardAdminWrite(req);
  if (denied) return denied;

  const { id } = await params;
  const round = await prisma.evaluationRound.findUnique({ where: { id } });
  if (!round) return json({ error: "회차를 찾을 수 없습니다." }, { status: 404 });

  const body = await readJson<{
    name?: string;
    email?: string;
    role?: string;
    csv?: string;
    evaluators?: unknown[];
  }>(req);
  if (!body) return json({ error: "잘못된 요청입니다." }, { status: 400 });

  // Resolve the list of evaluators to create from CSV / array / single record.
  let candidates: { name: string; email: string; role: string }[] = [];

  if (typeof body.csv === "string") {
    candidates = parseEvaluatorCsv(body.csv);
  } else if (Array.isArray(body.evaluators)) {
    for (const e of body.evaluators) {
      const parsed = evaluatorSchema.safeParse(e);
      if (parsed.success) candidates.push(parsed.data);
    }
  } else {
    const parsed = evaluatorSchema.safeParse(body);
    if (parsed.success) candidates.push(parsed.data);
  }

  if (candidates.length === 0) {
    return json({ error: "추가할 평가자 정보가 없습니다. (이름/이메일/역할 확인)" }, { status: 400 });
  }

  // Create each with a fresh invite token. Capture raw tokens once for the
  // response so the admin can copy/download invite links immediately.
  const created: { id: string; name: string; email: string; role: string; url: string }[] = [];
  for (const c of candidates) {
    const token = generateToken();
    const evaluator = await prisma.evaluator.create({
      data: {
        roundId: id,
        name: c.name,
        email: c.email,
        role: c.role,
        tokenHash: hashToken(token),
      },
    });
    created.push({
      id: evaluator.id,
      name: evaluator.name,
      email: evaluator.email,
      role: evaluator.role,
      url: inviteUrl(req, token),
    });
  }

  return json({ created, count: created.length }, { status: 201 });
}
