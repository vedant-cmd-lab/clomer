import type { Metadata } from "next";
import Link from "next/link";
import { getAllMatches, getDirectory } from "@/lib/portal/data";
import { isInPlay } from "@/lib/portal/format";

export const metadata: Metadata = { title: "Sports" };

export default async function SportsPage() {
  const [dir, matches] = await Promise.all([getDirectory(), getAllMatches()]);
  const sportOf = new Map(dir.categories.map((c) => [c.id, c.sport_id]));
  return (
    <div>
      <h1 className="ssl-display mb-8 text-[clamp(2.4rem,6vw,4.6rem)]">the sports</h1>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {dir.sports.map((s) => {
          const ms = matches.filter((m) => sportOf.get(m.category_id) === s.id);
          const live = ms.filter((m) => isInPlay(m.status)).length;
          const done = ms.filter((m) => m.status === "final").length;
          return (
            <li key={s.id}>
              <Link href={`/portal/sports/${s.slug}`} className="flex h-full flex-col justify-between gap-6 rounded-md p-5 transition hover:-translate-y-0.5" style={{ background: s.surface, color: s.on_surface }}>
                <span className="ssl-display text-[clamp(2rem,4vw,2.8rem)]">{s.name}</span>
                <span className="flex items-center justify-between gap-3 text-sm font-semibold">
                  <span className="opacity-85">
                    {done} of {ms.length} played
                  </span>
                  {live ? <span className="rounded-[3px] bg-pen px-2 py-0.5 text-xs font-bold text-white">{live} live</span> : null}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
