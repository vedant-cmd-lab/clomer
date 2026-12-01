/* The coach's "my school" page: where every team and athlete needs to be, the next two hours first,
   then results and rank so far. */
import Link from "next/link";
import { getAllMatches, getDirectory, getLedger, getSquads, getStandings, ranks } from "@/lib/portal/data";
import { clock, dayLabel, eventDay, headline, isInPlay, isMultiSide, lookup, portalNow, type Lookup } from "@/lib/portal/format";
import type { Athlete, Match } from "@/lib/portal/types";
import { Crest } from "./Crest";
import { MedalCounts } from "./StandingsTable";
import { SquadList } from "./SquadList";
import { Empty, Place, SectionHead, StatusPill } from "./ui";

const TWO_HOURS = 2 * 3600_000;

export async function CoachDesk({ schoolId }: { schoolId: string }) {
  const [dir, matches, ledger, standings, squads] = await Promise.all([getDirectory(), getAllMatches(), getLedger(schoolId), getStandings(), getSquads(schoolId)]);
  const look = lookup(dir);
  const school = look.schools.get(schoolId);
  if (!school) return <Empty>School not found.</Empty>;

  const now = portalNow(dir.demoNow);
  const today = eventDay(new Date(now).toISOString()) ?? 1;
  const mine = matches.filter((m) => m.sides.some((s) => s.school_id === schoolId));
  const onDay = (d: number) => mine.filter((m) => eventDay(m.scheduled_at) === d).sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
  const todays = onDay(today);
  const soon = mine.filter((m) => {
    const start = new Date(m.scheduled_at).getTime();
    return isInPlay(m.status) || (m.status === "scheduled" && start >= now - 15 * 60_000 && start <= now + TWO_HOURS);
  });
  const todayLeft = todays.some((m) => m.status !== "final" && m.status !== "cancelled");
  const tomorrow = today < 4 ? onDay(today + 1) : [];
  const played = mine.filter((m) => m.status === "final").sort((a, b) => (b.ended_at ?? "").localeCompare(a.ended_at ?? ""));
  const standing = standings.find((s) => s.school_id === schoolId);
  const total = ledger.reduce((n, l) => n + l.points, 0);
  const squadSize = (m: Match) => squads.filter((a) => a.sport_id === look.sportOf(m.category_id).id && a.gender === look.category(m.category_id).gender).length;

  return (
    <div className="grid grid-cols-1 gap-10">
      <section className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex items-center gap-4">
          <Crest school={school} size={56} />
          <div>
            <p className="ssl-label text-[0.68rem] text-clay">My school · {dayLabel(today)}, {clock(new Date(now).toISOString())}</p>
            <h1 className="ssl-display text-[clamp(2rem,5vw,3.4rem)]">{school.name}</h1>
          </div>
        </div>
        <Link href={`/portal/schools/${school.slug}#points`} className="flex items-center gap-4 text-right">
          {standing ? <MedalCounts row={standing} /> : null}
          <span>
            <span className="block text-5xl leading-none font-bold tracking-[-0.05em] text-clay">#{ranks(standings)[schoolId]}</span>
            <span className="ssl-label text-[0.68rem] text-ebony/60">{total} points</span>
          </span>
        </Link>
      </section>

      <section className="rounded-md bg-ebony p-4 text-paint sm:p-6">
        <h2 className="ssl-display text-[clamp(1.6rem,3.6vw,2.4rem)]">next two hours</h2>
        <p className="mt-1 text-sm text-paint/70">On now, and everything starting before {clock(new Date(now + TWO_HOURS).toISOString())}.</p>
        {soon.length ? (
          <ol className="mt-4 grid grid-cols-1 gap-2">
            {soon.map((m) => (
              <TimelineRow key={m.id} match={m} look={look} schoolId={schoolId} squads={squads} squadSize={squadSize(m)} dark />
            ))}
          </ol>
        ) : (
          <p className="mt-4 rounded-md border-2 border-dashed border-paint/25 px-4 py-5 text-center text-paint/70">Nothing in the next two hours.</p>
        )}
      </section>

      <section>
        <SectionHead title={`today · ${dayLabel(today).toLowerCase()}`} label="Where everyone needs to be" />
        {todays.length ? (
          <ol className="grid grid-cols-1 gap-2">
            {todays.map((m) => (
              <TimelineRow key={m.id} match={m} look={look} schoolId={schoolId} squads={squads} squadSize={squadSize(m)} />
            ))}
          </ol>
        ) : (
          <Empty>No matches for {school.short_name} today.</Empty>
        )}
      </section>

      {!todayLeft && tomorrow.length ? (
        <section>
          <SectionHead title={`tomorrow · ${dayLabel(today + 1).toLowerCase()}`} />
          <ol className="grid grid-cols-1 gap-2">
            {tomorrow.map((m) => (
              <TimelineRow key={m.id} match={m} look={look} schoolId={schoolId} squads={squads} squadSize={squadSize(m)} />
            ))}
          </ol>
        </section>
      ) : null}

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
        <section>
          <SectionHead title="results so far" label={`${played.length} played`} />
          {played.length ? (
            <ul className="grid grid-cols-1 gap-2">
              {played.map((m) => {
                const mineSide = m.sides.find((s) => s.school_id === schoolId);
                const cat = look.category(m.category_id);
                const twoSided = !isMultiSide(cat.format);
                const other = m.sides.find((s) => s.slot !== mineSide?.slot);
                return (
                  <li key={m.id}>
                    <Link href={`/portal/matches/${m.id}`} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-md bg-paint px-4 py-2.5 ring-1 ring-ebony/10 hover:ring-ebony/40">
                      {twoSided ? (
                        <span className={`inline-flex h-6 w-9 items-center justify-center rounded-[3px] text-xs font-bold ${mineSide?.is_winner ? "bg-turf text-white" : "bg-ebony/10"}`}>{mineSide?.is_winner ? "won" : "lost"}</span>
                      ) : (
                        <Place place={mineSide?.place ?? null} />
                      )}
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">
                          {cat.name} · {m.label}
                        </span>
                        <span className="block truncate text-sm text-ebony/60">
                          Day {eventDay(m.scheduled_at)} · {twoSided && other ? `v ${look.sideName(other).school?.name ?? "–"}` : look.sideName(mineSide ?? m.sides[0]).primary}
                        </span>
                      </span>
                      <span className="text-right font-bold">
                        {twoSided && mineSide && other ? `${headline(cat.format, mineSide.score, other.score, "final")}–${headline(cat.format, other.score, mineSide.score, "final")}` : mineSide ? headline(cat.format, mineSide.score, undefined, "final") : ""}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty>No results yet.</Empty>
          )}
        </section>
        <section>
          <SectionHead title="squads" label={`${squads.length} athletes · visible to you even when public names are off`} />
          <SquadList athletes={squads} sports={dir.sports} />
        </section>
      </div>
    </div>
  );
}

/* One stop on the timeline: when, what, where, against whom, and who from the school. */
function TimelineRow({ match: m, look, schoolId, squads, squadSize, dark }: { match: Match; look: Lookup; schoolId: string; squads: Athlete[]; squadSize: number; dark?: boolean }) {
  const cat = look.category(m.category_id);
  const sport = look.sportOf(m.category_id);
  const court = m.court_id ? look.courts.get(m.court_id) : undefined;
  const mineSides = m.sides.filter((s) => s.school_id === schoolId);
  const twoSided = !isMultiSide(cat.format);
  const opponent = twoSided ? m.sides.find((s) => s.school_id && s.school_id !== schoolId) : undefined;
  const who = sport.team
    ? `${cat.gender === "boys" ? "Boys" : "Girls"}' squad, ${squadSize} players`
    : mineSides.map((s) => squads.find((a) => a.id === s.athlete_id)?.display_name ?? look.sideName(s).primary).join(", ");
  return (
    <li
      className={`grid grid-cols-[4.2rem_minmax(0,1fr)] gap-x-3 gap-y-1 rounded-md px-4 py-3 sm:grid-cols-[4.5rem_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)] ${dark ? "bg-paint text-ebony" : "bg-paint ring-1 ring-ebony/10"} ${isInPlay(m.status) ? "ring-2 ring-pen" : ""}`}
      style={{ boxShadow: `inset 4px 0 0 ${sport.surface}` }}
    >
      <span className="row-span-3 text-xl leading-none font-bold tracking-[-0.04em] sm:row-span-1">{clock(m.scheduled_at)}</span>
      <span className="min-w-0">
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <Link href={`/portal/matches/${m.id}`} className="min-w-0 truncate font-bold hover:text-clay">
            {cat.name} · {m.label}
          </Link>
          {m.status !== "scheduled" ? <StatusPill status={m.status} period={m.period} /> : null}
        </span>
        <span className="block truncate text-sm text-ebony/65">{who}</span>
      </span>
      <span className="min-w-0 text-sm">
        <span className="ssl-label block text-[0.62rem] text-ebony/50">Where</span>
        {court ? (
          <Link href={`/portal/courts/${court.slug}`} className="font-semibold underline decoration-ebony/30 hover:text-clay">
            {court.name}
          </Link>
        ) : (
          "To be confirmed"
        )}
      </span>
      <span className="min-w-0 text-sm">
        <span className="ssl-label block text-[0.62rem] text-ebony/50">{twoSided ? "Against" : "Field"}</span>
        {twoSided ? (
          opponent ? (
            <span className="flex min-w-0 items-center gap-1.5 font-semibold">
              <Crest school={look.schools.get(opponent.school_id as string)} size={16} />
              <span className="truncate">{look.sideName(opponent).school?.name}</span>
            </span>
          ) : (
            <span className="text-ebony/55 italic">To be decided</span>
          )
        ) : (
          <span className="font-semibold">
            {m.sides.length} {m.stage === "heat" ? "in the heat" : "in the final"}
            {mineSides[0] ? `, lane ${mineSides[0].slot}` : ""}
          </span>
        )}
      </span>
    </li>
  );
}
