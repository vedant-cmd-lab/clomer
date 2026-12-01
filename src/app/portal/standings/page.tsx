import type { Metadata } from "next";
import { getPointsRules, getStandings, ranks } from "@/lib/portal/data";
import { RefreshOn } from "@/components/portal/live";
import { StandingsTable } from "@/components/portal/StandingsTable";

export const metadata: Metadata = { title: "Baton of Pride standings" };

export default async function StandingsPage() {
  const [standings, rules] = await Promise.all([getStandings(), getPointsRules()]);
  const scoring = rules.map((r) => `${r.points} for ${r.place === 1 ? "1st" : r.place === 2 ? "2nd" : r.place === 3 ? "3rd" : `${r.place}th`}`).join(", ");
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <RefreshOn topics={["standings"]} />
      <section>
        <p className="ssl-label text-clay">Baton of Pride</p>
        <h1 className="ssl-display mt-2 text-[clamp(2.4rem,6vw,4.6rem)]">standings</h1>
        <div className="mt-8">
          <StandingsTable rows={standings} rank={ranks(standings)} />
        </div>
      </section>
      <aside className="h-fit rounded-md bg-ebony p-5 text-paint lg:sticky lg:top-32">
        <h2 className="ssl-display text-2xl">how points work</h2>
        <p className="mt-3 text-[0.95rem] text-paint/80">
          Every category awards points for its final places: {scoring}. The school with the most points after day 4 keeps the Baton of Pride for a year.
        </p>
        <p className="mt-3 text-[0.95rem] text-paint/80">
          Open any school to see each point it holds and the match that earned it. Corrected results stay on record, struck through.
        </p>
        <p className="mt-3 text-[0.95rem] text-paint/80">Ties are split by most 1st places, then 2nd, then 3rd.</p>
      </aside>
    </div>
  );
}
