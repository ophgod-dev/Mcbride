"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, BarChart3 } from "lucide-react";
import { apiFetch } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { RoundDetailData, RoundStatus } from "./types";
import { EvaluatorsTab } from "./EvaluatorsTab";
import { ResidentsTab } from "./ResidentsTab";
import { InvitesTab } from "./InvitesTab";
import { ProgressTab } from "./ProgressTab";
import { SettingsTab } from "./SettingsTab";

const TABS = [
  { key: "evaluators", label: "평가자" },
  { key: "residents", label: "전공의" },
  { key: "invites", label: "초대 링크" },
  { key: "progress", label: "진행 현황" },
  { key: "settings", label: "설정" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

const STATUS: Record<RoundStatus, { label: string; variant: "muted" | "success" | "warning" }> = {
  DRAFT: { label: "준비중", variant: "muted" },
  ACTIVE: { label: "진행중", variant: "success" },
  CLOSED: { label: "종료", variant: "warning" },
};

export function RoundDetail({ roundId }: { roundId: string }) {
  const [round, setRound] = useState<RoundDetailData | null>(null);
  const [tab, setTab] = useState<TabKey>("evaluators");
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    try {
      const data = await apiFetch<{ round: RoundDetailData }>(`/api/rounds/${roundId}`);
      setRound(data.round);
    } catch (e) {
      setError(e instanceof Error ? e.message : "불러오기 실패");
    }
  }, [roundId]);

  useEffect(() => {
    reload();
  }, [reload]);

  if (error) return <p className="text-sm text-[var(--danger)]">{error}</p>;
  if (!round) return <p className="text-sm text-[var(--muted)]">불러오는 중...</p>;

  return (
    <div className="space-y-5">
      <Link href="/admin" className="inline-flex items-center gap-1 text-sm text-[var(--muted)] hover:text-[var(--foreground)]">
        <ArrowLeft className="h-4 w-4" /> 회차 목록
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold">{round.name}</h1>
          <Badge variant={STATUS[round.status].variant}>{STATUS[round.status].label}</Badge>
        </div>
        <Link href={`/admin/rounds/${roundId}/results`}>
          <Button variant="secondary">
            <BarChart3 className="h-4 w-4" /> 결과 조회
          </Button>
        </Link>
      </div>

      <div className="flex gap-1 overflow-x-auto border-b border-[var(--border)]">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`whitespace-nowrap border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
              tab === t.key
                ? "border-[var(--primary)] text-[var(--primary)]"
                : "border-transparent text-[var(--muted)] hover:text-[var(--foreground)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div>
        {tab === "evaluators" && <EvaluatorsTab round={round} reload={reload} />}
        {tab === "residents" && <ResidentsTab round={round} reload={reload} />}
        {tab === "invites" && <InvitesTab round={round} />}
        {tab === "progress" && <ProgressTab roundId={roundId} />}
        {tab === "settings" && <SettingsTab round={round} reload={reload} />}
      </div>
    </div>
  );
}
