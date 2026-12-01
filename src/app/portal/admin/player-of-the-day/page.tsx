import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAllMatches, getAthletes, getDirectory, getPlayersOfDay, getPlayerStats, getStaff } from "@/lib/portal/data";
import { dayName, eventDay, fmtDistance, fmtTime, lookup } from "@/lib/portal/format";
import { PlayerOfDayForm, type Candidate } from "@/components/portal/PlayerOfDayForm";
import { SectionHead } from "@/components/portal/ui";

export const metadata: Metadata = { title: "Player of the day" };

const UNIT = { goals: ["goal", "goals"], points: ["point", "points"], runs: ["run", "runs"], wickets: ["wicket", "wickets"] } as const;

/* Organisers pick a player of the day for each day. Each day suggests its standout performances. */
export default async function PlayerOfDayDesk() {
  const [staff, dir, matches, picks] = await Promise.all([getStaff(), getDirectory(), getAllMatches(), getPlayersOfDay()]);
  if (staff?.role !== "organiser") redirect("/portal/admin");
  const look = lookup(dir);
  const played = matches.filter((m) => m.status === "final" || m.status === "live" || m.status === "paused");
  const stats = await getPlayerStats(played.map((m) => m.id));

  const days = [1, 2, 3, 4].map((day) => {
    const dayMatches = new Map(played.filter((m) => eventDay(m.scheduled_at) === day).map((m) => [m.id, m]));
    const fromStats: Omit<Candidate, "name" | "school">[] = stats
      .filter((s) => dayMatches.has(s.match_id) && s.value > 0)
      .sort((a, b) => b.value - a.value)
      .slice(0, 6)
      .map((s) => {
        const m = dayMatches.get(s.match_id)!;
        return { id: s.athlete_id, schoolId: s.school_id, reason: `${s.value} ${UNIT[s.stat][s.value === 1 ? 0 : 1]} in ${look.category(m.category_id).name}, ${m.label.toLowerCase()}.` };
      });
    const fromRaces: Omit<Candidate, "name" | "school">[] = [...dayMatches.values()]
      .filter((m) => m.stage === "final" && m.status === "final" && (look.category(m.category_id).format === "time" || look.category(m.category_id).format === "distance"))
      .flatMap((m) => {
        const w = m.sides.find((s) => s.place === 1);
        const cat = look.category(m.category_id);
        if (!w?.athlete_id || !w.school_id) return [];
        return [{ id: w.athlete_id, schoolId: w.school_id, reason: `Won the ${cat.name} final in ${cat.format === "time" ? fmtTime(w.score.time_ms) : fmtDistance(w.score.cm)}.` }];
      });
    return { day, suggestions: [...fromRaces, ...fromStats] };
  });

  const ids = [...new Set([...days.flatMap((d) => d.suggestions.map((s) => s.id)), ...picks.map((p) => p.athlete_id)])];
  const named = await getAthletes(ids);
  const candidate = (c: Omit<Candidate, "name" | "school">): Candidate => ({ ...c, name: named.get(c.id)?.display_name ?? "Unnamed athlete", school: look.schools.get(c.schoolId)?.name ?? "" });

  return (
    <section>
      <SectionHead title="player of the day" label="Shown on the public performers page" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {days.map(({ day, suggestions }) => {
          const pick = picks.find((p) => p.day === day);
          return (
            <PlayerOfDayForm
              key={day}
              day={day}
              dayName={dayName(day)}
              current={pick ? { ...candidate({ id: pick.athlete_id, schoolId: pick.school_id, reason: pick.reason }) } : null}
              suggestions={suggestions.map(candidate).filter((c, i, all) => all.findIndex((x) => x.id === c.id) === i)}
            />
          );
        })}
      </div>
    </section>
  );
}
