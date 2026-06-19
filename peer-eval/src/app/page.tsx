import Link from "next/link";
import { ShieldCheck, Lock, BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center gap-8 px-6 py-16 text-center">
      <div className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-white px-4 py-1.5 text-sm text-[var(--muted)]">
        <ShieldCheck className="h-4 w-4 text-[var(--primary)]" />
        익명성이 보장되는 360도 동료평가
      </div>

      <div className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">안과 전공의 동료평가 시스템</h1>
        <p className="text-[var(--muted)]">
          평가자는 완전한 익명성을 보장받고, 관리자는 진행 현황만 확인할 수 있습니다.
        </p>
      </div>

      <div className="grid w-full gap-4 sm:grid-cols-3">
        {[
          { icon: Lock, title: "완전한 익명성", desc: "누가 누구에게 어떤 점수를 주었는지 알 수 없습니다." },
          { icon: ShieldCheck, title: "진행 추적", desc: "관리자는 완료/미완료 여부만 확인합니다." },
          { icon: BarChart3, title: "통계 & 다운로드", desc: "평균·표준편차·분포, CSV/Excel 내보내기." },
        ].map(({ icon: Icon, title, desc }) => (
          <div key={title} className="rounded-lg border border-[var(--border)] bg-white p-5 text-left">
            <Icon className="mb-3 h-5 w-5 text-[var(--primary)]" />
            <h2 className="font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">{desc}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col items-center gap-3">
        <Link href="/login">
          <Button size="lg">관리자 로그인</Button>
        </Link>
        <p className="text-xs text-[var(--muted)]">
          평가자는 개인별 초대 링크를 통해 접속하세요.
        </p>
      </div>
    </main>
  );
}
