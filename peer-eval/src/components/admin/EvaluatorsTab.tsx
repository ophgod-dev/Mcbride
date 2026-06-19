"use client";

import { useRef, useState } from "react";
import { Plus, Upload, Trash2, Check } from "lucide-react";
import { apiFetch } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import type { RoundDetailData } from "./types";

export function EvaluatorsTab({ round, reload }: { round: RoundDetailData; reload: () => Promise<void> }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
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
      await apiFetch(`/api/rounds/${round.id}/evaluators`, {
        method: "POST",
        body: JSON.stringify({ name, email, role }),
      });
      setName("");
      setEmail("");
      setRole("");
      setNotice("평가자가 추가되었습니다.");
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
      const data = await apiFetch<{ count: number }>(`/api/rounds/${round.id}/evaluators`, {
        method: "POST",
        body: JSON.stringify({ csv }),
      });
      setNotice(`${data.count}명의 평가자를 추가했습니다.`);
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "CSV 업로드 실패");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function remove(id: string) {
    if (!confirm("이 평가자를 삭제하시겠습니까?")) return;
    try {
      await apiFetch(`/api/evaluators/${id}`, { method: "DELETE" });
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "삭제 실패");
    }
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">평가자 추가</CardTitle>
          <CardDescription>전공의 · 교수 · 전임의 등 역할을 자유롭게 입력하세요.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={addOne} className="grid gap-3 sm:grid-cols-[1fr_1.4fr_1fr_auto] sm:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="ev-name">이름</Label>
              <Input id="ev-name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ev-email">이메일</Label>
              <Input id="ev-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ev-role">역할</Label>
              <Input id="ev-role" placeholder="전공의 / 교수 / 전임의" value={role} onChange={(e) => setRole(e.target.value)} required />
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
              형식: <code>이름,이메일,역할</code> (헤더 자동 인식)
            </span>
          </div>

          {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
          {notice && <p className="text-sm text-[var(--success)]">{notice}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">평가자 목록 ({round.evaluators.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {round.evaluators.length === 0 ? (
            <p className="p-5 text-sm text-[var(--muted)]">등록된 평가자가 없습니다.</p>
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>이름</TH>
                  <TH>이메일</TH>
                  <TH>역할</TH>
                  <TH>상태</TH>
                  <TH className="text-right">관리</TH>
                </TR>
              </THead>
              <TBody>
                {round.evaluators.map((ev) => (
                  <TR key={ev.id}>
                    <TD className="font-medium">{ev.name}</TD>
                    <TD className="text-[var(--muted)]">{ev.email}</TD>
                    <TD>{ev.role}</TD>
                    <TD>
                      {ev.completed ? (
                        <Badge variant="success">
                          <Check className="mr-1 h-3 w-3" /> 완료
                        </Badge>
                      ) : (
                        <Badge variant="muted">미완료</Badge>
                      )}
                    </TD>
                    <TD className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => remove(ev.id)} title="삭제">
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
