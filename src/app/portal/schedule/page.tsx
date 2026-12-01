import type { Metadata } from "next";
import Link from "next/link";
import { getAllMatches, getDirectory } from "@/lib/portal/data";
import { clock, dayName, eventDay, STATUS_LABEL } from "@/lib/portal/format";
import type { MatchStatus } from "@/lib/portal/types";
import { MatchCard } from "@/components/portal/MatchCard";
import { Empty } from "@/components/portal/ui";

export const metadata: Metadata = { title: "Schedule and results" };

type Search = Promise<{ day?: string; sport?: string; school?: string; status?: string }>;

export default async function SchedulePage({ searchParams }: { searchParams: Search }) {
  const q = await searchParams;
  const [dir, matches] = await Promise.all([getDirectory(), getAllMatches()]);
  const day = q.day && /^[1-4]$/.test(q.day) ? Number(q.day) : null;
  const sport = dir.sports.find((s) => s.slug === q.sport) ?? null;
  const school = dir.schools.find((s) => s.slug === q.school) ?? null;
  const status = q.status && q.status in STATUS_LABEL ? (q.status as MatchStatus) : null;
  const catSport = new Map(dir.categories.map((c) => [c.id, c.sport_id]));

  const shown = matches.filter(
    (m) =>
      (!day || eventDay(m.scheduled_at) === day) &&
      (!sport || catSport.get(m.category_id) === sport.id) &&
      (!school || m.sides.some((s) => s.school_id === school.id)) &&
      (!status || m.status === status),
  );
  /* group by day, then by start time */
  const groups = new Map<string, typeof shown>();
  for (const m of shown) {
    const key = `${eventDay(m.scheduled_at)}|${clock(m.scheduled_at)}`;
    groups.set(key, [...(groups.get(key) ?? []), m]);
  }

  const href = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams();
    const next = { day: day ? String(day) : null, sport: sport?.slug ?? null, school: school?.slug ?? null, status, ...patch };
    Object.entries(next).forEach(([k, v]) => v && p.set(k, v));
    const s = p.toString();
    return `/portal/schedule${s ? `?${s}` : ""}`;
  };
  const chip = (active: boolean) =>
    `inline-flex min-h-10 items-center rounded-[3px] px-3 text-sm font-bold lowercase tracking-[-0.02em] ${active ? "bg-ebony text-paint" : "bg-paint ring-1 ring-ebony/15 hover:ring-ebony/50"}`;

  return (
    <div>
      <h1 className="ssl-display text-[clamp(2.4rem,6vw,4.6rem)]">schedule and results</h1>
      <p className="mt-3 text-ebony/70">
        {shown.length} {shown.length === 1 ? "match" : "matches"}
        {school ? ` for ${school.name}` : ""}. Times are in IST.
      </p>

      <div className="mt-6 grid gap-3">
        <div className="flex flex-wrap gap-2" aria-label="Day">
          <Link className={chip(!day)} href={href({ day: null })}>all days</Link>
          {[1, 2, 3, 4].map((d) => (
            <Link key={d} className={chip(day === d)} href={href({ day: String(d) })}>
              day {d} · {dayName(d)}
            </Link>
          ))}
        </div>
        <div className="flex flex-wrap gap-2" aria-label="Sport">
          <Link className={chip(!sport)} href={href({ sport: null })}>all sports</Link>
          {dir.sports.map((s) => (
            <Link key={s.id} className={chip(sport?.id === s.id)} href={href({ sport: s.slug })}>
              {s.name}
            </Link>
          ))}
        </div>
        <div className="flex flex-wrap gap-2" aria-label="Status">
          {([null, "live", "final", "scheduled"] as const).map((s) => (
            <Link key={s ?? "all"} className={chip(status === s)} href={href({ status: s })}>
              {s ? (s === "final" ? "results" : STATUS_LABEL[s]) : "everything"}
            </Link>
          ))}
          {school ? (
            <Link className={chip(true)} href={href({ school: null })}>
              {school.short_name} ✕
            </Link>
          ) : null}
        </div>
      </div>

      <div className="mt-10 grid gap-8">
        {[...groups.entries()].map(([key, ms]) => {
          const [d, t] = key.split("|");
          return (
            <section key={key} className="grid grid-cols-1 gap-3 md:grid-cols-[7rem_minmax(0,1fr)]">
              <h2 className="md:sticky md:top-32 md:self-start">
                <span className="ssl-label block text-[0.68rem] text-ebony/60">Day {d}</span>
                <span className="ssl-display text-3xl">{t}</span>
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {ms.map((m) => (
                  <MatchCard key={m.id} match={m} compact />
                ))}
              </div>
            </section>
          );
        })}
        {!shown.length ? <Empty>No matches match these filters.</Empty> : null}
      </div>
    </div>
  );
}
