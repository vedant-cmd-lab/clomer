import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAllMatches, getDirectory, getEvents, getLedger, getMatch, getRevokedResults, getStaff } from "@/lib/portal/data";
import { clock, dayLabel, eventDay, lookup } from "@/lib/portal/format";
import { MatchCard } from "@/components/portal/MatchCard";
import { Scoreboard } from "@/components/portal/Scoreboard";
import { Timeline } from "@/components/portal/Timeline";
import { Place, SectionHead } from "@/components/portal/ui";
import { ResultCard } from "@/components/portal/ResultCard";
import { canScore } from "@/lib/portal/permissions";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const [match, dir] = await Promise.all([getMatch(id), getDirectory()]);
  if (!match) return { title: "Match not found" };
  return { title: `${lookup(dir).category(match.category_id).name}, ${match.label}` };
}

export default async function MatchPage({ params }: { params: Params }) {
  const { id } = await params;
  const match = await getMatch(id);
  if (!match) notFound();
  const [dir, all, events, ledger, corrections, staff] = await Promise.all([
    getDirectory(),
    getAllMatches(),
    getEvents(id),
    getLedger(),
    getRevokedResults({ matchId: id }),
    getStaff(),
  ]);
  const look = lookup(dir);
  const cat = look.category(match.category_id);
  const sport = look.sportOf(match.category_id);
  const court = match.court_id ? look.courts.get(match.court_id) : undefined;
  const day = eventDay(match.scheduled_at);
  const feeders = all.filter((m) => m.winner_to === id || m.loser_to === id);
  const next = all.filter((m) => m.id === match.winner_to || m.id === match.loser_to);
  const points = ledger.filter((l) => l.match_id === id).sort((a, b) => a.place - b.place);

  return (
    <div className="grid grid-cols-1 gap-10">
      <section className="bleed -mt-6 pt-8 pb-10" style={{ background: sport.surface, color: sport.on_surface }}>
        <nav className="ssl-label text-[0.7rem] opacity-80">
          <Link href={`/portal/sports/${sport.slug}`} className="hover:underline">
            {sport.name}
          </Link>{" "}
          / {cat.name}
        </nav>
        <h1 className="ssl-display mt-3 text-[clamp(2.2rem,6vw,4.4rem)]">{match.label}</h1>
        <p className="mt-3 font-semibold opacity-90">
          {day ? dayLabel(day) : ""} · {clock(match.scheduled_at)} · {court ? `${court.name}, ${court.area}` : "Court to be confirmed"}
        </p>
        <div className="mt-6">
          <Scoreboard match={match} />
        </div>
        {canScore(staff, match, dir) ? (
          <Link href={`/portal/admin/matches/${id}`} className="mt-5 inline-flex min-h-11 items-center rounded-[3px] bg-ebony px-4 text-sm font-bold lowercase text-paint">
            open in scoring desk →
          </Link>
        ) : null}
      </section>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section>
          <SectionHead title="scoring log" label="Every change, newest first" />
          <Timeline matchId={id} format={cat.format} initial={events} sides={match.sides} />
        </section>
        <div className="grid grid-cols-1 content-start gap-10">
          {match.status === "final" ? (
            <section>
              <SectionHead title="result card" label="Share it" />
              <ResultCard
                matchId={id}
                title={`${cat.name}, ${match.label}`}
                fileName={`ssl27-${cat.slug}-${match.label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`}
              />
            </section>
          ) : null}
          {points.length || corrections.length ? (
            <section>
              <SectionHead title="points from this match" />
              <ul className="grid grid-cols-1 gap-2">
                {points.map((p) => {
                  const s = look.schools.get(p.school_id);
                  return (
                    <li key={p.result_id} className="flex items-center justify-between gap-3 rounded-md bg-paint px-4 py-2.5 ring-1 ring-ebony/10">
                      <span className="flex items-center gap-2">
                        <Place place={p.place} />
                        <Link href={`/portal/schools/${s?.slug}#points`} className="font-semibold hover:text-clay">
                          {s?.name}
                        </Link>
                      </span>
                      <span className="font-bold">+{p.points}</span>
                    </li>
                  );
                })}
                {corrections.map((c) => (
                  <li key={c.id} className="rounded-md px-4 py-2 text-sm text-ebony/60 ring-1 ring-ebony/10">
                    <s>
                      {look.schools.get(c.school_id)?.name}, place {c.place}
                    </s>{" "}
                    revoked: {c.revoke_reason}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {next.length ? (
            <section>
              <SectionHead title="where they go next" />
              <div className="grid grid-cols-1 gap-3">
                {next.map((m) => (
                  <div key={m.id}>
                    <p className="ssl-label mb-1.5 text-[0.68rem] text-ebony/60">{m.id === match.winner_to ? "Winner plays" : "Loser plays"}</p>
                    <MatchCard match={m} compact showDay />
                  </div>
                ))}
              </div>
            </section>
          ) : null}
          {feeders.length ? (
            <section>
              <SectionHead title="how they got here" />
              <div className="grid grid-cols-1 gap-3">
                {feeders.map((m) => (
                  <MatchCard key={m.id} match={m} compact showDay />
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
