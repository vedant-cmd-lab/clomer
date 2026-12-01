import Link from "next/link";
import { followSchool, unfollowSchool } from "@/app/portal/follow-actions";
import { isInPlay } from "@/lib/portal/format";
import type { Match, School, Standing } from "@/lib/portal/types";
import { MatchCard } from "./MatchCard";
import { MedalCounts } from "./StandingsTable";
import { Empty } from "./ui";

const select = "min-h-11 min-w-0 flex-1 rounded-[3px] border-2 border-ebony/30 bg-paint px-2 font-semibold text-ebony";
const button = "min-h-11 rounded-[3px] bg-ebony px-4 font-bold lowercase text-paint hover:bg-clay";

/* Pick a school to follow. Works without JavaScript: a plain form posting to a server action. */
export function FollowPicker({ schools, current, label = "follow" }: { schools: School[]; current?: string; label?: string }) {
  return (
    <form action={followSchool} className="flex w-full max-w-xl gap-2">
      <select name="school" defaultValue={current ?? ""} className={select} aria-label="School to follow" required>
        <option value="" disabled>
          Choose your school…
        </option>
        {schools.map((s) => (
          <option key={s.id} value={s.slug}>
            {s.name}, {s.city}
          </option>
        ))}
      </select>
      <button className={button}>{label}</button>
    </form>
  );
}

/* The followed school's own front page: live and upcoming matches, latest results, rank. */
export function FollowedSchool({ school, schools, matches, standing, rank }: { school: School; schools: School[]; matches: Match[]; standing?: Standing; rank?: number }) {
  const mine = matches.filter((m) => m.sides.some((s) => s.school_id === school.id));
  const live = mine.filter((m) => isInPlay(m.status));
  const upcoming = mine.filter((m) => m.status === "scheduled" || m.status === "postponed").slice(0, 6);
  /* first column: what is on now, or the next three; second column: the three after that */
  const first = live.length ? live : upcoming.slice(0, 3);
  const second = live.length ? upcoming.slice(0, 3) : upcoming.slice(3, 6);
  const latest = mine
    .filter((m) => m.status === "final")
    .sort((a, b) => (b.ended_at ?? "").localeCompare(a.ended_at ?? ""))
    .slice(0, 3);

  return (
    <section aria-label={`Following ${school.name}`} className="bleed -mt-6 border-b-[3px] border-ebony bg-paint pt-6 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-md text-base font-bold text-white" style={{ background: school.colour }}>
            {school.short_name}
          </span>
          <div className="min-w-0">
            <p className="ssl-label text-[0.68rem] text-clay">Your school</p>
            <h2 className="ssl-display truncate text-[clamp(1.8rem,4.6vw,3rem)]">{school.name}</h2>
          </div>
        </div>
        <Link href={`/portal/schools/${school.slug}#points`} className="flex items-center gap-4 text-right">
          {standing ? <MedalCounts row={standing} /> : null}
          <span>
            <span className="block text-4xl leading-none font-bold tracking-[-0.05em]">#{rank ?? "–"}</span>
            <span className="ssl-label text-[0.66rem] text-ebony/60">{standing?.points ?? 0} points</span>
          </span>
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div>
          <h3 className="ssl-label mb-2 text-[0.7rem] text-ebony/60">{live.length ? "Playing now" : "Up next"}</h3>
          <div className="grid grid-cols-1 gap-3">
            {first.map((m) => (
              <MatchCard key={m.id} match={m} compact showDay />
            ))}
            {!first.length ? <Empty>No more matches for {school.short_name}.</Empty> : null}
          </div>
        </div>
        <div>
          <h3 className="ssl-label mb-2 text-[0.7rem] text-ebony/60">{live.length ? "Up next" : "Later"}</h3>
          <div className="grid grid-cols-1 gap-3">
            {second.map((m) => (
              <MatchCard key={m.id} match={m} compact showDay />
            ))}
            {!second.length ? <Empty>Nothing else scheduled yet.</Empty> : null}
          </div>
        </div>
        <div>
          <h3 className="ssl-label mb-2 text-[0.7rem] text-ebony/60">Latest results</h3>
          <div className="grid grid-cols-1 gap-3">
            {latest.map((m) => (
              <MatchCard key={m.id} match={m} compact showDay />
            ))}
            {!latest.length ? <Empty>No results yet.</Empty> : null}
          </div>
        </div>
      </div>

      <details className="mt-6">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-bold lowercase underline">change or stop following</summary>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <FollowPicker schools={schools} current={school.slug} label="switch" />
          <form action={unfollowSchool}>
            <button className="min-h-11 text-sm font-bold lowercase text-pen underline">stop following</button>
          </form>
        </div>
        <p className="mt-2 text-xs text-ebony/60">Remembered on this device only. No account, nothing else stored.</p>
      </details>
    </section>
  );
}
