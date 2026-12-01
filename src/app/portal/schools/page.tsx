import type { Metadata } from "next";
import Link from "next/link";
import { getDirectory, getStandings, ranks } from "@/lib/portal/data";

export const metadata: Metadata = { title: "Schools" };

export default async function SchoolsPage() {
  const [dir, standings] = await Promise.all([getDirectory(), getStandings()]);
  const points = new Map(standings.map((s) => [s.school_id, s.points]));
  const rank = ranks(standings);
  return (
    <div>
      <h1 className="ssl-display text-[clamp(2.4rem,6vw,4.6rem)]">50 schools</h1>
      <p className="mt-3 mb-8 text-ebony/70">Every school competing at SSL’27, A to Z.</p>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {dir.schools.map((s) => (
          <li key={s.id}>
            <Link href={`/portal/schools/${s.slug}`} className="flex items-center justify-between gap-3 rounded-md bg-paint px-4 py-3 ring-1 ring-ebony/10 hover:ring-ebony/40">
              <span className="flex min-w-0 items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-[3px] text-xs font-bold text-white" style={{ background: s.colour }}>
                  {s.short_name}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{s.name}</span>
                  <span className="block text-sm text-ebony/55">{s.city}</span>
                </span>
              </span>
              <span className="text-right">
                <span className="block text-lg font-bold tracking-[-0.03em]">{points.get(s.id) ?? 0}</span>
                <span className="ssl-label block text-[0.62rem] text-ebony/50">#{rank[s.id]}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
