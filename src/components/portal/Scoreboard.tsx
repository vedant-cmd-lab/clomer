"use client";

/* The large scoreboard on a match page, kept live by the realtime feed. */
import { detail, fmtDistance, fmtTime, headline, isMultiSide, orderedSides, setsWon } from "@/lib/portal/format";
import type { Match } from "@/lib/portal/types";
import { useLive, useLiveMatch } from "./live";
import { Place, StatusPill } from "./ui";

export function Scoreboard({ match: initial }: { match: Match }) {
  const match = useLiveMatch(initial);
  const { look } = useLive();
  const cat = look.category(match.category_id);
  const sides = orderedSides(cat.format, match);
  const started = !["scheduled", "postponed", "cancelled"].includes(match.status);

  if (isMultiSide(cat.format)) {
    return (
      <div className="rounded-md bg-paint p-4 text-ebony sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <span className="ssl-label text-[0.7rem] text-ebony/60">{cat.format === "time" ? "Lane by lane" : "Best jump"}</span>
          <StatusPill status={match.status} period={match.period} />
        </div>
        <ol className="grid grid-cols-1 gap-1">
          {sides.map((s) => {
            const n = look.sideName(s);
            return (
              <li key={s.slot} className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-3 border-t-2 border-ebony/10 py-2">
                <span>{match.status === "final" ? <Place place={s.place} /> : <span className="text-sm font-bold text-ebony/50">#{s.slot}</span>}</span>
                <span className="min-w-0">
                  <span className="block truncate font-bold">{n.primary}</span>
                  {n.secondary ? <span className="block truncate text-sm text-ebony/60">{n.secondary}</span> : null}
                </span>
                <span className="text-xl font-bold tracking-[-0.03em]">{cat.format === "time" ? fmtTime(s.score.time_ms) : fmtDistance(s.score.cm)}</span>
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  const [a, b] = sides;
  const sets = cat.format === "sets" ? [a?.score.sets ?? [], b?.score.sets ?? []] : null;
  const won = sets ? setsWon(sets[0], sets[1], match.status === "final") : null;
  return (
    <div className="rounded-md bg-paint p-4 text-ebony sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <span className="ssl-label text-[0.7rem] text-ebony/60">{look.sportOf(match.category_id).rules.label}</span>
        <StatusPill status={match.status} period={match.period} />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 sm:gap-6">
        {[a, b].map((s, i) => {
          if (!s) return <span key={i} />;
          const n = look.sideName(s);
          const other = i === 0 ? b : a;
          return (
            <div key={s.slot} className={`min-w-0 ${i === 1 ? "order-3 text-right" : ""}`}>
              <span className="mb-2 inline-block size-3 rounded-full" style={{ background: n.school?.colour ?? "#c9ced6" }} aria-hidden />
              <p className={`text-[clamp(1.05rem,2.4vw,1.6rem)] leading-tight font-bold tracking-[-0.03em] ${s.is_winner ? "text-clay" : ""}`}>{n.primary}</p>
              {n.secondary ? <p className="truncate text-sm text-ebony/60">{n.secondary}</p> : null}
              {started ? (
                <p className="mt-3 text-[clamp(2.8rem,9vw,5.5rem)] leading-none font-bold tracking-[-0.05em]">
                  {headline(cat.format, s.score, other?.score, match.status)}
                </p>
              ) : null}
              {started && detail(cat.format, s.score) ? <p className="mt-1 text-sm font-semibold text-ebony/60">{detail(cat.format, s.score)}</p> : null}
            </div>
          );
        })}
        <span className="order-2 ssl-display text-2xl text-ebony/30">{started ? "–" : "v"}</span>
      </div>
      {sets && sets[0].length ? (
        <table className="mt-5 w-full max-w-md text-sm">
          <thead>
            <tr className="ssl-label text-[0.66rem] text-ebony/50">
              <th className="text-left font-bold">{look.sportOf(match.category_id).rules.period_name === "set" ? "Set" : "Game"}</th>
              {sets[0].map((_, i) => (
                <th key={i} className="text-right font-bold">{i + 1}</th>
              ))}
              <th className="text-right font-bold">Won</th>
            </tr>
          </thead>
          <tbody>
            {[a, b].map((s, i) => (
              <tr key={s.slot} className="border-t border-ebony/10">
                <td className="py-1 pr-3 font-semibold">{look.sideName(s).primary}</td>
                {sets[i].map((v, k) => (
                  <td key={k} className={`py-1 text-right ${v > (sets[1 - i][k] ?? 0) ? "font-bold" : "text-ebony/60"}`}>{v}</td>
                ))}
                <td className="py-1 text-right font-bold">{won?.[i]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </div>
  );
}
