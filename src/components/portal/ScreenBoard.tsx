"use client";

/* The big-screen display. Covers the whole window, cycles three panels every 15 seconds and
   updates live: scores from the realtime feed, standings by re-rendering when points change.
   Keys: ← → switch panel, space pauses. */
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { clock, dayLabel, detail, eventDay, headline, isInPlay, isMultiSide, orderedSides } from "@/lib/portal/format";
import type { Match, Standing } from "@/lib/portal/types";
import { useLive, useLiveMatch } from "./live";
import { MEDAL } from "./StandingsTable";
import { Crest } from "./Crest";

const CYCLE_MS = 15_000;
type Panel = "standings" | "live" | "next";

export function ScreenBoard({ standings, rank, live, upcoming, day, demo }: { standings: Standing[]; rank: Record<string, number>; live: Match[]; upcoming: Match[]; day: number; demo: boolean }) {
  const { updates, connected } = useLive();
  const router = useRouter();
  /* matches in play right now, including ones that started after the page loaded */
  const pool = [...live, ...upcoming.filter((u) => !live.some((l) => l.id === u.id))];
  const inPlay = pool.filter((m) => {
    const u = updates[m.id];
    return isInPlay(u && u.version >= m.version ? u.status : m.status);
  });
  const next = upcoming.filter((m) => {
    const u = updates[m.id];
    return (u && u.version >= m.version ? u.status : m.status) === "scheduled";
  });
  const panels: Panel[] = inPlay.length ? ["standings", "live", "next"] : ["standings", "next"];

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [started, setStarted] = useState(0); /* when the current panel began, for the progress bar */
  const current = panels[index % panels.length];
  const go = useCallback((step: number) => {
    setIndex((i) => (i + step + panels.length) % panels.length);
    setStarted(Date.now());
  }, [panels.length]);

  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => go(1), CYCLE_MS);
    return () => clearTimeout(t);
  }, [index, paused, go, started]);

  /* keep the schedule fresh (newly decided sides, later matches) once a minute */
  useEffect(() => {
    const t = setInterval(() => router.refresh(), 60_000);
    return () => clearInterval(t);
  }, [router]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
        setStarted(Date.now());
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  /* the page's own header, banner and footer leave while the big screen is up (and come back after) */
  useEffect(() => {
    document.documentElement.dataset.screen = "";
    return () => {
      delete document.documentElement.dataset.screen;
    };
  }, []);

  /* keep the display awake where the browser allows it */
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const request = () => navigator.wakeLock?.request("screen").then((l) => (lock = l)).catch(() => {});
    request();
    const again = () => document.visibilityState === "visible" && request();
    document.addEventListener("visibilitychange", again);
    return () => {
      document.removeEventListener("visibilitychange", again);
      lock?.release().catch(() => {});
    };
  }, []);

  const fullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
  const title = { standings: "baton of pride", live: `${inPlay.length} live now`, next: "coming up" }[current];

  return (
    <div className="fixed inset-0 z-[100] flex flex-col overflow-hidden bg-ebony text-paint [--u:max(min(1vw,1.78vh),5.5px)]">
      <header className="flex items-center justify-between gap-[calc(var(--u)*2)] bg-clay px-[calc(var(--u)*3)] py-[calc(var(--u)*1.4)]">
        <div className="flex items-center gap-[calc(var(--u)*2)]">
          <span className="ssl-logo w-[calc(var(--u)*11)]" />
          <span className="ssl-display border-l-2 border-paint/60 pl-[calc(var(--u)*2)] text-[calc(var(--u)*3.6)]">{title}</span>
        </div>
        <div className="flex items-center gap-[calc(var(--u)*2.4)]">
          {/* the screen hides the portal's chrome, so it carries its own demo notice */}
          {demo ? <span className="ssl-label whitespace-nowrap rounded-[3px] bg-lime px-[calc(var(--u)*1)] py-[calc(var(--u)*0.4)] text-[calc(var(--u)*1.2)] text-ebony">demo data · invented</span> : null}
          <span className="ssl-label text-[calc(var(--u)*1.4)] text-lime">{dayLabel(day)} · Bengaluru</span>
          <span className={`size-[calc(var(--u)*1.1)] rounded-full ${connected ? "bg-leaf live-dot" : "bg-court"}`} title={connected ? "Live updates on" : "Connecting"} />
          <button onClick={fullscreen} className="rounded-[3px] bg-paint/15 px-[calc(var(--u)*1.2)] py-[calc(var(--u)*0.5)] text-[calc(var(--u)*1.2)] font-bold lowercase hover:bg-paint/30">
            full screen
          </button>
        </div>
      </header>

      <section className="min-h-0 flex-1 px-[calc(var(--u)*3)] py-[calc(var(--u)*2.4)]" aria-live="polite" aria-label={title}>
        {current === "standings" ? <StandingsPanel rows={standings} rank={rank} /> : null}
        {current === "live" ? <LivePanel matches={inPlay} /> : null}
        {current === "next" ? <NextPanel matches={next.slice(0, 8)} /> : null}
      </section>

      <footer className="flex items-center gap-[calc(var(--u)*2)] px-[calc(var(--u)*3)] pb-[calc(var(--u)*1.6)]">
        {panels.map((p, i) => (
          <button key={p} onClick={() => go(i - (index % panels.length))} className="flex-1 text-left" aria-label={`Show ${p}`}>
            <span className={`ssl-label block text-[calc(var(--u)*1.1)] ${p === current ? "text-paint" : "text-paint/40"}`}>{p === "standings" ? "standings" : p === "live" ? "live scores" : "up next"}</span>
            <span className="mt-[calc(var(--u)*0.5)] block h-[calc(var(--u)*0.4)] overflow-hidden rounded-full bg-paint/15">
              {p === current ? <span key={`${index}-${started}-${paused}`} className={`block h-full bg-lime ${paused ? "w-full opacity-40" : "screen-progress"}`} /> : null}
            </span>
          </button>
        ))}
        {paused ? <span className="ssl-label text-[calc(var(--u)*1.1)] text-court">paused</span> : null}
      </footer>
    </div>
  );
}

