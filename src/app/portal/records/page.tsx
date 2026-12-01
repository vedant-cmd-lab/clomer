import type { Metadata } from "next";
import Link from "next/link";
import { getAllMatches, getArchivedRecords, getCurrentEdition, getDirectory, getEditions, getPublicNames } from "@/lib/portal/data";
import { article, dayName, eventDay, lookup } from "@/lib/portal/format";
import { better, currentRecords, formatRecord, recordKey, versusArchive, type CurrentRecord } from "@/lib/portal/records";
import type { ArchivedRecord, Edition } from "@/lib/portal/types";
import { Crest } from "@/components/portal/Crest";
import { RefreshOn } from "@/components/portal/live";
import { Empty, SectionHead } from "@/components/portal/ui";

export const metadata: Metadata = { title: "Records" };

const VERDICT = {
  new: { text: "new best", tone: "bg-lime text-ebony" },
  equal: { text: "equals the best", tone: "bg-court text-ebony" },
  first: { text: "first record", tone: "bg-ebony/10 text-ebony" },
  short: { text: "", tone: "" },
} as const;

export default async function RecordsPage() {
  const [dir, matches, archived, editions, current] = await Promise.all([getDirectory(), getAllMatches(), getArchivedRecords(), getEditions(), getCurrentEdition()]);
  const look = lookup(dir);
  const records = currentRecords(matches, dir);
  const names = await getPublicNames(records.flatMap((r) => (r.athleteId ? [r.athleteId] : [])));
  const editionById = new Map(editions.map((e) => [e.id, e]));

  /* the best from earlier editions, for each event */
  const earlier = new Map<string, ArchivedRecord>();
  for (const a of archived) {
    if (a.edition_id === current?.id) continue;
    const key = recordKey(a.sport_slug, a.event);
    const prev = earlier.get(key);
    if (!prev || better(a.format, a.value, prev.value)) earlier.set(key, a);
  }

  const marks = records.filter((r) => r.kind === "mark").sort((a, b) => a.sportId - b.sportId || a.event.localeCompare(b.event));
  const teams = records.filter((r) => r.kind === "team_score").sort((a, b) => a.sportId - b.sportId || a.event.localeCompare(b.event));
  const sample = editions.some((e) => e.is_sample);

  const card = (r: CurrentRecord) => {
    const sport = look.sports.get(r.sportId);
    const school = look.schools.get(r.schoolId);
    const name = r.athleteId ? names.get(r.athleteId) : undefined;
    const prior = earlier.get(r.key);
    const verdict = versusArchive(r, prior);
    const priorEdition = prior ? editionById.get(prior.edition_id) : undefined;
    return (
      <li key={r.key} className="flex flex-col rounded-md bg-paint ring-1 ring-ebony/10" style={{ boxShadow: `inset 0 4px 0 ${sport?.surface}` }}>
        <div className="flex items-start justify-between gap-3 px-4 pt-4">
          <div className="min-w-0">
            <p className="ssl-label text-[0.66rem] text-ebony/55">{sport?.name}</p>
            <h3 className="ssl-display text-xl">{r.kind === "mark" ? r.event : `${r.event.split(", ")[1]} · highest score`}</h3>
          </div>
          {VERDICT[verdict].text ? <span className={`ssl-label shrink-0 rounded-[3px] px-2 py-1 text-[0.62rem] ${VERDICT[verdict].tone}`}>{VERDICT[verdict].text}</span> : null}
        </div>
        <p className="px-4 pt-2 text-[2.4rem] leading-none font-extrabold tracking-[-0.05em]">{formatRecord(r.format, r.value)}</p>
        <Link href={`/portal/matches/${r.matchId}`} className="mt-3 flex items-center gap-2.5 border-t border-ebony/10 px-4 py-3 hover:text-clay">
          <Crest school={school} size={26} />
          <span className="min-w-0">
            <span className="block truncate font-semibold">{r.kind === "mark" ? (name ?? `${article(school?.name ?? "school", true)} ${school?.name ?? "school"} athlete`) : school?.name}</span>
            <span className="block truncate text-sm text-ebony/60">
              {r.kind === "mark" ? (name ? school?.name : "Name not shown") + " · " : ""}
              {r.matchLabel}, day {eventDay(r.setAt)} ({dayName(eventDay(r.setAt) ?? 1)})
            </span>
          </span>
          <span aria-hidden className="ml-auto font-bold">→</span>
        </Link>
        {r.equalled ? <p className="px-4 pb-2 text-xs text-ebony/55">Equalled {r.equalled === 1 ? "once" : `${r.equalled} times`} since; the first to reach it holds it.</p> : null}
        <p className="mt-auto rounded-b-md bg-ebony/[0.04] px-4 py-2 text-sm text-ebony/70">
          {prior ? (
            <>
              {verdict === "new" ? "Beats" : verdict === "equal" ? "Equals" : "Best before:"} {formatRecord(prior.format, prior.value)}
              {prior.kind === "mark" ? `, ${prior.athlete_name ?? `${article(prior.school_name)} ${prior.school_name} athlete`}` : `, ${prior.school_name}`}
              {priorEdition ? <> · <Link href={`/portal/archive/${priorEdition.slug}`} className="underline underline-offset-2 hover:text-clay">{priorEdition.name}</Link></> : null}
            </>
          ) : (
            "No earlier edition to compare with."
          )}
        </p>
      </li>
    );
  };

  return (
    <div className="grid grid-cols-1 gap-12">
      <RefreshOn topics={["standings"]} />
      <section>
        <p className="ssl-label text-clay">{current?.name ?? "This edition"}</p>
        <h1 className="ssl-display mt-2 text-[clamp(2.4rem,6vw,4.6rem)]">records</h1>
        <p className="mt-3 max-w-[60ch] text-ebony/80">
          The best time or mark in every athletics and swimming event, and the highest score by a team in each sport, from every result recorded so far. They update as soon as a result is
          final. Each one links to the match it was set in.
        </p>
        {!dir.publicNames ? <p className="mt-3 rounded-[3px] bg-court/20 px-3 py-2 text-sm font-semibold">Athletes’ names are hidden at the moment, so record holders are shown by school.</p> : null}
      </section>

      <section>
        <SectionHead title="athletics and swimming" label="Fastest and furthest, heats and finals" />
        {marks.length ? <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">{marks.map(card)}</ul> : <Empty>No times or marks recorded yet.</Empty>}
      </section>

      <section>
        <SectionHead title="team scores" label="Most goals, points and runs in one match" />
        {teams.length ? <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{teams.map(card)}</ul> : <Empty>No team results yet.</Empty>}
        <p className="mt-4 text-sm text-ebony/60">Volleyball counts the points a team won across all its sets.</p>
      </section>

      {sample ? <SampleNote editions={editions} /> : null}
    </div>
  );
}

function SampleNote({ editions }: { editions: Edition[] }) {
  const s = editions.find((e) => e.is_sample);
  if (!s) return null;
  return (
    <p className="rounded-md border-2 border-dashed border-ebony/25 px-4 py-3 text-sm text-ebony/75">
      Comparisons use the <Link href={`/portal/archive/${s.slug}`} className="font-semibold underline underline-offset-2">{s.name.toLowerCase()}</Link>, which is invented sample data to show how the
      archive works. School Sports League 2027 is the founding edition.
    </p>
  );
}
