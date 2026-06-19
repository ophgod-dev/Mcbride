import { RoundDetail } from "@/components/admin/RoundDetail";

export const dynamic = "force-dynamic";

export default async function RoundPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RoundDetail roundId={id} />;
}