function StandingsPanel({ rows, rank }: { rows: Standing[]; rank: Record<string, number> }) {
  const { look } = useLive();
  return (
    <ol className="grid h-full grid-cols-1 grid-rows-[repeat(10,minmax(0,1fr))]">
      {rows.map((r) => {
        const s = look.schools.get(r.school_id);
        if (!s) return null;
        return (
          <li key={r.school_id} className="flex min-h-0 items-center gap-[calc(var(--u)*2)] border-b border-paint/10 text-[min(calc(var(--u)*2.6),3.6vh)] leading-tight">
            <span className="w-[calc(var(--u)*4)] font-bold text-paint/55">{rank[r.school_id]}</span>
            {/* the crest's light inner line keeps dark school colours visible on the dark screen */}
            <Crest school={s} size={34} className="h-[min(calc(var(--u)*3.4),4.6vh)] w-auto" />
            <span className="min-w-0 flex-1 truncate font-bold tracking-[-0.03em]">{s.name}</span>
            {(["gold", "silver", "bronze"] as const).map((k) => {
              const n = k === "gold" ? r.firsts : k === "silver" ? r.seconds : r.thirds;
              return (
                <span key={k} className={`grid size-[min(calc(var(--u)*3),4.6vh)] shrink-0 place-items-center rounded-full text-[min(calc(var(--u)*1.7),2.6vh)] font-bold text-ebony ${MEDAL[k].bg} ${n ? "" : "opacity-25"}`}>
                  {n}
                </span>
              );
            })}
            <span className="w-[calc(var(--u)*8)] text-right text-[min(calc(var(--u)*3.2),4.4vh)] font-bold tracking-[-0.05em] text-lime">{r.points}</span>
          </li>
        );
      })}
    </ol>
  );
}

function LivePanel({ matches }: { matches: Match[] }) {
  const cols = matches.length > 4 ? "grid-cols-3" : matches.length > 1 ? "grid-cols-2" : "grid-cols-1";
  return (
    <div className={`grid h-full ${cols} content-center gap-[calc(var(--u)*1.6)] portrait:grid-cols-1 portrait:content-start`}>
      {matches.slice(0, 6).map((m) => (
        <BigMatch key={m.id} match={m} />
      ))}
    </div>
  );
}

