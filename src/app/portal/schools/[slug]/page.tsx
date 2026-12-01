import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAllMatches, getDirectory, getLedger, getRevokedResults, getStandings, ranks } from "@/lib/portal/data";
import { ago, lookup } from "@/lib/portal/format";
import { MatchCard } from "@/components/portal/MatchCard";
import { RefreshOn } from "@/components/portal/live";
import { Empty, Place, SectionHead } from "@/components/portal/ui";
import { followSchool, unfollowSchool } from "@/app/portal/follow-actions";
import { getFollowedSlug } from "@/lib/portal/follow";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const dir = await getDirectory();
  return { title: dir.schools.find((s) => s.slug === slug)?.name ?? "School" };
}

export default async function SchoolPage({ params }: { params: Params }) {
  const { slug } = await params;
  const dir = await getDirectory();
  const school = dir.schools.find((s) => s.slug === slug);
  if (!school) notFound();
  const [matches, ledger, corrections, standings] = await Promise.all([getAllMatches(), getLedger(school.id), getRevokedResults({ schoolId: school.id }), getStandings()]);
  const look = lookup(dir);
  const mine = matches.filter((m) => m.sides.some((s) => s.school_id === school.id));
  const total = ledger.reduce((n, l) => n + l.points, 0);
  const rank = ranks(standings)[school.id];
  const upcoming = mine.filter((m) => m.status !== "final");
  const played = mine.filter((m) => m.status === "final").reverse();
  const athletes = dir.athletes.filter((a) => a.school_id === school.id);
  const following = (await getFollowedSlug()) === school.slug;

  return (
    <div className="grid grid-cols-1 gap-12">
      <RefreshOn topics={["standings"]} />
      <section className="bleed -mt-6 bg-ebony pt-10 pb-10 text-paint">
        <Link href="/portal/schools" className="ssl-label text-[0.7rem] text-paint/70 hover:underline">
          All schools
        </Link>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
          <div className="flex items-center gap-4">
            <span className="grid size-16 shrink-0 place-items-center rounded-md text-lg font-bold text-white" style={{ background: school.colour }}>
              {school.short_name}
            </span>
            <div>
              <h1 className="ssl-display text-[clamp(2.2rem,5.6vw,4.2rem)]">{school.name}</h1>
              <p className="mt-1 font-semibold text-paint/70">{school.city}</p>
              {following ? (
                <form action={unfollowSchool} className="mt-3 flex items-center gap-3">
                  <span className="rounded-[3px] bg-lime px-2.5 py-1 text-sm font-bold text-ebony">✓ following</span>
                  <button className="min-h-11 text-sm font-bold lowercase underline">stop</button>
                </form>
              ) : (
                <form action={followSchool} className="mt-3">
                  <input type="hidden" name="school" value={school.slug} />
                  <button className="min-h-11 rounded-[3px] bg-paint px-3 text-sm font-bold lowercase text-ebony hover:bg-lime">follow this school</button>
                </form>
              )}
            </div>
          </div>
          <a href="#points" className="text-right">
            <span className="block text-[clamp(3rem,8vw,5rem)] leading-none font-bold tracking-[-0.05em] text-lime">{total}</span>
            <span className="ssl-label text-[0.7rem] text-paint/70">points · #{rank} of 50</span>
          </a>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="grid grid-cols-1 content-start gap-12">
          <section>
            <SectionHead title="coming up" />
            {upcoming.length ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {upcoming.map((m) => (
                  <MatchCard key={m.id} match={m} compact showDay />
                ))}
              </div>
            ) : (
              <Empty>No more matches for {school.short_name}.</Empty>
            )}
          </section>
          <section>
            <SectionHead title="results" />
            {played.length ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {played.map((m) => (
                  <MatchCard key={m.id} match={m} compact showDay />
                ))}
              </div>
            ) : (
              <Empty>No results yet.</Empty>
            )}
          </section>
        </div>

        <div className="grid grid-cols-1 content-start gap-12">
          <section id="points" className="scroll-mt-32">
            <SectionHead title="every point" label="Points ledger" />
            {ledger.length ? (
              <ul className="grid grid-cols-1 gap-2">
                {ledger.map((l) => {
                  const cat = look.category(l.category_id);
                  const athlete = l.athlete_id ? look.athletes.get(l.athlete_id) : null;
                  return (
                    <li key={l.result_id}>
                      <Link href={`/portal/matches/${l.match_id}`} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-md bg-paint px-4 py-2.5 ring-1 ring-ebony/10 hover:ring-ebony/40">
                        <Place place={l.place} />
                        <span className="min-w-0">
                          <span className="block truncate font-semibold">{cat.name}</span>
                          <span className="block truncate text-sm text-ebony/60">
                            {athlete ? `${athlete.display_name} · ` : ""}
                            <span suppressHydrationWarning>{ago(l.recorded_at)}</span> · see match →
                          </span>
                        </span>
                        <span className="text-lg font-bold">+{l.points}</span>
                      </Link>
                    </li>
                  );
                })}
                <li className="flex justify-between border-t-[3px] border-ebony px-4 pt-3 font-bold">
                  <span>Total</span>
                  <span>{total}</span>
                </li>
              </ul>
            ) : (
              <Empty>No points yet.</Empty>
            )}
            {corrections.length ? (
              <div className="mt-4">
                <p className="ssl-label mb-2 text-[0.68rem] text-ebony/60">Corrected results, kept on record</p>
                <ul className="grid grid-cols-1 gap-1 text-sm text-ebony/60">
                  {corrections.map((c) => (
                    <li key={c.id}>
                      <s>
                        {look.category(c.category_id).name}, place {c.place}
                      </s>{" "}
                      — {c.revoke_reason}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>
          {athletes.length ? (
            <section>
              <SectionHead title="athletes" />
              <ul className="grid grid-cols-1 gap-1.5">
                {athletes.map((a) => (
                  <li key={a.id} className="flex justify-between gap-3 border-b-2 border-ebony/10 pb-1.5">
                    <span className="font-semibold">{a.display_name}</span>
                    <span className="text-sm text-ebony/60">
                      {look.sports.get(a.sport_id)?.name} · class {a.class}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
