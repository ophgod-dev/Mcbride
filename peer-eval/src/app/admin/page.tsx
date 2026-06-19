"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Users, GraduationCap, ChevronRight } from "lucide-react";
import { apiFetch } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface RoundSummary {
  id: string;
  name: string;
  status: "DRAFT" | "ACTIVE" | "CLOSED";
  minResponses: number;
  evaluatorCount: number;
  residentCount: number;
  completedCount: number;
}

const STATUS: Record<RoundSummary["status"], { label: string; variant: "muted" | "success" | "warning" }> = {
  DRAFT: { label: "준비중", variant: "muted" },
  ACTIVE: { label: "진행중", variant: "success" },
  CLOSED: { label: "종료", variant: "warning" },
};

export default function AdminHomePage() {
  const [rounds, setRounds] = useState<RoundSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [minResponses, setMinResponses] = useState(5);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    try {
      const data = await apiFetch<{ rounds: RoundSummary[] }>("/api/rounds");
      setRounds(data.rounds);
    } catch (e) {
      setError(e instanceof Error ? e.message : "불러오기 실패");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createRound(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError("");
    try {
      await apiFetch("/api/rounds", {
        method: "POST",
        body: JSON.stringify({ name, minResponses }),
      });
      setName("");
      setMinResponses(5);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "생성 실패");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">평가 회차</h1>
        <p className="text-sm text-[var(--muted)]">동료평가 회차를 생성하고 관리합니다.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">새 회차 생성</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={createRound} className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="name">회차 이름</Label>
              <Input
                id="name"
                placeholder="예: 2026년 상반기 안과 전공의 동료평가"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5 sm:w-44">
              <Label htmlFor="min">최소 공개 응답자 수</Label>
              <Input
                id="min"
                type="number"
                min={1}
                max={100}
                value={minResponses}
                onChange={(e) => setMinResponses(Number(e.target.value))}
              />
            </div>
            <Button type="submit" disabled={creating}>
              <Plus className="h-4 w-4" />
              {creating ? "생성 중..." : "생성"}
            </Button>
          </form>
          {error && <p className="mt-3 text-sm text-[var(--danger)]">{error}</p>}
        </CardContent>
      </Card>

      <div className="space-y-3">
        {loading ? (
          <p className="text-sm text-[var(--muted)]">불러오는 중...</p>
        ) : rounds.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">아직 생성된 회차가 없습니다.</p>
        ) : (
          rounds.map((r) => (
            <Link key={r.id} href={`/admin/rounds/${r.id}`}>
              <Card className="transition-colors hover:border-[var(--primary)]">
                <CardContent className="flex items-center justify-between gap-4 py-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium">{r.name}</span>
                      <Badge variant={STATUS[r.status].variant}>{STATUS[r.status].label}</Badge>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[var(--muted)]">
                      <span className="flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" /> 평가자 {r.evaluatorCount}
                      </span>
                      <span className="flex items-center gap-1">
                        <GraduationCap className="h-3.5 w-3.5" /> 전공의 {r.residentCount}
                      </span>
                      <span>완료 {r.completedCount}/{r.evaluatorCount}</span>
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-[var(--muted)]" />
                </CardContent>
              </Card>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
