import { NextRequest, NextResponse } from "next/server";
import { guardAdminRead } from "@/lib/api";
import { json } from "@/lib/security";
import { computeRoundResults } from "@/lib/results";
import { statsCsv, rawCsv, resultsXlsx } from "@/lib/export";

type Params = { params: Promise<{ id: string }> };

function safeName(name: string): string {
  return name.replace(/[^\w가-힣-]+/g, "_").slice(0, 50) || "results";
}

export async function GET(req: NextRequest, { params }: Params) {
  const denied = await guardAdminRead();
  if (denied) return denied;

  const { id } = await params;
  const url = new URL(req.url);
  const format = url.searchParams.get("format") ?? "csv";
  const type = url.searchParams.get("type") ?? "stats"; // stats | raw (csv only)

  const results = await computeRoundResults(id);
  if (!results) return json({ error: "회차를 찾을 수 없습니다." }, { status: 404 });

  // Enforce anonymity threshold for downloads too.
  if (!results.revealed) {
    return json(
      { error: "익명성 보호를 위해 결과를 표시하지 않습니다. (최소 응답자 수 미달)" },
      { status: 403 },
    );
  }

  const base = safeName(results.roundName);

  if (format === "xlsx") {
    const buffer = await resultsXlsx(results);
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    return new NextResponse(blob, {
      status: 200,
      headers: {
        "Content-Disposition": `attachment; filename="${base}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  }

  // CSV
  const csv = type === "raw" ? rawCsv(results) : statsCsv(results);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${base}_${type}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
