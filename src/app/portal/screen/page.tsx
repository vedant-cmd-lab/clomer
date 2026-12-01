import type { Metadata } from "next";
import { getAllMatches, getDirectory, getStandings, ranks } from "@/lib/portal/data";
import { eventDay, isInPlay } from "@/lib/portal/format";
import { RefreshOn } from "@/components/portal/live";
import { ScreenBoard } from "@/components/portal/ScreenBoard";

export const metadata: Metadata = { title: "Big screen" };

/* For venue displays: full screen, no navigation, cycling standings, live scores and what's next. */
export default async function ScreenPage() {
  const [dir, matches, standings] = await Promise.all([getDirectory(), getAllMatches(), getStandings()]);
  const live = matches.filter((m) => isInPlay(m.status));
  const upcoming = matches.filter((m) => m.status === "scheduled").slice(0, 12);
  const day = eventDay(live[0]?.scheduled_at ?? dir.demoNow ?? matches[0]?.scheduled_at ?? "2027-01-09T09:00:00+05:30") ?? 1;
  const top = standings.slice(0, 10);
  return (
    <>
      <RefreshOn topics={["standings"]} />
      <ScreenBoard standings={top} rank={ranks(standings)} live={live} upcoming={upcoming} day={day} demo={dir.demo} />
    </>
  );
}
