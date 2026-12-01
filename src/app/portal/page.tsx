import Link from "next/link";
import { getAllMatches, getAnnouncements, getDirectory, getStandings, ranks } from "@/lib/portal/data";
import { getPublicRecaps } from "@/lib/portal/recap-server";
import { RecapTeaser } from "@/components/portal/RecapTeaser";
import { dayLabel, eventDay, isInPlay } from "@/lib/portal/format";
import { MatchCard } from "@/components/portal/MatchCard";
import { RefreshOn } from "@/components/portal/live";
import { Empty, SectionHead, TextLink } from "@/components/portal/ui";
import { AnnouncementList } from "@/components/portal/AnnouncementList";
import { StandingsTable } from "@/components/portal/StandingsTable";
import { FollowedSchool, FollowPicker } from "@/components/portal/FollowedSchool";
import { getFollowedSlug } from "@/lib/portal/follow";

export default async function PortalHome() {
  const [dir, matches, standings, announcements, followed, recaps] = await Promise.all([getDirectory(), getAllMatches(), getStandings(), getAnnouncements(), getFollowedSlug(), getPublicRecaps()]);
  const published = [...recaps].sort((a, b) => b.day - a.day);
  const school = followed ? dir.schools.find((s) => s.slug === followed) : undefined;
  const live = matches.filter((m) => isInPlay(m.status));
  /* "today" is the day of the live matches; failing that the demo's frozen day, or day 1 */
  const today = eventDay(live[0]?.scheduled_at ?? dir.demoNow ?? matches[0]?.scheduled_at ?? "2027-01-09T09:00:00+05:30") ?? 1;
  const upNext = matches.filter((m) => m.status === "scheduled" && (eventDay(m.scheduled_at) ?? 0) >= today).slice(0, 6);
  const finished = matches
    .filter((m) => m.status === "final" && m.ended_at)
    .sort((a, b) => (b.ended_at as string).localeCompare(a.ended_at as string))
    .slice(0, 6);
  const rank = ranks(standings);

  return (
    <div className="grid grid-cols-1 gap-12">
      <RefreshOn topics={["standings", "announcements"]} />
      {school ? (
        <FollowedSchool school={school} schools={dir.schools} matches={matches} standing={standings.find((r) => r.school_id === school.id)} rank={rank[school.id]} />
      ) : null}
      <section className={`bleed ${school ? "" : "-mt-6"} bg-ebony pt-10 pb-12 text-paint`}>
        <p className="ssl-label text-lime">{dayLabel(today)} · Bengaluru</p>
        <h1 className="ssl-display mt-3 max-w-[14ch] text-[clamp(2.6rem,7vw,5.6rem)]">
          {live.length ? `${live.length} ${live.length === 1 ? "match" : "matches"} live now` : "the league today"}
        </h1>
        <p className="mt-4 max-w-[46ch] text-lg font-medium text-paint/80">
          50 schools, 10 sports, one Baton of Pride. Scores update here the moment the scorer enters them.
        </p>
        <div className="mt-8 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {live.map((m) => (
            <MatchCard key={m.id} match={m} compact />
          ))}
        </div>
        {!live.length ? <p className="mt-6 text-paint/70">Nothing is being played right now.</p> : null}
        {!school ? (
          <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-paint/20 pt-6">
            <p className="font-semibold">
              Follow your school <span className="font-normal text-paint/70">to see its matches and rank first.</span>
            </p>
            <FollowPicker schools={dir.schools} />
          </div>
        ) : null}
      </section>

      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="grid grid-cols-1 content-start gap-12">
          <section>
            <SectionHead title="up next" action={<TextLink href={`/portal/schedule?day=${today}`}>full schedule</TextLink>} />
            {upNext.length ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {upNext.map((m) => (
                  <MatchCard key={m.id} match={m} compact showDay />
                ))}
              </div>
            ) : (
              <Empty>No more matches scheduled.</Empty>
            )}
          </section>
          <section>
            <SectionHead title="latest results" action={<TextLink href="/portal/schedule?status=final">all results</TextLink>} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {finished.map((m) => (
                <MatchCard key={m.id} match={m} compact showDay />
              ))}
            </div>
          </section>
        </div>
        <div className="grid grid-cols-1 content-start gap-12">
          {published[0] ? <RecapTeaser recap={published[0]} others={published.slice(1)} /> : null}
          <section>
            <SectionHead title="baton of pride" label="Points table" action={<TextLink href="/portal/standings">all 50</TextLink>} />
            <StandingsTable rows={standings.slice(0, 8)} rank={rank} compact />
          </section>
          <section>
            <SectionHead title="announcements" action={<TextLink href="/portal/announcements">all</TextLink>} />
            <AnnouncementList items={announcements.slice(0, 4)} />
          </section>
        </div>
      </div>
      <p className="text-sm text-ebony/60">
        Looking for one sport or school? Browse <Link className="font-semibold underline" href="/portal/sports">sports</Link> or{" "}
        <Link className="font-semibold underline" href="/portal/schools">schools</Link>, or see the{" "}
        <Link className="font-semibold underline" href="/portal/records">records</Link>, <Link className="font-semibold underline" href="/portal/gallery">gallery</Link> and{" "}
        <Link className="font-semibold underline" href="/portal/archive">season archive</Link>.
      </p>
    </div>
  );
}
