"use client";

/* What is on a court now and next, kept current by the realtime feed: a match that starts or
   finishes while the page is open moves between "now", "next" and "earlier" by itself. */
import { isInPlay } from "@/lib/portal/format";
import type { Match } from "@/lib/portal/types";
import { useLive } from "./live";
import { MatchCard } from "./MatchCard";
import { Empty, SectionHead } from "./ui";

export function CourtBoard({ matches }: { matches: Match[] }) {
  const { updates } = useLive();
  const current = matches.map((m) => {
    const u = updates[m.id];
    return u && u.version >= m.version ? { ...m, ...u } : m;
  });
  const byTime = (a: Match, b: Match) => a.scheduled_at.localeCompare(b.scheduled_at);
  const now = current.filter((m) => isInPlay(m.status)).sort(byTime);
  const next = current.filter((m) => m.status === "scheduled").sort(byTime).slice(0, 4);
  const earlier = current
    .filter((m) => m.status === "final")
    .sort((a, b) => (b.ended_at ?? "").localeCompare(a.ended_at ?? ""))
    .slice(0, 4);
  const off = current.filter((m) => m.status === "postponed" || m.status === "cancelled").sort(byTime);

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
      <section className="lg:col-span-2">
        <SectionHead title="on now" />
        {now.length ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {now.map((m) => (
              <MatchCard key={m.id} match={initialOf(matches, m.id)} />
            ))}
          </div>
        ) : (
          <Empty>Nothing on this court right now.{next[0] ? " The next match is below." : ""}</Empty>
        )}
      </section>
      <section>
        <SectionHead title="next here" />
        {next.length ? (
          <div className="grid grid-cols-1 gap-3">
            {next.map((m) => (
              <MatchCard key={m.id} match={initialOf(matches, m.id)} compact showDay />
            ))}
          </div>
        ) : (
          <Empty>No more matches scheduled on this court.</Empty>
        )}
        {off.length ? (
          <div className="mt-4 grid grid-cols-1 gap-3">
            {off.map((m) => (
              <MatchCard key={m.id} match={initialOf(matches, m.id)} compact showDay />
            ))}
          </div>
        ) : null}
      </section>
      <section>
        <SectionHead title="earlier here" />
        {earlier.length ? (
          <div className="grid grid-cols-1 gap-3">
            {earlier.map((m) => (
              <MatchCard key={m.id} match={initialOf(matches, m.id)} compact showDay />
            ))}
          </div>
        ) : (
          <Empty>No results on this court yet.</Empty>
        )}
      </section>
    </div>
  );
}

/* MatchCard applies the live update itself, so it gets the server's copy. */
const initialOf = (matches: Match[], id: string) => matches.find((m) => m.id === id) as Match;
