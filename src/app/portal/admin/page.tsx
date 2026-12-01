import Link from "next/link";
import { redirect } from "next/navigation";
import { getAllMatches, getDirectory, getLedger, getStaff, getStandings, ranks } from "@/lib/portal/data";
import { clock, eventDay, isInPlay, lookup } from "@/lib/portal/format";
import { canScore, myMatches } from "@/lib/portal/permissions";
import type { Match } from "@/lib/portal/types";
import { MatchCard } from "@/components/portal/MatchCard";
import { Empty, Place, SectionHead } from "@/components/portal/ui";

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

/* Coaches see their school: fixtures, every athlete (even when public names are off), and the points ledger. */
async function CoachDesk({ schoolId }: { schoolId: string }) {
  const [dir, matches, ledger, standings] = await Promise.all([getDirectory(), getAllMatches(), getLedger(schoolId), getStandings()]);
  const look = lookup(dir);
  const school = look.schools.get(schoolId);
  const mine = matches.filter((m) => m.sides.some((s) => s.school_id === schoolId));
  const total = ledger.reduce((n, l) => n + l.points, 0);
  const athletes = dir.athletes.filter((a) => a.school_id === schoolId);

  return (
    <div className="grid grid-cols-1 gap-12">
      <section className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="ssl-display text-[clamp(2.2rem,5vw,3.6rem)]">{school?.name}</h1>
          <p className="mt-2 text-ebony/70">
            {mine.length} matches · #{ranks(standings)[schoolId]} of 50 ·{" "}
            <Link className="font-semibold underline" href={`/portal/schools/${school?.slug}`}>
              public page
            </Link>
          </p>
        </div>
        <p className="text-right">
          <span className="block text-6xl font-bold tracking-[-0.05em] text-clay">{total}</span>
          <span className="ssl-label text-[0.7rem] text-ebony/60">points</span>
        </p>
      </section>
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section>
          <SectionHead title="fixtures and results" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {mine.map((m) => (
              <MatchCard key={m.id} match={m} compact showDay />
            ))}
          </div>
        </section>
        <div className="grid grid-cols-1 content-start gap-12">
          <section>
            <SectionHead title="points" />
            <ul className="grid grid-cols-1 gap-2">
              {ledger.map((l) => (
                <li key={l.result_id}>
                  <Link href={`/portal/matches/${l.match_id}`} className="flex items-center justify-between gap-3 rounded-md bg-paint px-4 py-2.5 ring-1 ring-ebony/10 hover:ring-ebony/40">
                    <span className="flex items-center gap-2">
                      <Place place={l.place} />
                      {look.category(l.category_id).name}
                    </span>
                    <span className="font-bold">+{l.points}</span>
                  </Link>
                </li>
              ))}
              {!ledger.length ? <Empty>No points yet.</Empty> : null}
            </ul>
          </section>
          <section>
            <SectionHead title="squad" label="Visible to your school's coach even when public names are off" />
            {athletes.length ? (
              <ul className="grid grid-cols-1 gap-1.5">
                {athletes.map((a) => {
                  const next = mine.find((m) => m.status !== "final" && m.sides.some((s) => s.athlete_id === a.id));
                  return (
                    <li key={a.id} className="flex justify-between gap-3 border-b-2 border-ebony/10 pb-1.5">
                      <span className="font-semibold">
                        {a.display_name} <span className="text-sm font-normal text-ebony/55">class {a.class}</span>
                      </span>
                      <span className="text-sm text-ebony/60">
                        {look.sports.get(a.sport_id)?.name}
                        {next ? ` · next: day ${eventDay(next.scheduled_at)}, ${clock(next.scheduled_at)}` : ""}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Empty>Team sports only: no individual entries.</Empty>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
