import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getArchivedRecords, getArchivedStandings, getEditions } from "@/lib/portal/data";
import { article } from "@/lib/portal/format";
import { formatRecord } from "@/lib/portal/records";
import type { ArchivedRecord, ArchivedStanding } from "@/lib/portal/types";
import { Crest } from "@/components/portal/Crest";
import { Empty, SectionHead, TextLink } from "@/components/portal/ui";

/* (StandingsTable is a client module, so its MEDAL colours can't be read here) */
const MEDAL = { gold: { label: "Gold", bg: "bg-[#E8B931]" }, silver: { label: "Silver", bg: "bg-[#C9CED6]" }, bronze: { label: "Bronze", bg: "bg-[#C98A55]" } } as const;

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ by?: string }> };

async function load(slug: string) {
  return (await getEditions()).find((e) => e.slug === slug) ?? null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const e = await load((await params).slug);
  return { title: e ? `${e.name}${e.is_sample ? " (sample)" : ""}` : "Archive" };
}

const crest = (r: Pick<ArchivedStanding, "school_name" | "school_short" | "school_colour">) => ({ name: r.school_name, short_name: r.school_short, colour: r.school_colour });

export default async function ArchivedEdition({ params, searchParams }: Props) {
  const [{ slug }, { by }] = await Promise.all([params, searchParams]);
  const edition = await load(slug);
  if (!edition) notFound();
  if (edition.status === "live") redirect("/portal/standings");
  const [standings, records] = await Promise.all([getArchivedStandings(edition.id), getArchivedRecords(edition.id)]);
  const medals = by === "medals";
  const rows = medals
    ? [...standings].sort((a, b) => b.golds - a.golds || b.silvers - a.silvers || b.bronzes - a.bronzes || b.points - a.points)
    : standings;
  const medalRank = new Map<string, number>();
  rows.forEach((r, i) => {
    const p = rows[i - 1];
    medalRank.set(r.school_name, p && p.golds === r.golds && p.silvers === r.silvers && p.bronzes === r.bronzes && p.points === r.points ? (medalRank.get(p.school_name) as number) : i + 1);
  });
  const marks = records.filter((r) => r.kind === "mark");
  const teams = records.filter((r) => r.kind === "team_score");
  const holder = (r: ArchivedRecord) => (r.kind === "mark" ? (r.athlete_name ?? `${article(r.school_name, true)} ${r.school_name} athlete`) : r.school_name);

  return (
    <div className="grid grid-cols-1 gap-12">
      {edition.is_sample ? (
        <div role="note" className="bleed -mt-6 border-y-4 border-dashed border-ebony bg-court py-4 text-ebony">
          <p className="ssl-label text-[0.72rem]">Sample edition · fictional</p>
          <p className="mt-1 max-w-[70ch] font-semibold">{edition.note ?? "Invented data to show how the archive works."}</p>
        </div>
      ) : null}
      <section>
        <p className="ssl-label text-clay">
          <Link href="/portal/archive" className="hover:underline">Season archive</Link> · {edition.city}
        </p>
        <h1 className="ssl-display mt-2 text-[clamp(2.4rem,6vw,4.6rem)]">{edition.name.toLowerCase()}</h1>
        <p className="mt-2 text-ebony/70">Final standings, medal table and records, as they stood when the edition was archived.</p>
      </section>

      <section>
        <SectionHead
          title={medals ? "medal table" : "final standings"}
          label="Baton of Pride"
          action={
            <div className="flex gap-1" role="group" aria-label="Rank by">
              {[{ v: "points", l: "points" }, { v: "medals", l: "medals" }].map((o) => (
                <Link key={o.v} href={o.v === "points" ? `/portal/archive/${slug}` : `/portal/archive/${slug}?by=medals`} aria-current={(o.v === "medals") === medals ? "true" : undefined} className="inline-flex min-h-10 items-center rounded-[3px] px-3 text-sm font-bold lowercase ring-1 ring-ebony/20 aria-[current=true]:bg-ebony aria-[current=true]:text-paint">
                  {o.l}
                </Link>
              ))}
            </div>
          }
        />
        {rows.length ? (
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="ssl-label border-b-2 border-ebony text-[0.66rem] text-ebony/60">
                <th className="w-10 py-2">#</th>
                <th className="py-2">School</th>
                {(["gold", "silver", "bronze"] as const).map((k) => (
                  <th key={k} className="hidden w-14 py-2 text-center sm:table-cell">
                    <span className={`inline-block size-3 rounded-full ${MEDAL[k].bg}`} aria-label={MEDAL[k].label} />
                  </th>
                ))}
                <th className="w-16 py-2 text-right">Points</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.school_name} className="border-b border-ebony/10">
                  <td className="py-2.5 font-bold text-ebony/55">{medals ? medalRank.get(r.school_name) : r.rank}</td>
                  <td className="py-2.5">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Crest school={crest(r)} size={24} />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{r.school_name}</span>
                        <span className="text-xs text-ebony/55 sm:hidden">
                          {r.golds} gold · {r.silvers} silver · {r.bronzes} bronze
                        </span>
                      </span>
                    </span>
                  </td>
                  {[r.golds, r.silvers, r.bronzes].map((n, i) => (
                    <td key={i} className={`hidden py-2.5 text-center font-semibold sm:table-cell ${n ? "" : "text-ebony/30"}`}>{n}</td>
                  ))}
                  <td className={`py-2.5 text-right text-lg font-bold ${medals ? "text-ebony/60" : ""}`}>{r.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty>No standings were recorded.</Empty>
        )}
      </section>

      <section>
        <SectionHead title="records" label={`Set at ${edition.name}`} action={<TextLink href="/portal/records">this year’s records</TextLink>} />
        {records.length ? (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            {[{ title: "athletics and swimming", list: marks }, { title: "team scores", list: teams }].map((g) => (
              <div key={g.title} className="min-w-0">
                <h3 className="ssl-label mb-2 text-[0.7rem] text-ebony/60">{g.title}</h3>
                <ul className="grid grid-cols-1">
                  {g.list.map((r) => (
                    <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-ebony/10 py-2.5">
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Crest school={crest(r)} size={22} />
                        <span className="min-w-0">
                          <span className="block truncate font-semibold">{r.kind === "mark" ? r.event : r.event.replace(", ", " · ")}</span>
                          <span className="block truncate text-sm text-ebony/60">
                            {holder(r)}
                            {r.kind === "mark" && r.athlete_name ? `, ${r.school_name}` : ""} · {r.match_label}
                          </span>
                        </span>
                      </span>
                      <span className="text-lg font-bold tracking-[-0.03em]">{formatRecord(r.format, r.value)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <Empty>No records were recorded.</Empty>
        )}
      </section>
    </div>
  );
}