function BigMatch({ match: initial }: { match: Match }) {
  const match = useLiveMatch(initial);
  const { look } = useLive();
  const cat = look.category(match.category_id);
  const sport = look.sportOf(match.category_id);
  const sides = orderedSides(cat.format, match).slice(0, isMultiSide(cat.format) ? 3 : 2);
  return (
    <div className="min-w-0 rounded-[calc(var(--u)*0.8)] bg-paint p-[calc(var(--u)*1.8)] text-ebony" style={{ boxShadow: `inset 0 calc(var(--u) * 0.8) 0 ${sport.surface}` }}>
      <div className="flex items-baseline justify-between gap-[calc(var(--u)*1)]">
        <p className="truncate text-[calc(var(--u)*1.9)] font-bold tracking-[-0.03em]">{cat.name}</p>
        <span className="shrink-0 rounded-[3px] bg-pen px-[calc(var(--u)*0.7)] py-[calc(var(--u)*0.2)] text-[calc(var(--u)*1.2)] font-bold text-white uppercase">{match.status === "paused" ? "paused" : match.period ?? "live"}</span>
      </div>
      <p className="ssl-label mt-[calc(var(--u)*0.4)] text-[calc(var(--u)*1.1)] text-ebony/55">
        {match.label} · {look.courts.get(match.court_id ?? -1)?.name}
      </p>
      <ul className="mt-[calc(var(--u)*1.2)] grid grid-cols-1 gap-[calc(var(--u)*0.6)]">
        {sides.map((s) => {
          const n = look.sideName(s);
          const other = sides.find((o) => o.slot !== s.slot);
          const more = detail(cat.format, s.score);
          return (
            <li key={s.slot} className="flex items-center justify-between gap-[calc(var(--u)*1.2)]">
              <span className="flex min-w-0 items-center gap-[calc(var(--u)*0.8)]">
                <Crest school={n.school} size={30} className="h-[calc(var(--u)*2.6)] w-auto" />
                <span className="truncate text-[calc(var(--u)*2.1)] font-semibold">{n.primary}</span>
              </span>
              <span className="flex shrink-0 items-baseline gap-[calc(var(--u)*0.8)]">
                {more ? <span className="text-[calc(var(--u)*1.2)] text-ebony/55">{more}</span> : null}
                <span className="text-[calc(var(--u)*3.6)] leading-none font-bold tracking-[-0.05em]">{headline(cat.format, s.score, other?.score, match.status)}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function NextPanel({ matches }: { matches: Match[] }) {
  const { look } = useLive();
  if (!matches.length) return <p className="ssl-display grid h-full place-items-center text-[calc(var(--u)*4)] text-paint/50">no more matches today</p>;
  return (
    <ol className="grid h-full grid-cols-2 content-start gap-x-[calc(var(--u)*3)] gap-y-[calc(var(--u)*1.4)] portrait:grid-cols-1">
      {matches.map((m) => {
        const cat = look.category(m.category_id);
        const sport = look.sportOf(m.category_id);
        const names = m.sides.filter((s) => s.school_id).map((s) => look.sideName(s).school?.short_name ?? "");
        return (
          <li key={m.id} className="grid grid-cols-[calc(var(--u)*11)_minmax(0,1fr)] items-center gap-[calc(var(--u)*1.6)] border-l-[calc(var(--u)*0.5)] pl-[calc(var(--u)*1.4)]" style={{ borderColor: sport.surface }}>
            <span>
              <span className="block text-[calc(var(--u)*3.4)] leading-none font-bold tracking-[-0.05em] text-lime">{clock(m.scheduled_at)}</span>
              <span className="ssl-label text-[calc(var(--u)*1)] text-paint/55">Day {eventDay(m.scheduled_at)}</span>
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[calc(var(--u)*2)] font-bold tracking-[-0.03em]">
                {cat.name} · {m.label}
              </span>
              <span className="block truncate text-[calc(var(--u)*1.5)] text-paint/70">
                {names.length ? names.join(" v ") : "To be decided"} · {look.courts.get(m.court_id ?? -1)?.name}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
