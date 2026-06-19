"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { apiFetch } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";

interface ProgressRow {
  id: string;
  name: string;
  role: string;
  completed: boolean;
  completedAt: string | null;
  progress: number;
}

interface ProgressData {
  totalEvaluators: number;
  completedCount: number;
  evaluators: ProgressRow[];
}

export function ProgressTab({ roundId }: { roundId: string }) {
  const [data, setData] = useState<ProgressData | null>(null);
  const [error, setError] = useState("");

  async function load() {
    try {
      const d = await apiFetch<ProgressData>(`/api/rounds/${roundId}/progress`);
      setData(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : "불러오기 실패");
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundId]);

  if (error) return <p className="text-sm text-[var(--danger)]">{error}</p>;
  if (!data) return <p className="text-sm text-[var(--muted)]">불러오는 중...</p>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-[var(--muted)]">
          완료 <span className="font-semibold text-[var(--foreground)]">{data.completedCount}</span> /{" "}
          {data.totalEvaluators} 명
        </p>
        <Button variant="ghost" size="sm" onClick={load}>
          <RefreshCw className="h-4 w-4" /> 새로고침
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <THead>
              <TR>
                <TH>이름</TH>
                <TH>역할</TH>
                <TH>진행률</TH>
                <TH>상태</TH>
                <TH>완료 시각</TH>
              </TR>
            </THead>
            <TBody>
              {data.evaluators.map((e) => (
                <TR key={e.id}>
                  <TD className="font-medium">{e.name}</TD>
                  <TD>{e.role}</TD>
                  <TD>
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-[var(--primary)]"
                          style={{ width: `${e.progress}%` }}
                        />
                      </div>
                      <span className="text-xs text-[var(--muted)]">{e.progress}%</span>
                    </div>
                  </TD>
                  <TD>
                    {e.completed ? (
                      <Badge variant="success">완료</Badge>
                    ) : e.progress > 0 ? (
                      <Badge variant="warning">진행중</Badge>
                    ) : (
                      <Badge variant="muted">미제출</Badge>
                    )}
                  </TD>
                  <TD className="text-[var(--muted)]">
                    {e.completedAt ? new Date(e.completedAt).toLocaleString("ko-KR") : "-"}
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
