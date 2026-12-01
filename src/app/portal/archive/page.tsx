import type { Metadata } from "next";
import Link from "next/link";
import { getArchivedStandings, getEditions } from "@/lib/portal/data";
import { Crest } from "@/components/portal/Crest";
import { Empty } from "@/components/portal/ui";

export const metadata: Metadata = { title: "Season archive" };

const dates = (a: string, b: string) => {
  const f = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", { ...o, timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
  return `${f(a, { day: "numeric" })} to ${f(b, { day: "numeric", month: "long", year: "numeric" })}`;
};

export default async function ArchivePage() {
  const editions = await getEditions();
  const archived = editions.filter((e) => e.status === "archived");
  const podiums = new Map(await Promise.all(archived.map(async (e) => [e.id, (await getArchivedStandings(e.id)).slice(0, 3)] as const)));

  return (
    <div className="max-w-5xl">
      <p className="ssl-label text-clay">Every edition</p>
      <h1 className="ssl-display mt-2 mb-8 text-[clamp(2.4rem,6vw,4.6rem)]">season archive</h1>
      <ol className="grid grid-cols-1 gap-4">
        {editions.map((e) => {
          const top = podiums.get(e.id) ?? [];
          return (
            <li key={e.id}>
              <Link
                href={e.status === "live" ? "/portal/standings" : `/portal/archive/${e.slug}`}
                className={`group grid grid-cols-1 gap-4 rounded-md p-5 ring-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] ${e.is_sample ? "border-2 border-dashed border-ebony/40 bg-court/15 ring-0" : e.status === "live" ? "bg-ebony text-paint ring-ebony" : "bg-paint ring-ebony/10 hover:ring-ebony/40"}`}
              >
                <div className="min-w-0">
                  <p className={`ssl-label text-[0.68rem] ${e.status === "live" ? "text-lime" : "text-clay"}`}>
                    {e.status === "live" ? "This edition · in progress" : e.is_sample ? "Sample edition · fictional" : `${e.ends_on.slice(0, 4)} · archived`}
                  </p>
                  <h2 className="ssl-display mt-1 text-[clamp(1.5rem,3vw,2.2rem)] group-hover:text-clay">{e.name.toLowerCase()}</h2>
                  <p className={`mt-1 ${e.status === "live" ? "text-paint/75" : "text-ebony/65"}`}>
                    {dates(e.starts_on, e.ends_on)} · {e.city}
                  </p>
                  {e.note ? <p className={`mt-3 text-sm ${e.is_sample ? "font-semibold" : ""}`}>{e.note}</p> : null}
                </div>
                {top.length ? (
                  <ol className="grid content-start gap-1.5">
                    {top.map((s) => (
                      <li key={s.school_name} className="grid grid-cols-[1.4rem_auto_minmax(0,1fr)_auto] items-center gap-2">
                        <span className="font-bold text-ebony/50">{s.rank}</span>
                        <Crest school={{ name: s.school_name, short_name: s.school_short, colour: s.school_colour }} size={22} />
                        <span className="truncate font-semibold">{s.school_name}</span>
                        <span className="font-bold">{s.points}</span>
                      </li>
                    ))}
                  </ol>
                ) : e.status === "live" ? (
                  <p className="self-center font-bold lowercase">live standings →</p>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ol>
      {!archived.length ? <Empty>No past editions yet.</Empty> : null}
    </div>
  );
}
