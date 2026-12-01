import { redirect } from "next/navigation";
import { getAllMatches, getDirectory, getStaff } from "@/lib/portal/data";
import { isInPlay } from "@/lib/portal/format";
import { canScore, myMatches } from "@/lib/portal/permissions";
import type { Match } from "@/lib/portal/types";
import { MatchCard } from "@/components/portal/MatchCard";
import { CoachDesk } from "@/components/portal/CoachDesk";
import { Empty, SectionHead } from "@/components/portal/ui";

export default async function AdminHome() {
  const [staff, dir, matches] = await Promise.all([getStaff(), getDirectory(), getAllMatches()]);
  if (!staff) redirect("/portal/login");
  if (staff.role === "coach") return <CoachDesk schoolId={staff.school_id as string} />;

  const mine = myMatches(staff, matches, dir);
  const live = mine.filter((m) => isInPlay(m.status));
  const next = mine.filter((m) => m.status === "scheduled" || m.status === "postponed").slice(0, staff.role === "organiser" ? 9 : 12);
  const recent = mine
    .filter((m) => m.status === "final")
    .sort((a, b) => (b.ended_at ?? "").localeCompare(a.ended_at ?? ""))
    .slice(0, 6);
  const desk = (m: Match) => (canScore(staff, m, dir) ? `/portal/admin/matches/${m.id}` : `/portal/matches/${m.id}`);

  return (
    <div className="grid grid-cols-1 gap-12">
      <section>
        <SectionHead title="in play" label={live.length ? "Tap a match to score it" : undefined} />
        {live.length ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {live.map((m) => (
              <MatchCard key={m.id} match={m} href={desk(m)} />
            ))}
          </div>
        ) : (
          <Empty>Nothing of yours is being played right now.</Empty>
        )}
      </section>
      <section>
        <SectionHead title="up next" label="Start a match from its scoring desk" />
        {next.length ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {next.map((m) => (
              <MatchCard key={m.id} match={m} href={desk(m)} showDay />
            ))}
          </div>
        ) : (
          <Empty>No more matches scheduled for you.</Empty>
        )}
      </section>
      <section>
        <SectionHead
          title="recently finished"
          label={staff.role === "scorer" ? undefined : "Open one to reopen it for a correction"}
        />
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {recent.map((m) => (
            <MatchCard key={m.id} match={m} href={desk(m)} showDay />
          ))}
        </div>
      </section>
    </div>
  );
}
