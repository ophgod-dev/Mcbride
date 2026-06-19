"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Play, Square, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import type { RoundDetailData } from "./types";

export function SettingsTab({ round, reload }: { round: RoundDetailData; reload: () => Promise<void> }) {
  const router = useRouter();
  const [name, setName] = useState(round.name);
  const [minResponses, setMinResponses] = useState(round.minResponses);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function update(data: Record<string, unknown>, message: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiFetch(`/api/rounds/${round.id}`, { method: "PATCH", body: JSON.stringify(data) });
      setNotice(message);
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "저장 실패");
    } finally {
      setBusy(false);
    }
  }

  async function deleteRound() {
    if (!confirm("이 회차와 모든 데이터(평가자/전공의/응답)를 영구 삭제합니다. 계속하시겠습니까?")) return;
    setBusy(true);
    try {
      await apiFetch(`/api/rounds/${round.id}`, { method: "DELETE" });
      router.replace("/admin");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "삭제 실패");
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">회차 설정</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="set-name">회차 이름</Label>
            <Input id="set-name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5 sm:max-w-xs">
            <Label htmlFor="set-min">최소 공개 응답자 수</Label>
            <Input
              id="set-min"
              type="number"
              min={1}
              max={100}
              value={minResponses}
              onChange={(e) => setMinResponses(Number(e.target.value))}
            />
            <p className="text-xs text-[var(--muted)]">
              완료 응답 수가 이 값보다 적으면 익명성 보호를 위해 결과를 표시하지 않습니다.
            </p>
          </div>
          <Button onClick={() => update({ name, minResponses }, "저장되었습니다.")} disabled={busy}>
            <Save className="h-4 w-4" /> 저장
          </Button>
          {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
          {notice && <p className="text-sm text-[var(--success)]">{notice}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">회차 상태</CardTitle>
          <CardDescription>
            현재 상태: <strong>{round.status === "DRAFT" ? "준비중" : round.status === "ACTIVE" ? "진행중" : "종료"}</strong>
            {" · "}준비중에는 평가자가 접속할 수 없고, 종료하면 더 이상 제출할 수 없습니다.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {round.status !== "ACTIVE" && (
            <Button variant="success" onClick={() => update({ status: "ACTIVE" }, "평가가 시작되었습니다.")} disabled={busy}>
              <Play className="h-4 w-4" /> 평가 시작
            </Button>
          )}
          {round.status === "ACTIVE" && (
            <Button variant="secondary" onClick={() => update({ status: "CLOSED" }, "평가가 종료되었습니다.")} disabled={busy}>
              <Square className="h-4 w-4" /> 평가 종료
            </Button>
          )}
          {round.status === "CLOSED" && (
            <Button variant="secondary" onClick={() => update({ status: "ACTIVE" }, "평가를 재개했습니다.")} disabled={busy}>
              <Play className="h-4 w-4" /> 평가 재개
            </Button>
          )}
        </CardContent>
      </Card>

      <Card className="border-red-200">
        <CardHeader>
          <CardTitle className="text-base text-[var(--danger)]">회차 삭제</CardTitle>
          <CardDescription>이 작업은 되돌릴 수 없습니다.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="danger" onClick={deleteRound} disabled={busy}>
            <Trash2 className="h-4 w-4" /> 회차 영구 삭제
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
