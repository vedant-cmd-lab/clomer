import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicRecaps } from "@/lib/portal/recap-server";
import { dayLabel } from "@/lib/portal/format";
import type { RecapFacts } from "@/lib/portal/recap";
import { SectionHead, TextLink } from "@/components/portal/ui";

type Props = { params: Promise<{ day: string }> };

async function load(day: string) {
  const n = Number(day);
  if (![1, 2, 3, 4].includes(n)) return null;
  return (await getPublicRecaps()).find((r) => r.day === n) ?? null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const recap = await load((await params).day);
  return { title: recap ? recap.title : "Recap" };
}

/* The facts a recap was written from, if they are in the expected shape. */
function factsOf(raw: unknown): RecapFacts | null {
  const f = raw as Partial<RecapFacts> | null;
  return f && Array.isArray(f.medals) && Array.isArray(f.table) && Array.isArray(f.standouts) ? (f as RecapFacts) : null;
}

export default async function RecapPage({ params }: Props) {
  const recap = await load((await params).day);
  if (!recap) notFound();
  const facts = factsOf(recap.facts);
  const all = await getPublicRecaps();
  const prev = all.find((r) => r.day === recap.day - 1);
  const next = all.find((r) => r.day === recap.day + 1);

  return (
    <article className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <div className="min-w-0">
        <p className="ssl-label text-clay">Daily recap · {dayLabel(recap.day)}</p>
        <h1 className="ssl-display mt-2 text-[clamp(2.2rem,5.4vw,4rem)]">{recap.title}</h1>
        <div className="mt-6 grid max-w-[68ch] gap-4 text-[1.08rem] leading-relaxed text-ebony/90">
          {recap.body.split(/\n\s*\n/).map((p, i) => (
            <p key={i}>{p.trim()}</p>
          ))}
        </div>
        <p className="mt-6 text-sm text-ebony/55">
          {recap.redacted ? "Athletes’ names are hidden at the moment, so this is a version of the recap without them. " : null}
          Written from the day’s recorded results{recap.source === "ai" ? " with the help of an AI model, and checked by the organisers" : recap.source === "edited" ? " and edited by the organisers" : ""}.
        </p>
        <nav className="mt-6 flex flex-wrap gap-x-6 border-t-[3px] border-ebony pt-4">
          {prev ? (
            <Link href={`/portal/recaps/${prev.day}`} className="inline-flex min-h-11 items-center gap-1.5 text-base font-bold lowercase tracking-[-0.03em] shadow-[inset_0_-3px_0_currentColor] hover:text-clay">
              <span aria-hidden>←</span> day {prev.day}
            </Link>
          ) : null}
          <TextLink href="/portal/recaps">all recaps</TextLink>
          {next ? <TextLink href={`/portal/recaps/${next.day}`}>day {next.day}</TextLink> : null}
        </nav>
      </div>

      {facts ? (
        <aside className="grid min-w-0 content-start gap-8">
          {facts.table.length ? (
            <section>
              <SectionHead title="the table" label={`After day ${facts.day}`} action={<TextLink href="/portal/standings">standings now</TextLink>} />
              <ol className="grid grid-cols-1">
                {facts.table.map((t) => (
                  <li key={t.school} className="grid grid-cols-[1.8rem_minmax(0,1fr)_auto] items-baseline gap-2 border-b border-ebony/10 py-2">
                    <span className="font-bold text-ebony/50">{t.rank}</span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{t.school}</span>
                      <span className="text-sm text-ebony/60">
                        +{t.pointsToday} on day {facts.day}
                        {t.change > 0 ? <span className="ml-1.5 font-bold text-turf">▲ {t.change}</span> : t.change < 0 ? <span className="ml-1.5 font-bold text-pen">▼ {-t.change}</span> : null}
                      </span>
                    </span>
                    <span className="text-lg font-bold">{t.points}</span>
                  </li>
                ))}
              </ol>
              {facts.climber ? (
                <p className="mt-2 text-sm text-ebony/70">
                  Biggest climber: <b>{facts.climber.school}</b>, {facts.climber.from} → {facts.climber.to}.
                </p>
              ) : null}
            </section>
          ) : null}
          {facts.medals.length ? (
            <section>
              <SectionHead title="medal results" label={`${facts.titlesDecided ?? 0} titles · ${facts.medalsDecided} medals`} />
              <ul className="grid grid-cols-1">
                {facts.medals.map((m) => (
                  <li key={m.matchId}>
                    <Link href={`/portal/matches/${m.matchId}`} className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-2 border-b border-ebony/10 py-2 hover:text-clay">
                      <span className={`inline-flex h-6 min-w-14 items-center justify-center rounded-[3px] px-1.5 text-xs font-bold ${m.medal === "gold" ? "bg-[#E8B931]" : "bg-[#C98A55]"}`}>{m.medal === "gold" ? "title" : "bronze"}</span>
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{m.winner}</span>
                        <span className="block truncate text-sm text-ebony/60">
                          {m.event}
                          {m.score ? ` · ${m.score}` : ""}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {facts.standouts.length ? (
            <section>
              <SectionHead title="standouts" />
              <ul className="grid grid-cols-1">
                {facts.standouts.map((s, i) => (
                  <li key={i}>
                    <Link href={`/portal/matches/${s.matchId}`} className="block border-b border-ebony/10 py-2 hover:text-clay">
                      <span className="block font-semibold">{s.who}</span>
                      <span className="block text-sm text-ebony/65">{s.what}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </aside>
      ) : null}
    </article>
  );
}
