"use client";

import Link from "next/link";
import type { Standing } from "@/lib/portal/types";
import { useLive } from "./live";

export const MEDAL = {
  gold: { label: "Gold", bg: "bg-[#E8B931]", text: "text-ebony" },
  silver: { label: "Silver", bg: "bg-[#C9CED6]", text: "text-ebony" },
  bronze: { label: "Bronze", bg: "bg-[#C98A55]", text: "text-ebony" },
} as const;

const medalsOf = (r: Standing) => [
  { kind: "gold" as const, n: r.firsts },
  { kind: "silver" as const, n: r.seconds },
  { kind: "bronze" as const, n: r.thirds },
];

/* Three small coloured counts: used on phones and in the compact table. */
export function MedalCounts({ row }: { row: Standing }) {
  return (
    <span className="inline-flex items-center gap-1" aria-label={`${row.firsts} gold, ${row.seconds} silver, ${row.thirds} bronze`}>
      {medalsOf(row).map(({ kind, n }) => (
        <span key={kind} className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[0.7rem] font-bold ${MEDAL[kind].bg} ${MEDAL[kind].text} ${n ? "" : "opacity-35"}`}>
          {n}
        </span>
      ))}
    </span>
  );
}

/* The Baton of Pride table. Each school links to its points ledger, where every point traces to a result.
   by = "points" (default) or "medals"; the order itself comes from the server. */
export function StandingsTable({ rows, rank, compact, by = "points" }: { rows: Standing[]; rank: Record<string, number>; compact?: boolean; by?: "points" | "medals" }) {
  const { look } = useLive();
  const lead = (on: boolean) => (on ? "text-ebony" : "text-ebony/60");
  return (
    <table className="w-full border-collapse text-left">
      <thead>
        <tr className="ssl-label text-[0.68rem] text-ebony/60">
          <th className="w-10 pb-2 font-bold">#</th>
          <th className="pb-2 font-bold">School</th>
          {compact ? (
            <th className="pb-2 text-right font-bold">Medals</th>
          ) : (
            (["gold", "silver", "bronze"] as const).map((k) => (
              <th key={k} className={`hidden w-16 pb-2 text-center font-bold sm:table-cell ${lead(by === "medals")}`}>
                <span className={`inline-block size-2.5 rounded-full align-middle ${MEDAL[k].bg}`} aria-hidden /> {MEDAL[k].label}
              </th>
            ))
          )}
          <th className={`pb-2 text-right font-bold ${lead(by === "points")}`}>Points</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const s = look.schools.get(r.school_id);
          if (!s) return null;
          return (
            <tr key={r.school_id} className="border-t-2 border-ebony/10">
              <td className="py-2.5 text-sm font-bold text-ebony/60">{rank[r.school_id]}</td>
              <td className="py-2.5">
                <Link href={`/portal/schools/${s.slug}#points`} className="flex min-w-0 items-center gap-2 font-semibold hover:text-clay">
                  <span className="size-2.5 shrink-0 rounded-full" style={{ background: s.colour }} aria-hidden />
                  <span className="truncate">{s.name}</span>
                  {!compact && <span className="hidden text-sm font-normal text-ebony/50 md:inline">{s.city}</span>}
                </Link>
                {/* phones: the medal columns collapse into three small counts under the name */}
                {!compact ? (
                  <span className="mt-1 block sm:hidden">
                    <MedalCounts row={r} />
                  </span>
                ) : null}
              </td>
              {compact ? (
                <td className="py-2.5 text-right">
                  <MedalCounts row={r} />
                </td>
              ) : (
                medalsOf(r).map(({ kind, n }) => (
                  <td key={kind} className="hidden py-2.5 text-center sm:table-cell">
                    {n ? (
                      <span className={`inline-flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-sm font-bold ${MEDAL[kind].bg} ${MEDAL[kind].text}`}>{n}</span>
                    ) : (
                      <span className="text-ebony/30">–</span>
                    )}
                  </td>
                ))
              )}
              <td className={`py-2.5 text-right text-lg font-bold tracking-[-0.03em] ${by === "medals" ? "text-ebony/60" : ""}`}>{r.points}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
