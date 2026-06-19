"use client";

import { useState } from "react";
import { LinkIcon, Download, Copy, AlertTriangle } from "lucide-react";
import { apiFetch, downloadCsv } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import type { RoundDetailData, InviteLink } from "./types";

export function InvitesTab({ round }: { round: RoundDetailData }) {
  const [invites, setInvites] = useState<InviteLink[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function generate() {
    if (
      !confirm(
        "초대 링크를 생성하면 아직 제출하지 않은 평가자의 기존 링크는 무효화됩니다. 계속하시겠습니까?",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      const data = await apiFetch<{ invites: InviteLink[] }>(`/api/rounds/${round.id}/invites`, {
        method: "POST",
      });
      setInvites(data.invites);
      if (data.invites.length === 0) {
        setError("초대 링크를 생성할 미완료 평가자가 없습니다.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "생성 실패");
    } finally {
      setBusy(false);
    }
  }

  function downloadLinks() {
    const header = "이름,이메일,역할,초대링크";
    const rows = invites.map(
      (i) => `${i.name},${i.email},${i.role},${i.url}`,
    );
    downloadCsv(`invites_${round.name}.csv`, [header, ...rows].join("\r\n"));
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">초대 링크 생성</CardTitle>
          <CardDescription>
            평가자별 고유 링크를 일괄 생성합니다. 토큰 원문은 저장되지 않으므로, 생성 시점에 반드시
            복사하거나 CSV로 다운로드하세요.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button onClick={generate} disabled={busy}>
              <LinkIcon className="h-4 w-4" /> {busy ? "생성 중..." : "초대 링크 생성"}
            </Button>
            {invites.length > 0 && (
              <Button variant="secondary" onClick={downloadLinks}>
                <Download className="h-4 w-4" /> CSV 다운로드
              </Button>
            )}
          </div>

          <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            보안을 위해 토큰은 해시로만 저장됩니다. 이 화면을 벗어나면 링크를 다시 볼 수 없으며, 재생성 시
            새 링크가 발급됩니다.
          </div>

          {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
        </CardContent>
      </Card>

      {invites.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">생성된 링크 ({invites.length})</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <THead>
                <TR>
                  <TH>이름</TH>
                  <TH>역할</TH>
                  <TH>링크</TH>
                  <TH></TH>
                </TR>
              </THead>
              <TBody>
                {invites.map((i) => (
                  <TR key={i.email + i.url}>
                    <TD className="font-medium">{i.name}</TD>
                    <TD>{i.role}</TD>
                    <TD className="max-w-xs truncate text-[var(--muted)]">{i.url}</TD>
                    <TD>
                      <Button
                        variant="ghost"
                        size="icon"
                        title="링크 복사"
                        onClick={() => navigator.clipboard.writeText(i.url)}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
