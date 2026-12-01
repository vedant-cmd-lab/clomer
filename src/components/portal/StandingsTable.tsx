"use client";

import Link from "next/link";
import type { Standing } from "@/lib/portal/types";
import { useLive } from "./live";

/* The Baton of Pride table. Each school links to its points ledger, where every point traces to a result. */
export function StandingsTable({ rows, rank, compact }: { rows: Standing[]; rank: Record<string, number>; compact?: boolean }) {
  const { look } = useLive();
  return (
    <table className="w-full border-collapse text-left">
      <thead>
        <tr className="ssl-label text-[0.68rem] text-ebony/60">
          <th className="w-10 pb-2 font-bold">#</th>
          <th className="pb-2 font-bold">School</th>
          {!compact && <th className="hidden pb-2 text-right font-bold sm:table-cell">1st</th>}
          {!compact && <th className="hidden pb-2 text-right font-bold sm:table-cell">2nd</th>}
          {!compact && <th className="hidden pb-2 text-right font-bold sm:table-cell">3rd</th>}
          <th className="pb-2 text-right font-bold">Points</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const s = look.schools.get(r.school_id);
          if (!s) return null;
          const pos = rank[r.school_id];
          return (
            <tr key={r.school_id} className="border-t-2 border-ebony/10">
              <td className="py-2.5 text-sm font-bold text-ebony/60">{pos}</td>
              <td className="py-2.5">
                <Link href={`/portal/schools/${s.slug}#points`} className="flex items-center gap-2 font-semibold hover:text-clay">
                  <span className="size-2.5 shrink-0 rounded-full" style={{ background: s.colour }} aria-hidden />
                  <span className="truncate">{s.name}</span>
                  {!compact && <span className="hidden text-sm font-normal text-ebony/50 md:inline">{s.city}</span>}
                </Link>
              </td>
              {!compact && <td className="hidden py-2.5 text-right sm:table-cell">{r.firsts || "–"}</td>}
              {!compact && <td className="hidden py-2.5 text-right sm:table-cell">{r.seconds || "–"}</td>}
              {!compact && <td className="hidden py-2.5 text-right sm:table-cell">{r.thirds || "–"}</td>}
              <td className="py-2.5 text-right text-lg font-bold tracking-[-0.03em]">{r.points}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
