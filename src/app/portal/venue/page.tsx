import type { Metadata } from "next";
import Link from "next/link";
import { getAllMatches, getDirectory } from "@/lib/portal/data";
import { clock, dayName, eventDay, isInPlay, lookup } from "@/lib/portal/format";
import type { Match, StageKind } from "@/lib/portal/types";
import { VenueMap } from "@/components/portal/VenueMap";
import { SectionHead } from "@/components/portal/ui";

export const metadata: Metadata = { title: "Venue guide" };

const ROUND: Record<StageKind, string> = { heat: "heats", quarterfinal: "quarter-finals", semifinal: "semi-finals", bronze: "bronze medal matches", final: "finals" };

export default async function VenuePage() {
  const [dir, matches] = await Promise.all([getDirectory(), getAllMatches()]);
  const look = lookup(dir);
  const live = matches.filter((m) => isInPlay(m.status) && m.court_id).map((m) => m.court_id as number);
  const areas = [...new Set(dir.courts.map((c) => c.area))];

  /* day by day: for each sport, when it plays and which rounds, from the live schedule */
  const days = [1, 2, 3, 4].map((day) => {
    const ms = matches.filter((m) => eventDay(m.scheduled_at) === day && m.status !== "cancelled");
    const bySport = new Map<number, Match[]>();
    for (const m of ms) {
      const sid = look.sportOf(m.category_id).id;
      bySport.set(sid, [...(bySport.get(sid) ?? []), m]);
    }
    const sessions = [...bySport.entries()]
      .map(([sid, list]) => {
        const sorted = [...list].sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
        const rounds = [...new Set(sorted.map((m) => m.stage))].map((s) => ROUND[s]);
        const venues = [...new Set(sorted.map((m) => look.courts.get(m.court_id ?? -1)?.area).filter(Boolean))];
        return { sport: look.sports.get(sid)!, from: clock(sorted[0].scheduled_at), to: clock(sorted[sorted.length - 1].scheduled_at), rounds, venues, first: sorted[0].scheduled_at };
      })
      .sort((a, b) => a.first.localeCompare(b.first));
    const finals = ms.filter((m) => m.stage === "final").sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
    return { day, sessions, finals };
  });

  return (
    <div className="grid grid-cols-1 gap-12">
      <section>
        <p className="ssl-label text-clay">Centre for Sports Excellence · Bengaluru</p>
        <h1 className="ssl-display mt-2 text-[clamp(2.4rem,6vw,4.6rem)]">venue guide</h1>
        <p className="mt-3 max-w-[60ch] text-ebony/75">Where every sport is played, and what happens on each of the four days. Tap a court on the map for what’s on there now.</p>
      </section>

      <section className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <VenueMap courts={dir.courts} sports={dir.sports} live={live} />
        <div>
          <SectionHead title="every court" />
          <ul className="grid grid-cols-1 gap-4">
            {areas.map((area) => (
              <li key={area}>
                <p className="ssl-label text-[0.68rem] text-ebony/60">{area}</p>
                <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                  {dir.courts
                    .filter((c) => c.area === area)
                    .map((c) => (
                      <Link key={c.id} href={`/portal/courts/${c.slug}`} className="inline-flex min-h-9 items-center gap-1.5 font-semibold underline decoration-ebony/30 hover:text-clay">
                        {live.includes(c.id) ? <span className="size-2 rounded-full bg-pen" aria-label="match on now" /> : null}
                        {c.name}
                      </Link>
                    ))}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section>
        <SectionHead title="day by day" label="9 to 12 January 2027" />
        <ol className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {days.map(({ day, sessions, finals }) => (
            <li key={day} className="rounded-md bg-paint p-5 ring-1 ring-ebony/10">
              <p className="ssl-label text-[0.7rem] text-clay">Day {day}</p>
              <h3 className="ssl-display mt-1 text-3xl">{dayName(day)}</h3>
              {day === 1 ? (
                <p className="mt-4 rounded-[3px] bg-clay px-3 py-2 text-paint">
                  <b>Opening night</b> · 9 January. 50 schools walk in together. Time to be announced.
                </p>
              ) : null}
              <ul className="mt-4 grid grid-cols-1 gap-2">
                {sessions.map((s) => (
                  <li key={s.sport.id} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3 border-t-2 border-ebony/10 pt-2">
                    <span className="text-sm font-bold">
                      {s.from}
                      {s.to !== s.from ? `–${s.to}` : ""}
                    </span>
                    <span className="min-w-0">
                      <Link href={`/portal/sports/${s.sport.slug}`} className="font-bold hover:text-clay">
                        {s.sport.name}
                      </Link>
                      <span className="text-sm text-ebony/65"> · {s.rounds.join(", ")}</span>
                      <span className="block text-sm text-ebony/55">{s.venues.join(", ")}</span>
                    </span>
                  </li>
                ))}
              </ul>
              {day === 4 && finals.length ? (
                <div className="mt-5">
                  <p className="ssl-label mb-2 text-[0.7rem] text-ebony/60">Finals</p>
                  <ul className="grid grid-cols-1 gap-1">
                    {finals.map((m) => (
                      <li key={m.id}>
                        <Link href={`/portal/matches/${m.id}`} className="flex justify-between gap-3 text-sm hover:text-clay">
                          <span className="font-semibold">{look.category(m.category_id).name}</span>
                          <span className="shrink-0 text-ebony/65">
                            {clock(m.scheduled_at)} · {look.courts.get(m.court_id ?? -1)?.name}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-4 rounded-[3px] bg-ebony px-3 py-2 text-paint">
                    <b>Closing night</b> · 12 January. Time to be announced.
                  </p>
                </div>
              ) : null}
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-ebony/60">
          Times are in IST and come from the live schedule, so they change if a match is moved. Athletics and swimming finals are on days 1 and 2.
        </p>
      </section>
    </div>
  );
}
