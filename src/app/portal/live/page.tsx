import type { Metadata } from "next";
import { getAllMatches } from "@/lib/portal/data";
import { isInPlay } from "@/lib/portal/format";
import { MatchCard } from "@/components/portal/MatchCard";
import { Empty, SectionHead } from "@/components/portal/ui";
import { LiveList } from "@/components/portal/LiveList";

export const metadata: Metadata = { title: "Live now" };

export default async function LivePage() {
  const matches = await getAllMatches();
  const inPlay = matches.filter((m) => isInPlay(m.status));
  const soon = matches.filter((m) => m.status === "scheduled").slice(0, 6);
  return (
    <div className="grid grid-cols-1 gap-12">
      <section>
        <h1 className="ssl-display mb-6 text-[clamp(2.4rem,6vw,4.6rem)]">live now</h1>
        {/* the list also picks up matches that start while the page is open */}
        <LiveList initial={inPlay} candidates={soon} />
      </section>
      <section>
        <SectionHead title="starting soon" />
        {soon.length ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {soon.map((m) => (
              <MatchCard key={m.id} match={m} showDay />
            ))}
          </div>
        ) : (
          <Empty>No more matches scheduled.</Empty>
        )}
      </section>
    </div>
  );
}
