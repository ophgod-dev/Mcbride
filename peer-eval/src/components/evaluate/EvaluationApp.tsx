"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ShieldCheck, CheckCircle2, Lock, AlertTriangle, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScoreScale } from "./ScoreScale";
import type { QuestionKey } from "@/lib/questions";

interface Question {
  id: QuestionKey;
  label: string;
}
interface Resident {
  id: string;
  name: string;
}
interface LoadData {
  completed: boolean;
  roundName: string;
  evaluatorName: string;
  questions: Question[];
  residents: Resident[];
  drafts: Record<string, Record<string, number | null>>;
}

type Scores = Record<string, Partial<Record<QuestionKey, number>>>;

const QUESTION_KEYS: QuestionKey[] = ["q1", "q2", "q3", "q4", "q5", "q6", "q7", "q8"];

export function EvaluationApp({ token }: { token: string }) {
  const [status, setStatus] = useState<"loading" | "ready" | "completed" | "blocked" | "error">("loading");
  const [message, setMessage] = useState("");
  const [data, setData] = useState<LoadData | null>(null);
  const [scores, setScores] = useState<Scores>({});
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false);

  // Initial load.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/evaluate/${token}`);
        const d = await res.json();
        if (!active) return;
        if (res.ok && d.completed) {
          setStatus("completed");
          return;
        }
        if (!res.ok) {
          setStatus(d.closed || d.notStarted ? "blocked" : "error");
          setMessage(d.error || "유효하지 않은 링크입니다.");
          return;
        }
        setData(d as LoadData);
        const init: Scores = {};
        for (const [rid, s] of Object.entries(d.drafts as LoadData["drafts"])) {
          init[rid] = {};
          for (const k of QUESTION_KEYS) {
            const v = s[k];
            if (typeof v === "number") init[rid][k] = v;
          }
        }
        setScores(init);
        setStatus("ready");
      } catch {
        if (active) {
          setStatus("error");
          setMessage("불러오기 중 오류가 발생했습니다.");
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

  const buildRatings = useCallback(() => {
    return Object.entries(scores).map(([residentId, s]) => ({
      residentId,
      ...Object.fromEntries(QUESTION_KEYS.map((k) => [k, s[k] ?? null])),
    }));
  }, [scores]);

  const saveDraft = useCallback(async () => {
    if (!dirty.current) return;
    dirty.current = false;
    setSaving(true);
    try {
      await apiFetch(`/api/evaluate/${token}/draft`, {
        method: "POST",
        body: JSON.stringify({ ratings: buildRatings() }),
      });
      setSavedAt(new Date().toLocaleTimeString("ko-KR"));
    } catch {
      // keep dirty so the next change retries
      dirty.current = true;
    } finally {
      setSaving(false);
    }
  }, [token, buildRatings]);

  // Debounced autosave whenever scores change.
  useEffect(() => {
    if (status !== "ready") return;
    if (!dirty.current) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(saveDraft, 1200);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [scores, status, saveDraft]);

  function setScore(residentId: string, q: QuestionKey, v: number) {
    dirty.current = true;
    setScores((prev) => ({ ...prev, [residentId]: { ...prev[residentId], [q]: v } }));
  }

  function isResidentComplete(residentId: string) {
    const s = scores[residentId];
    return !!s && QUESTION_KEYS.every((k) => typeof s[k] === "number");
  }

  const completedCount = data ? data.residents.filter((r) => isResidentComplete(r.id)).length : 0;
  const total = data?.residents.length ?? 0;
  const allComplete = total > 0 && completedCount === total;

  async function submit() {
    setSubmitting(true);
    setError("");
    try {
      // Persist any pending edits first.
      await saveDraft();
      await apiFetch(`/api/evaluate/${token}/submit`, {
        method: "POST",
        body: JSON.stringify({ ratings: buildRatings() }),
      });
      setShowConfirm(false);
      setStatus("completed");
      // Replace history so back/forward cannot restore the form.
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", window.location.href);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "제출 실패");
      setShowConfirm(false);
    } finally {
      setSubmitting(false);
    }
  }

  // ---- Render states -------------------------------------------------------

  if (status === "loading") {
    return (
      <Centered>
        <Loader2 className="h-6 w-6 animate-spin text-[var(--primary)]" />
        <p className="text-sm text-[var(--muted)]">불러오는 중...</p>
      </Centered>
    );
  }

  if (status === "completed") {
    return (
      <Centered>
        <CheckCircle2 className="h-12 w-12 text-[var(--success)]" />
        <h1 className="text-xl font-bold">이미 제출이 완료되었습니다.</h1>
        <p className="text-sm text-[var(--muted)]">
          평가가 정상적으로 제출되었습니다. 응답은 익명으로 처리되며 수정할 수 없습니다.
        </p>
      </Centered>
    );
  }

  if (status === "blocked" || status === "error") {
    return (
      <Centered>
        <AlertTriangle className="h-12 w-12 text-amber-500" />
        <h1 className="text-xl font-bold">{message || "접근할 수 없습니다."}</h1>
      </Centered>
    );
  }

  if (!data) return null;

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 pb-28 sm:px-6">
      <header className="mb-6">
        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-white px-3 py-1 text-xs text-[var(--muted)]">
          <ShieldCheck className="h-3.5 w-3.5 text-[var(--primary)]" />
          익명 평가 — 누가 어떤 점수를 주었는지 저장되지 않습니다.
        </div>
        <h1 className="text-2xl font-bold">{data.roundName}</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {data.evaluatorName} 님, 모든 전공의를 1~7점으로 평가해 주세요.
          <span className="ml-1">(1 = 매우 낮음, 7 = 매우 우수함)</span>
        </p>
      </header>

      <div className="space-y-5">
        {data.residents.map((resident, idx) => (
          <Card key={resident.id} id={`resident-${resident.id}`}>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="text-base">
                {idx + 1}. {resident.name}
              </CardTitle>
              {isResidentComplete(resident.id) && (
                <span className="flex items-center gap-1 text-xs font-medium text-[var(--success)]">
                  <CheckCircle2 className="h-4 w-4" /> 완료
                </span>
              )}
            </CardHeader>
            <CardContent className="space-y-5">
              {data.questions.map((q, qi) => (
                <div key={q.id} className="space-y-2">
                  <p className="text-sm">
                    <span className="font-semibold text-[var(--primary)]">Q{qi + 1}.</span> {q.label}
                  </p>
                  <ScoreScale
                    name={`${resident.id}-${q.id}`}
                    value={scores[resident.id]?.[q.id]}
                    onChange={(v) => setScore(resident.id, q.id, v)}
                  />
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Sticky action bar */}
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-[var(--border)] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="text-sm">
            <span className="font-semibold">{completedCount}</span>
            <span className="text-[var(--muted)]"> / {total} 완료</span>
            <span className="ml-2 text-xs text-[var(--muted)]">
              {saving ? "저장 중..." : savedAt ? `자동 저장됨 ${savedAt}` : "변경 시 자동 저장"}
            </span>
          </div>
          <Button onClick={() => setShowConfirm(true)} disabled={!allComplete || submitting}>
            <Lock className="h-4 w-4" /> 최종 제출
          </Button>
        </div>
      </div>

      {error && (
        <p className="fixed inset-x-0 bottom-16 mx-auto max-w-3xl px-4 text-center text-sm text-[var(--danger)]">
          {error}
        </p>
      )}

      {showConfirm && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/40 px-4">
          <Card className="w-full max-w-sm">
            <CardHeader>
              <CardTitle>최종 제출하시겠습니까?</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-[var(--muted)]">
                최종 제출 후에는 <strong className="text-[var(--foreground)]">수정할 수 없습니다.</strong>{" "}
                제출 즉시 응답이 익명 처리되고 링크는 재사용할 수 없습니다.
              </p>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setShowConfirm(false)} disabled={submitting}>
                  취소
                </Button>
                <Button onClick={submit} disabled={submitting}>
                  {submitting ? "제출 중..." : "제출"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
      {children}
    </main>
  );
}
