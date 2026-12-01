"use client";

/* Realtime for the portal. One subscription per page to the "live" broadcast topic keeps every
   match card current; pages that show standings or announcements re-render on their topics. */
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { getBrowserClient } from "@/lib/supabase/browser";
import { lookup, type Lookup } from "@/lib/portal/format";
import type { Directory, Match, MatchUpdate } from "@/lib/portal/types";

type Live = { dir: Directory; look: Lookup; updates: Record<string, MatchUpdate>; connected: boolean };
const LiveContext = createContext<Live | null>(null);

export function LiveProvider({ dir, children }: { dir: Directory; children: ReactNode }) {
  const [updates, setUpdates] = useState<Record<string, MatchUpdate>>({});
  const [connected, setConnected] = useState(false);
  const router = useRouter();
  const known = useMemo(() => new Set(dir.schools.map((s) => s.id)), [dir.schools]);
  const joins = useRef(0);

  useEffect(() => {
    const db = getBrowserClient();
    const channel = db
      .channel("live")
      .on("broadcast", { event: "match" }, ({ payload }) => {
        const u = payload as MatchUpdate;
        setUpdates((prev) => (prev[u.id] && prev[u.id].version > u.version ? prev : { ...prev, [u.id]: u }));
        /* a side filled in by an earlier round may name a school this page has not loaded */
        if (u.sides.some((s) => s.school_id && !known.has(s.school_id))) router.refresh();
      })
      .subscribe((status) => {
        setConnected(status === "SUBSCRIBED");
        /* after a dropped connection, reload so nothing missed while offline is lost */
        if (status === "SUBSCRIBED" && joins.current++ > 0) router.refresh();
      });
    return () => {
      db.removeChannel(channel);
    };
  }, [router, known]);

  const value = useMemo(() => ({ dir, look: lookup(dir), updates, connected }), [dir, updates, connected]);
  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

export function useLive() {
  const ctx = useContext(LiveContext);
  if (!ctx) throw new Error("useLive must be used inside LiveProvider");
  return ctx;
}

/** The freshest copy of a match: the server's, or a newer realtime update. */
export function useLiveMatch(match: Match): Match {
  const { updates } = useLive();
  const u = updates[match.id];
  if (!u || u.version < match.version) return match;
  return { ...match, ...u, sides: u.sides.map((s) => ({ ...s, score: s.score ?? {} })) };
}

/** Re-renders the page (fresh server data) when something is broadcast on these topics. */
export function RefreshOn({ topics }: { topics: ("standings" | "announcements")[] }) {
  const router = useRouter();
  const key = topics.join(",");
  useEffect(() => {
    const db = getBrowserClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 400);
    };
    const channels = key.split(",").map((t) => db.channel(t).on("broadcast", { event: "changed" }, refresh).subscribe());
    return () => {
      clearTimeout(timer);
      channels.forEach((c) => db.removeChannel(c));
    };
  }, [key, router]);
  return null;
}

export function ConnectionDot() {
  const { connected } = useLive();
  return (
    <span className="inline-flex items-center gap-1.5 ssl-label text-[0.68rem] opacity-80" title={connected ? "Receiving live updates" : "Connecting to live updates"}>
      <span className={`size-2 rounded-full ${connected ? "bg-leaf live-dot" : "bg-court"}`} />
      {connected ? "live updates on" : "connecting"}
    </span>
  );
}
