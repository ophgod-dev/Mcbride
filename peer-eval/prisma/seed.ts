import { PrismaClient } from "@prisma/client";
import { generateToken, hashToken } from "../src/lib/tokens";

const prisma = new PrismaClient();

async function main() {
  const round = await prisma.evaluationRound.create({
    data: {
      name: "2026년 상반기 안과 전공의 동료평가 (데모)",
      status: "ACTIVE",
      minResponses: 5,
    },
  });

  const residentNames = ["김전공", "이전공", "박전공", "최전공", "정전공", "강전공", "조전공"];
  await prisma.resident.createMany({
    data: residentNames.map((name) => ({ roundId: round.id, name })),
  });

  const evaluators = [
    { name: "홍교수", email: "prof.hong@example.org", role: "교수" },
    { name: "남교수", email: "prof.nam@example.org", role: "교수" },
    { name: "서전임", email: "fellow.seo@example.org", role: "전임의" },
    ...residentNames.map((name, i) => ({
      name,
      email: `resident${i + 1}@example.org`,
      role: "전공의",
    })),
  ];

  console.log("\n=== 데모 초대 링크 (한 번만 표시됨) ===");
  for (const e of evaluators) {
    const token = generateToken();
    await prisma.evaluator.create({
      data: { roundId: round.id, ...e, tokenHash: hashToken(token) },
    });
    console.log(`${e.role.padEnd(4)} ${e.name.padEnd(6)} /evaluate/${token}`);
  }
  console.log("\n회차 ID:", round.id, "\n");
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
