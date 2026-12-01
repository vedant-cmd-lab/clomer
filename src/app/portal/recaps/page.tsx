import type { Metadata } from "next";
import Link from "next/link";
import { getPublicRecaps } from "@/lib/portal/recap-server";
import { dayLabel } from "@/lib/portal/format";
import { RefreshOn } from "@/components/portal/live";
import { Empty } from "@/components/portal/ui";

export const metadata: Metadata = { title: "Daily recaps" };

export default async function RecapsPage() {
  const recaps = (await getPublicRecaps()).sort((a, b) => b.day - a.day);
  return (
    <div className="max-w-4xl">
      <RefreshOn topics={["announcements"]} />
      <p className="ssl-label text-clay">The story of each day</p>
      <h1 className="ssl-display mt-2 mb-8 text-[clamp(2.4rem,6vw,4.6rem)]">daily recaps</h1>
      {recaps.length ? (
        <ol className="grid grid-cols-1 gap-4">
          {recaps.map((r) => (
            <li key={r.day}>
              <Link href={`/portal/recaps/${r.day}`} className="group block rounded-md bg-paint p-5 ring-1 ring-ebony/10 hover:ring-ebony/40">
                <p className="ssl-label text-[0.68rem] text-clay">{dayLabel(r.day)}</p>
                <h2 className="ssl-display mt-1 text-[clamp(1.5rem,3vw,2.1rem)] group-hover:text-clay">{r.title}</h2>
                <p className="mt-2 line-clamp-3 text-ebony/75">{r.body.split(/\n\s*\n/)[0]}</p>
                <span className="mt-3 inline-block font-bold lowercase shadow-[inset_0_-3px_0_currentColor]">read the recap →</span>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <Empty>The first recap goes up after day 1’s results.</Empty>
      )}
    </div>
  );
}
