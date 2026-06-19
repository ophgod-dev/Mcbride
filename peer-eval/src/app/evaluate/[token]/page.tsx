import { EvaluationApp } from "@/components/evaluate/EvaluationApp";

export const dynamic = "force-dynamic";

export default async function EvaluatePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <EvaluationApp token={token} />;
}
