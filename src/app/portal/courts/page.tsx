import type { Metadata } from "next";
import Link from "next/link";
import { getAllMatches, getDirectory } from "@/lib/portal/data";
import { clock, eventDay, isInPlay, lookup } from "@/lib/portal/format";
import { TextLink } from "@/components/portal/ui";

export const metadata: Metadata = { title: "Courts" };

export default async function CourtsPage() {
  const [dir, matches] = await Promise.all([getDirectory(), getAllMatches()]);
  const look = lookup(dir);
  const areas = [...new Set(dir.courts.map((c) => c.area))];
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="ssl-display text-[clamp(2.4rem,6vw,4.6rem)]">courts</h1>
        <TextLink href="/portal/venue">venue guide and map</TextLink>
      </div>
      <div className="mt-8 grid grid-cols-1 gap-10">
        {areas.map((area) => (
          <section key={area}>
            <h2 className="ssl-label mb-3 text-[0.72rem] text-ebony/60">{area}</h2>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {dir.courts
                .filter((c) => c.area === area)
                .map((c) => {
                  const here = matches.filter((m) => m.court_id === c.id);
                  const now = here.find((m) => isInPlay(m.status));
                  const next = here.find((m) => m.status === "scheduled");
                  const sport = c.sport_id ? look.sports.get(c.sport_id) : undefined;
                  return (
                    <li key={c.id}>
                      <Link href={`/portal/courts/${c.slug}`} className="block h-full rounded-md bg-paint px-4 py-3 ring-1 ring-ebony/10 hover:ring-ebony/40" style={{ boxShadow: `inset 4px 0 0 ${sport?.surface ?? "#121212"}` }}>
                        <span className="flex items-center justify-between gap-2">
                          <span className="font-bold">{c.name}</span>
                          {now ? <span className="rounded-[3px] bg-pen px-2 py-0.5 text-[0.68rem] font-bold text-white uppercase">live</span> : null}
                        </span>
                        <span className="mt-1 block truncate text-sm text-ebony/65">
                          {now
                            ? `Now: ${look.category(now.category_id).name}, ${now.label}`
                            : next
                              ? `Next: Day ${eventDay(next.scheduled_at)} ${clock(next.scheduled_at)}, ${look.category(next.category_id).name}`
                              : "Nothing more scheduled"}
                        </span>
                      </Link>
                    </li>
                  );
                })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
