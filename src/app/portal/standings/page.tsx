import type { Metadata } from "next";
import Link from "next/link";
import { getPointsRules, getStandings, ranks, sortStandings, type StandingsOrder } from "@/lib/portal/data";
import { RefreshOn } from "@/components/portal/live";
import { StandingsTable } from "@/components/portal/StandingsTable";

export const metadata: Metadata = { title: "Baton of Pride standings" };

type Search = Promise<{ by?: string }>;

export default async function StandingsPage({ searchParams }: { searchParams: Search }) {
  const { by: byParam } = await searchParams;
  const by: StandingsOrder = byParam === "medals" ? "medals" : "points";
  const [standings, rules] = await Promise.all([getStandings(), getPointsRules()]);
  const rows = sortStandings(standings, by);
  const scoring = rules.map((r) => `${r.points} for ${r.place === 1 ? "gold" : r.place === 2 ? "silver" : r.place === 3 ? "bronze" : `${r.place}th place`}`).join(", ");
  const tab = (value: StandingsOrder, label: string) => (
    <Link
      href={value === "points" ? "/portal/standings" : "/portal/standings?by=medals"}
      aria-current={by === value ? "page" : undefined}
      className="inline-flex min-h-10 items-center rounded-[3px] px-3 text-sm font-bold lowercase ring-1 ring-ebony/15 aria-[current=page]:bg-ebony aria-[current=page]:text-paint aria-[current=page]:ring-ebony"
    >
      {label}
    </Link>
  );

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <RefreshOn topics={["standings"]} />
      <section>
        <p className="ssl-label text-clay">Baton of Pride</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <h1 className="ssl-display text-[clamp(2.4rem,6vw,4.6rem)]">standings</h1>
          <nav className="flex gap-1.5" aria-label="Rank by">
            <span className="ssl-label self-center pr-1 text-[0.68rem] text-ebony/60">Rank by</span>
            {tab("points", "points")}
            {tab("medals", "medals")}
          </nav>
        </div>
        <div className="mt-8">
          <StandingsTable rows={rows} rank={ranks(rows, by)} by={by} />
        </div>
      </section>
      <aside className="h-fit rounded-md bg-ebony p-5 text-paint lg:sticky lg:top-32">
        <h2 className="ssl-display text-2xl">how points work</h2>
        <p className="mt-3 text-[0.95rem] text-paint/80">
          Every category awards points for its final places: {scoring}. The school with the most points after day 4 keeps the Baton of Pride for a year.
        </p>
        <p className="mt-3 text-[0.95rem] text-paint/80">
          {by === "points"
            ? "Ties on points are split by most golds, then silvers, then bronzes."
            : "Ranked like a medal table: most golds, then silvers, then bronzes, with points splitting ties. The Baton is still decided on points."}
        </p>
        <p className="mt-3 text-[0.95rem] text-paint/80">
          Open any school to see each point it holds and the match that earned it. Corrected results stay on record, struck through.
        </p>
      </aside>
    </div>
  );
}
