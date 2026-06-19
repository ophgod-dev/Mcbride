import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { guardAdminWrite } from "@/lib/api";
import { json } from "@/lib/security";
import { generateToken, hashToken } from "@/lib/tokens";
import { inviteUrl } from "@/lib/invite";

type Params = { params: Promise<{ id: string }> };

/**
 * (Re)issue invite links. Because raw tokens are never stored (only hashes),
 * the only moment a working link exists is at issuance — so this endpoint
 * mints fresh tokens for every NON-completed evaluator and returns the links
 * once. Already-completed evaluators are skipped (their links stay locked).
 */
export async function POST(req: NextRequest, { params }: Params) {
  const denied = await guardAdminWrite(req);
  if (denied) return denied;

  const { id } = await params;
  const round = await prisma.evaluationRound.findUnique({ where: { id } });
  if (!round) return json({ error: "회차를 찾을 수 없습니다." }, { status: 404 });

  const evaluators = await prisma.evaluator.findMany({
    where: { roundId: id, completed: false },
    orderBy: [{ role: "asc" }, { name: "asc" }],
  });

  const invites: { name: string; email: string; role: string; url: string }[] = [];
  for (const e of evaluators) {
    const token = generateToken();
    await prisma.evaluator.update({
      where: { id: e.id },
      data: { tokenHash: hashToken(token) },
    });
    invites.push({ name: e.name, email: e.email, role: e.role, url: inviteUrl(req, token) });
  }

  return json({ invites, count: invites.length });
}
