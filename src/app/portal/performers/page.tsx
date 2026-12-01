import type { Metadata } from "next";
import Link from "next/link";
import { getAllMatches, getAthletes, getDirectory, getPlayersOfDay, getPlayerTotals } from "@/lib/portal/data";
import { article, dayName, fmtDistance, fmtTime, lookup } from "@/lib/portal/format";
import { bestMarks, TEAM_BOARDS, topTotals } from "@/lib/portal/performers";
import type { Athlete, School } from "@/lib/portal/types";
import { Crest } from "@/components/portal/Crest";
import { Empty, SectionHead } from "@/components/portal/ui";

export const metadata: Metadata = { title: "Top performers" };

/* Names follow the public-names setting: when it is off (or a school has not confirmed consent)
   the database does not return the athlete, so the row shows the school instead. */
function Who({ athlete, school, hiddenLabel }: { athlete?: Athlete; school?: School; hiddenLabel?: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <Crest school={school} size={22} />
      <span className="min-w-0">
        <span className="block truncate font-semibold">{athlete ? athlete.display_name : hiddenLabel ?? `${article(school?.name ?? "school", true)} ${school?.name ?? "school"} player`}</span>
        <span className="block truncate text-sm text-ebony/55">
          {athlete ? school?.name : "Name not shown"}
          {athlete?.squad_no ? ` · no. ${athlete.squad_no}` : ""}
        </span>
      </span>
    </span>
  );
}

export default async function PerformersPage() {
  const [dir, totals, potd, matches] = await Promise.all([getDirectory(), getPlayerTotals(), getPlayersOfDay(), getAllMatches()]);
  const look = lookup(dir);

  const boards = TEAM_BOARDS.map((b) => {
    const sport = dir.sports.find((s) => s.slug === b.sport)!;
    return { ...b, sportObj: sport, boys: topTotals(totals, sport.id, b.stat, "boys"), girls: topTotals(totals, sport.id, b.stat, "girls") };
  });
  const markCats = dir.categories.filter((c) => c.format === "time" || c.format === "distance");
  const marks = markCats.map((c) => ({ cat: c, rows: bestMarks(matches, c.id, c.format) }));
  const ids = [...new Set([...boards.flatMap((b) => [...b.boys, ...b.girls].map((r) => r.athlete_id)), ...marks.flatMap((m) => m.rows.map((r) => r.athlete_id)), ...potd.map((p) => p.athlete_id)])];
  const athletes = await getAthletes(ids);

  return (
    <div className="grid grid-cols-1 gap-12">
      <section>
        <p className="ssl-label text-clay">Who stood out</p>
        <h1 className="ssl-display mt-2 text-[clamp(2.4rem,6vw,4.6rem)]">top performers</h1>
        {!dir.publicNames ? <p className="mt-3 rounded-[3px] bg-court/20 px-3 py-2 text-sm font-semibold">Athletes’ names are hidden at the moment, so performers are shown by school.</p> : null}
      </section>

      <section>
        <SectionHead title="player of the day" label="Picked by the organisers" />
        <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((day) => {
            const p = potd.find((x) => x.day === day);
            const school = p ? look.schools.get(p.school_id) : undefined;
            return (
              <li key={day} className={`flex flex-col gap-3 rounded-md p-4 ${p ? "bg-clay text-paint" : "bg-paint ring-1 ring-ebony/10"}`}>
                <p className={`ssl-label text-[0.68rem] ${p ? "text-lime" : "text-ebony/55"}`}>
                  Day {day} · {dayName(day)}
                </p>
                {p ? (
                  <>
                    <div className="flex items-center gap-3">
                      <Crest school={school} size={40} />
                      <div className="min-w-0">
                        <p className="ssl-display truncate text-2xl">{athletes.get(p.athlete_id)?.display_name ?? school?.name}</p>
                        <p className="truncate text-sm text-paint/75">{athletes.get(p.athlete_id) ? school?.name : "Name not shown"}</p>
                      </div>
                    </div>
                    <p className="text-[0.95rem] text-paint/90">{p.reason}</p>
                  </>
                ) : (
                  <p className="text-ebony/55">To be picked.</p>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <section>
        <SectionHead title="team sports" label="Goals, points, runs and wickets" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {boards.map((b) => (
            <div key={`${b.sport}-${b.stat}`} className="rounded-md bg-paint ring-1 ring-ebony/10" style={{ boxShadow: `inset 0 4px 0 ${b.sportObj.surface}` }}>
              <h3 className="flex items-baseline justify-between gap-3 px-4 pt-4">
                <Link href={`/portal/sports/${b.sport}`} className="ssl-display text-2xl hover:text-clay">
                  {b.sportObj.name.toLowerCase()} · {b.title}
                </Link>
              </h3>
              <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2">
                {(["boys", "girls"] as const).map((g) => (
                  <div key={g} className="min-w-0">
                    <p className="ssl-label mb-1.5 text-[0.66rem] text-ebony/55">{g}</p>
                    {b[g].length ? (
                      <ol className="grid grid-cols-1">
                        {b[g].map((r, i) => (
                          <li key={r.athlete_id} className="grid grid-cols-[1.2rem_minmax(0,1fr)_auto] items-center gap-2 border-t border-ebony/10 py-1.5">
                            <span className="text-sm font-bold text-ebony/45">{i + 1}</span>
                            <Who athlete={athletes.get(r.athlete_id)} school={look.schools.get(r.school_id)} />
                            <span className="text-right">
                              <span className="block text-lg leading-none font-bold tracking-[-0.03em]">{r.total}</span>
                              <span className="text-[0.66rem] text-ebony/50">
                                {b.unit}, {r.matches} {r.matches === 1 ? "match" : "matches"}
                              </span>
                            </span>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <Empty>Nothing yet.</Empty>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <SectionHead title="athletics and swimming" label="Fastest times and best marks, heats and finals" />
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {marks.map(({ cat, rows }) => {
            const sport = look.sportOf(cat.id);
            return (
              <div key={cat.id} className="rounded-md bg-paint p-4 ring-1 ring-ebony/10" style={{ boxShadow: `inset 0 4px 0 ${sport.surface}` }}>
                <h3 className="ssl-display text-xl">{cat.format === "time" ? "fastest" : "furthest"} · {cat.name.toLowerCase()}</h3>
                {rows.length ? (
                  <ol className="mt-2 grid grid-cols-1">
                    {rows.map((r, i) => (
                      <li key={r.athlete_id}>
                        <Link href={`/portal/matches/${r.match_id}`} className="grid grid-cols-[1.2rem_minmax(0,1fr)_auto] items-center gap-2 border-t border-ebony/10 py-1.5 hover:text-clay">
                          <span className="text-sm font-bold text-ebony/45">{i + 1}</span>
                          <Who athlete={athletes.get(r.athlete_id) ?? dir.athletes.find((a) => a.id === r.athlete_id)} school={look.schools.get(r.school_id)} />
                          <span className="text-lg font-bold tracking-[-0.03em]">{cat.format === "time" ? fmtTime(r.value) : fmtDistance(r.value)}</span>
                        </Link>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <Empty>No marks yet.</Empty>
                )}
              </div>
            );
          })}
        </div>
      </section>
      <p className="text-sm text-ebony/55">Team stats are per player across every match played so far. Times and marks come straight from the results.</p>
    </div>
  );
}
