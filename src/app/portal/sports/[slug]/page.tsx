import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAllMatches, getDirectory, getLedger } from "@/lib/portal/data";
import { isMultiSide, lookup } from "@/lib/portal/format";
import type { Match, StageKind } from "@/lib/portal/types";
import { MatchCard } from "@/components/portal/MatchCard";
import { Place, SectionHead } from "@/components/portal/ui";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const dir = await getDirectory();
  return { title: dir.sports.find((s) => s.slug === slug)?.name ?? "Sport" };
}

const ORDER: StageKind[] = ["heat", "quarterfinal", "semifinal", "bronze", "final"];
const COLUMN: Record<StageKind, string> = { heat: "heats", quarterfinal: "quarter-finals", semifinal: "semi-finals", bronze: "bronze", final: "final" };

export default async function SportPage({ params }: { params: Params }) {
  const { slug } = await params;
  const [dir, matches, ledger] = await Promise.all([getDirectory(), getAllMatches(), getLedger()]);
  const sport = dir.sports.find((s) => s.slug === slug);
  if (!sport) notFound();
  const look = lookup(dir);
  const cats = dir.categories.filter((c) => c.sport_id === sport.id);

  return (
    <div className="grid grid-cols-1 gap-12">
      <section className="bleed -mt-6 pt-10 pb-10" style={{ background: sport.surface, color: sport.on_surface }}>
        <Link href="/portal/sports" className="ssl-label text-[0.7rem] opacity-80 hover:underline">
          All sports
        </Link>
        <h1 className="ssl-display mt-3 text-[clamp(2.8rem,8vw,6rem)]">{sport.name}</h1>
        <p className="mt-3 text-lg font-semibold opacity-90">{sport.rules.label}</p>
      </section>

      {cats.map((cat) => {
        const ms = matches.filter((m) => m.category_id === cat.id);
        const podium = ledger.filter((l) => l.category_id === cat.id).sort((a, b) => a.place - b.place);
        const stages = ORDER.filter((st) => ms.some((m) => m.stage === st));
        const byStage = (st: StageKind) => ms.filter((m) => m.stage === st);
        return (
          <section key={cat.id}>
            <SectionHead title={cat.event ? `${cat.event}, ${cat.gender}` : cat.gender} label={cat.name} />
            {podium.length ? (
              <ul className="mb-6 flex flex-wrap gap-2">
                {podium.map((p) => {
                  const n = look.sideName(p);
                  return (
                    <li key={p.result_id}>
                      <Link href={`/portal/matches/${p.match_id}`} className="flex items-center gap-2 rounded-md bg-paint px-3 py-2 ring-1 ring-ebony/10 hover:ring-ebony/40">
                        <Place place={p.place} />
                        <span className="font-semibold">{n.primary}</span>
                        {n.secondary ? <span className="text-sm text-ebony/60">{n.school?.short_name}</span> : null}
                        <span className="text-sm font-bold text-clay">+{p.points}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : null}
            {isMultiSide(cat.format) ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {ms.map((m) => (
                  <MatchCard key={m.id} match={m} showDay />
                ))}
              </div>
            ) : (
              /* bracket: one column per round, scrolling sideways on phones */
              <div className="bleed overflow-x-auto pb-2">
                <div className="grid min-w-[880px] grid-cols-4 gap-4">
                  {(["quarterfinal", "semifinal", "final"] as const).map((st) => (
                    <Column key={st} title={COLUMN[st]} matches={byStage(st)} />
                  ))}
                  <Column title="bronze" matches={byStage("bronze")} />
                </div>
              </div>
            )}
            {!stages.length ? <p className="text-ebony/60">No matches yet.</p> : null}
          </section>
        );
      })}
    </div>
  );
}

function Column({ title, matches }: { title: string; matches: Match[] }) {
  return (
    <div className="flex flex-col">
      <h3 className="ssl-label mb-2 text-[0.7rem] text-ebony/60">{title}</h3>
      <div className="flex flex-1 flex-col justify-around gap-3">
        {matches.map((m) => (
          <MatchCard key={m.id} match={m} compact showDay />
        ))}
      </div>
    </div>
  );
}
