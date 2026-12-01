"use client";

/* A match's scoring log. New entries arrive on the match's own realtime channel. */
import { useEffect, useState } from "react";
import { getBrowserClient } from "@/lib/supabase/browser";
import { ago, headline } from "@/lib/portal/format";
import type { MatchUpdate, ScoreEvent, ScoreFormat, Side } from "@/lib/portal/types";
import { useLive } from "./live";
import { Empty } from "./ui";

const KIND: Record<ScoreEvent["kind"], string> = {
  start: "Match started",
  score: "Score",
  status: "Status changed",
  undo: "Score taken back",
  final: "Final result",
  reopen: "Result reopened for correction",
  reschedule: "Rescheduled",
};

export function Timeline({ matchId, format, initial, sides }: { matchId: string; format: ScoreFormat; initial: ScoreEvent[]; sides: Side[] }) {
  const [events, setEvents] = useState(initial);
  const { look } = useLive();

  useEffect(() => {
    const db = getBrowserClient();
    const channel = db
      .channel(`match:${matchId}`)
      .on("broadcast", { event: "match" }, ({ payload }) => {
        const ev = (payload as MatchUpdate).event;
        if (!ev) return;
        setEvents((prev) => (prev.some((e) => e.id === ev.id) ? prev : [ev, ...prev]));
      })
      .subscribe();
    return () => {
      db.removeChannel(channel);
    };
  }, [matchId]);

  if (!events.length) return <Empty>Nothing yet. The log fills in once the match starts.</Empty>;
  const short = (slot: number) => {
    const s = sides.find((x) => x.slot === slot);
    const n = s ? look.sideName(s) : null;
    return n?.school?.short_name ?? `#${slot}`;
  };

  return (
    <ol className="grid grid-cols-1 gap-2">
      {events.map((e) => {
        const snap = e.snapshot;
        const line =
          snap.sides.length === 2
            ? snap.sides.map((s, i) => `${short(s.slot)} ${headline(format, s.score, snap.sides[1 - i]?.score, snap.status)}`).join("  ·  ")
            : `${snap.sides.filter((s) => Object.keys(s.score ?? {}).length).length} of ${snap.sides.length} marks in`;
        return (
          <li key={e.id} className={`grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3 rounded-md bg-paint px-4 py-2.5 ring-1 ring-ebony/10 ${e.reverted_at ? "opacity-50" : ""}`}>
            <time className="text-xs font-semibold text-ebony/55" dateTime={e.created_at} suppressHydrationWarning>
              {ago(e.created_at)}
            </time>
            <div className="min-w-0">
              <p className="text-sm font-bold">
                {e.reverted_at ? <s>{KIND[e.kind]}</s> : KIND[e.kind]}
                {snap.period && e.kind === "score" ? <span className="font-medium text-ebony/60"> · {snap.period}</span> : null}
              </p>
              {e.kind !== "status" && e.kind !== "reschedule" ? <p className="truncate text-sm text-ebony/75">{line}</p> : null}
              {e.note && e.kind !== "undo" ? <p className="text-sm text-ebony/60">“{e.note}”</p> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
