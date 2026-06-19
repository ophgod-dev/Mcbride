"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ShieldAlert, FileSpreadsheet, FileText } from "lucide-react";
import { apiFetch } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { QUESTIONS, QUESTION_KEYS, type QuestionKey } from "@/lib/questions";

interface QuestionStat {
  mean: number;
  stddev: number;
  median: number;
  distribution: number[];
}
interface ResidentResult {
  residentId: string;
  residentName: string;
  n: number;
  questionStats: Record<QuestionKey, QuestionStat>;
  overallAverage: number;
  rawRows: { raterCode: string; scores: Record<QuestionKey, number> }[];
}
interface RoundResults {
  roundId: string;
  roundName: string;
  minResponses: number;
  totalEvaluators: number;
  completedCount: number;
  revealed: boolean;
  residents: ResidentResult[];
}

function DistBar({ dist }: { dist: number[] }) {
  const max = Math.max(1, ...dist);
  return (
    <div className="flex items-end gap-1.5" style={{ height: 64 }}>
      {dist.map((count, i) => (
        <div key={i} className="flex flex-1 flex-col items-center justify-end gap-1">
          <span className="text-[10px] text-[var(--muted)]">{count || ""}</span>
          <div
            className="w-full rounded-t bg-[var(--primary)]/80"
            style={{ height: `${(count / max) * 44}px`, minHeight: count ? 3 : 0 }}
          />
          <span className="text-[10px] text-[var(--muted)]">{i + 1}</span>
        </div>
      ))}
    </div>
  );
}

export function ResultsView({ roundId }: { roundId: string }) {
  const [results, setResults] = useState<RoundResults | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<{ results: RoundResults }>(`/api/rounds/${roundId}/results`)
      .then((d) => setResults(d.results))
      .catch((e) => setError(e instanceof Error ? e.message : "불러오기 실패"));
  }, [roundId]);

  if (error) return <p className="text-sm text-[var(--danger)]">{error}</p>;
  if (!results) return <p className="text-sm text-[var(--muted)]">불러오는 중...</p>;

  return (
    <div className="space-y-5">
      <Link
        href={`/admin/rounds/${roundId}`}
        className="inline-flex items-center gap-1 text-sm text-[var(--muted)] hover:text-[var(--foreground)]"
      >
        <ArrowLeft className="h-4 w-4" /> 회차 관리
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{results.roundName} · 결과</h1>
          <p className="text-sm text-[var(--muted)]">
            완료 응답 {results.completedCount}명 · 최소 공개 기준 {results.minResponses}명
          </p>
        </div>
        {results.revealed && (
          <div className="flex flex-wrap gap-2">
            <a href={`/api/rounds/${roundId}/export?format=csv&type=stats`}>
              <Button variant="secondary" size="sm">
                <FileText className="h-4 w-4" /> 통계 CSV
              </Button>
            </a>
            <a href={`/api/rounds/${roundId}/export?format=csv&type=raw`}>
              <Button variant="secondary" size="sm">
                <FileText className="h-4 w-4" /> 원자료 CSV
              </Button>
            </a>
            <a href={`/api/rounds/${roundId}/export?format=xlsx`}>
              <Button size="sm">
                <FileSpreadsheet className="h-4 w-4" /> Excel 다운로드
              </Button>
            </a>
          </div>
        )}
      </div>

      {!results.revealed ? (
        <Card className="border-amber-200">
          <CardContent className="flex items-start gap-3 py-6">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">익명성 보호를 위해 결과를 표시하지 않습니다.</p>
              <p className="mt-1 text-sm text-[var(--muted)]">
                현재 완료 응답 수({results.completedCount})가 최소 공개 기준({results.minResponses})보다
                적습니다. 충분한 응답이 모이면 결과가 공개됩니다.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : results.residents.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">등록된 전공의가 없습니다.</p>
      ) : (
        results.residents.map((r) => (
          <Card key={r.residentId}>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-lg">{r.residentName}</CardTitle>
                <div className="flex items-center gap-3 text-sm">
                  <span className="text-[var(--muted)]">응답 수 n = {r.n}</span>
                  <span className="rounded-md bg-blue-50 px-2 py-1 font-semibold text-blue-700">
                    전체 평균 {r.overallAverage.toFixed(2)}
                  </span>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <Table>
                <THead>
                  <TR>
                    <TH className="w-12">문항</TH>
                    <TH>내용</TH>
                    <TH className="text-right">평균</TH>
                    <TH className="text-right">표준편차</TH>
                    <TH className="text-right">중앙값</TH>
                    <TH className="w-44 text-center">분포 (1~7)</TH>
                  </TR>
                </THead>
                <TBody>
                  {QUESTIONS.map((q, idx) => {
                    const s = r.questionStats[q.id];
                    return (
                      <TR key={q.id}>
                        <TD className="font-medium">Q{idx + 1}</TD>
                        <TD className="max-w-md text-[var(--muted)]">{q.label}</TD>
                        <TD className="text-right font-semibold">{s.mean.toFixed(2)}</TD>
                        <TD className="text-right">{s.stddev.toFixed(2)}</TD>
                        <TD className="text-right">{s.median.toFixed(1)}</TD>
                        <TD>
                          <DistBar dist={s.distribution} />
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>

              <details className="rounded-md border border-[var(--border)]">
                <summary className="cursor-pointer px-4 py-2.5 text-sm font-medium">
                  익명 원자료 보기 ({r.rawRows.length}건)
                </summary>
                <div className="border-t border-[var(--border)]">
                  <Table>
                    <THead>
                      <TR>
                        <TH>익명 코드</TH>
                        {QUESTION_KEYS.map((k, i) => (
                          <TH key={k} className="text-right">Q{i + 1}</TH>
                        ))}
                      </TR>
                    </THead>
                    <TBody>
                      {r.rawRows.map((row) => (
                        <TR key={row.raterCode}>
                          <TD className="font-mono text-xs">{row.raterCode}</TD>
                          {QUESTION_KEYS.map((k) => (
                            <TD key={k} className="text-right">{row.scores[k]}</TD>
                          ))}
                        </TR>
                      ))}
                    </TBody>
                  </Table>
                </div>
              </details>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
