import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { guardAdminWrite, readJson } from "@/lib/api";
import { json } from "@/lib/security";
import { residentUpdateSchema } from "@/lib/validation";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  const denied = await guardAdminWrite(req);
  if (denied) return denied;

  const { id } = await params;
  const body = await readJson(req);
  const parsed = residentUpdateSchema.safeParse(body);
  if (!parsed.success) return json({ error: "입력값이 올바르지 않습니다." }, { status: 400 });

  const existing = await prisma.resident.findUnique({ where: { id } });
  if (!existing) return json({ error: "전공의를 찾을 수 없습니다." }, { status: 404 });

  const resident = await prisma.resident.update({ where: { id }, data: parsed.data });
  return json({ resident });
}

export async function DELETE(req: NextRequest, { params }: Params) {
  const denied = await guardAdminWrite(req);
  if (denied) return denied;

  const { id } = await params;
  const existing = await prisma.resident.findUnique({ where: { id } });
  if (!existing) return json({ error: "전공의를 찾을 수 없습니다." }, { status: 404 });

  await prisma.resident.delete({ where: { id } });
  return json({ ok: true });
}
