import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getDirectory, getMatch, getStaff } from "@/lib/portal/data";
import { canManage, canScore } from "@/lib/portal/permissions";
import { ScoreConsole } from "@/components/portal/ScoreConsole";

type Params = Promise<{ id: string }>;

export default async function ScoringDesk({ params }: { params: Params }) {
  const { id } = await params;
  const [staff, dir, match] = await Promise.all([getStaff(), getDirectory(), getMatch(id)]);
  if (!match) notFound();
  if (!staff || !canScore(staff, match, dir)) redirect(`/portal/matches/${id}`);
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/portal/admin" className="ssl-label text-[0.7rem] text-ebony/60 hover:underline">
        ← my matches
      </Link>
      <ScoreConsole initial={match} manage={canManage(staff, match, dir)} />
    </div>
  );
}
