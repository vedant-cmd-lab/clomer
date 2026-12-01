"use client";

import { isInPlay } from "@/lib/portal/format";
import type { Match } from "@/lib/portal/types";
import { useLive } from "./live";
import { MatchCard } from "./MatchCard";
import { Empty } from "./ui";

/* Matches in play, including ones that start or finish while the page is open. */
export function LiveList({ initial, candidates }: { initial: Match[]; candidates: Match[] }) {
  const { updates } = useLive();
  const all = [...initial, ...candidates.filter((c) => !initial.some((m) => m.id === c.id))];
  const inPlay = all.filter((m) => {
    const u = updates[m.id];
    return isInPlay(u && u.version >= m.version ? u.status : m.status);
  });
  if (!inPlay.length) return <Empty>Nothing is being played right now. Matches appear here the moment they start.</Empty>;
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {inPlay.map((m) => (
        <MatchCard key={m.id} match={m} />
      ))}
    </div>
  );
}
