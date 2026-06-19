import { NextRequest } from "next/server";
import { guardAdminRead } from "@/lib/api";
import { json } from "@/lib/security";
import { computeRoundResults } from "@/lib/results";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const denied = await guardAdminRead();
  if (denied) return denied;

  const { id } = await params;
  const results = await computeRoundResults(id);
  if (!results) return json({ error: "회차를 찾을 수 없습니다." }, { status: 404 });

  return json({ results });
}
