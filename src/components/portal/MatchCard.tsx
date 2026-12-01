"use client";

/* A match as a card: category, stage, place and time, each side with its live score.
   Cards update themselves from the page's realtime feed. */
import Link from "next/link";
import { useState } from "react";
import { clock, detail, eventDay, headline, isInPlay, isMultiSide, orderedSides } from "@/lib/portal/format";
import type { Match } from "@/lib/portal/types";
import { useLive, useLiveMatch } from "./live";
import { Place, StatusPill } from "./ui";

/* Flashes when the value changes after first render. */
function Flash({ value, className }: { value: string; className?: string }) {
  const [prev, setPrev] = useState(value);
  const [key, setKey] = useState(0);
  if (prev !== value) {
    setPrev(value);
    setKey(key + 1);
  }
  return (
    <span key={key} className={`${key ? "score-flash" : ""} rounded-[3px] px-1 ${className ?? ""}`}>
      {value}
    </span>
  );
}

export function MatchCard({ match: initial, href, compact, showDay }: { match: Match; href?: string; compact?: boolean; showDay?: boolean }) {
  const match = useLiveMatch(initial);
  const { look } = useLive();
  const cat = look.category(match.category_id);
  const sport = look.sportOf(match.category_id);
  const court = match.court_id ? look.courts.get(match.court_id) : undefined;
  const multi = isMultiSide(cat.format);
  const sides = orderedSides(cat.format, match);
  const shown = multi && compact ? sides.slice(0, 3) : sides;
  const day = eventDay(match.scheduled_at);
  const live = isInPlay(match.status);

  return (
    <Link
      href={href ?? `/portal/matches/${match.id}`}
      className={`group flex h-full min-w-0 flex-col rounded-md bg-paint text-ebony shadow-[0_1px_0_rgba(18,18,18,0.08)] ring-1 ring-ebony/10 transition hover:-translate-y-0.5 hover:ring-ebony/40 ${live ? "ring-2 ring-pen/70" : ""}`}
    >
      <div className="flex items-start justify-between gap-3 rounded-t-md px-4 pt-3 pb-2" style={{ boxShadow: `inset 0 4px 0 ${sport.surface}` }}>
        <div className="min-w-0">
          <p className="ssl-label truncate text-[0.68rem] opacity-70">
            {showDay && day ? `Day ${day} · ` : ""}
            {clock(match.scheduled_at)} · {court?.name ?? "Court to be confirmed"}
          </p>
          <p className="mt-1 truncate text-[0.95rem] font-bold tracking-[-0.02em]">
            {cat.name} <span className="font-semibold text-ebony/60">· {match.label}</span>
          </p>
        </div>
        <StatusPill status={match.status} period={match.period} />
      </div>
      <ul className="flex flex-1 flex-col justify-center gap-1 px-4 pt-1 pb-3">
        {shown.map((s) => {
          const other = sides.find((o) => o.slot !== s.slot);
          const name = look.sideName(s);
          const lead = match.status === "final" ? s.is_winner : false;
          const score = headline(cat.format, s.score, other?.score, match.status);
          const more = detail(cat.format, s.score);
          return (
            <li key={s.slot} className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2">
                {multi && match.status === "final" ? <Place place={s.place} /> : null}
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: name.school?.colour ?? "#c9ced6" }} aria-hidden />
                <span className={`min-w-0 truncate ${lead ? "font-bold" : "font-medium"} ${!s.school_id ? "text-ebony/45 italic" : ""}`}>
                  {name.primary}
                  {name.secondary ? <span className="ml-1.5 text-sm font-normal text-ebony/55">{name.secondary}</span> : null}
                </span>
              </span>
              {match.status !== "scheduled" && match.status !== "postponed" && match.status !== "cancelled" ? (
                <span className="flex shrink-0 items-baseline gap-2 text-right">
                  {more && !multi ? <span className="text-xs font-medium text-ebony/55">{more}</span> : null}
                  <Flash value={score} className={`text-lg font-bold tracking-[-0.03em] ${lead ? "text-clay" : ""}`} />
                </span>
              ) : null}
            </li>
          );
        })}
        {multi && compact && sides.length > 3 ? <li className="text-xs font-medium text-ebony/50">+ {sides.length - 3} more in the field</li> : null}
      </ul>
    </Link>
  );
}
