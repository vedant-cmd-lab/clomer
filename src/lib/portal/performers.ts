/* Ranking helpers for the top performers page. Pure functions, shared by server pages and tests. */
import type { Gender, Match, PlayerTotal, ScoreFormat, Stat } from "./types";

/** The team stats we rank, with their units. */
export const TEAM_BOARDS: { sport: string; stat: Stat; title: string; unit: string }[] = [
  { sport: "football", stat: "goals", title: "top scorers", unit: "goals" },
  { sport: "basketball", stat: "points", title: "top scorers", unit: "points" },
  { sport: "volleyball", stat: "points", title: "most points", unit: "points" },
  { sport: "cricket", stat: "runs", title: "most runs", unit: "runs" },
  { sport: "cricket", stat: "wickets", title: "most wickets", unit: "wickets" },
];

/** Top players for one sport, stat and gender: highest total first, fewer matches breaks ties. */
export function topTotals(rows: PlayerTotal[], sportId: number, stat: Stat, gender: Gender, n = 5) {
  return rows
    .filter((r) => r.sport_id === sportId && r.stat === stat && r.gender === gender && r.total > 0)
    .sort((a, b) => b.total - a.total || a.matches - b.matches || a.athlete_id.localeCompare(b.athlete_id))
    .slice(0, n);
}

export type Mark = { athlete_id: string; school_id: string; value: number; match_id: string };

/** Each athlete's best time (lowest) or distance (highest) across a category's heats and final. */
export function bestMarks(matches: Match[], categoryId: number, format: ScoreFormat, n = 5): Mark[] {
  const best = new Map<string, Mark>();
  for (const m of matches) {
    if (m.category_id !== categoryId || (m.status !== "final" && m.status !== "live" && m.status !== "paused")) continue;
    for (const s of m.sides) {
      const v = format === "time" ? s.score.time_ms : s.score.cm;
      if (v === undefined || !s.athlete_id || !s.school_id) continue;
      const prev = best.get(s.athlete_id);
      const better = !prev || (format === "time" ? v < prev.value : v > prev.value);
      if (better) best.set(s.athlete_id, { athlete_id: s.athlete_id, school_id: s.school_id, value: v, match_id: m.id });
    }
  }
  return [...best.values()].sort((a, b) => (format === "time" ? a.value - b.value : b.value - a.value)).slice(0, n);
}
