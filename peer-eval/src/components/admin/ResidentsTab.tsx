"use client";

import { useRef, useState } from "react";
import { Plus, Upload, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import type { RoundDetailData } from "./types";

export function ResidentsTab({ round, reload }: { round: RoundDetailData; reload: () => Promise<void> }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  async function addOne(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiFetch(`/api/rounds/${round.id}/residents`, {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      setName("");
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "추가 실패");
    } finally {
      setBusy(false);
    }
  }

  async function uploadCsv(file: File) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const csv = await file.text();
      const data = await apiFetch<{ count: number }>(`/api/rounds/${round.id}/residents`, {
        method: "POST",
        body: JSON.stringify({ csv }),
      });
      setNotice(`${data.count}명의 전공의를 추가했습니다.`);
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "CSV 업로드 실패");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function remove(id: string) {
    if (!confirm("이 전공의를 삭제하시겠습니까?")) return;
    try {
      await apiFetch(`/api/residents/${id}`, { method: "DELETE" });
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "삭제 실패");
    }
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">전공의(평가 대상) 추가</CardTitle>
          <CardDescription>모든 평가자가 모든 전공의를 평가합니다.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={addOne} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="res-name">이름</Label>
              <Input id="res-name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <Button type="submit" disabled={busy}>
              <Plus className="h-4 w-4" /> 추가
            </Button>
          </form>

          <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-4">
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && uploadCsv(e.target.files[0])}
            />
            <Button variant="secondary" onClick={() => fileRef.current?.click()} disabled={busy}>
              <Upload className="h-4 w-4" /> CSV 업로드
            </Button>
            <span className="text-xs text-[var(--muted)]">
              형식: <code>이름</code> (한 줄에 한 명)
            </span>
          </div>

          {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
          {notice && <p className="text-sm text-[var(--success)]">{notice}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">전공의 목록 ({round.residents.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {round.residents.length === 0 ? (
            <p className="p-5 text-sm text-[var(--muted)]">등록된 전공의가 없습니다.</p>
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>이름</TH>
                  <TH className="text-right">관리</TH>
                </TR>
              </THead>
              <TBody>
                {round.residents.map((r) => (
                  <TR key={r.id}>
                    <TD className="font-medium">{r.name}</TD>
                    <TD className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => remove(r.id)} title="삭제">
                        <Trash2 className="h-4 w-4 text-[var(--danger)]" />
                      </Button>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
