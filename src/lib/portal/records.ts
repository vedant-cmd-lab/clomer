/* The records board: the best time or mark in each athletics and swimming event, and the highest
   team score in each team sport, worked out from recorded (final) results. Pure functions, shared by
   the records page and the tests. The archive keeps each past edition's records in the same shape
   (see archive_current_edition), keyed by sport and event, so the two can be compared. */
import type { Category, Directory, Match, ScoreFormat, Side } from "./types";

export type CurrentRecord = {
  key: string; // "athletics|100m, girls" or "football|Football, boys"
  kind: "mark" | "team_score";
  sportId: number;
  sportSlug: string;
  event: string;
  format: ScoreFormat;
  value: number;
  schoolId: string;
  athleteId: string | null;
  matchId: string;
  matchLabel: string;
  setAt: string;
  /** the record was matched, not beaten, by someone else later: the first to reach it holds it */
  equalled: number;
};

export const recordKey = (sportSlug: string, event: string) => `${sportSlug}|${event}`;
export const markEvent = (c: Pick<Category, "event" | "gender">) => `${c.event ? `${c.event}, ` : ""}${c.gender}`;

/** The number a team score is ranked by: goals, points, runs, or for sets the points won across all sets. */
export function teamScoreValue(format: ScoreFormat, side: Pick<Side, "score">): number | undefined {
  const s = side.score;
  if (format === "goals") return s.goals;
  if (format === "points") return s.points;
  if (format === "runs_wickets") return s.runs;
  if (format === "sets") return s.sets?.length ? s.sets.reduce((a, b) => a + b, 0) : undefined;
  return undefined;
}

/** Is `a` a better mark than `b` in this format? Lower is better for times, higher for everything else. */
export const better = (format: ScoreFormat, a: number, b: number) => (format === "time" ? a < b : a > b);

export function currentRecords(matches: Match[], dir: Pick<Directory, "sports" | "categories">): CurrentRecord[] {
  const sports = new Map(dir.sports.map((s) => [s.id, s]));
  const cats = new Map(dir.categories.map((c) => [c.id, c]));
  const best = new Map<string, CurrentRecord>();
  /* earliest first, so a later equal mark does not take the record */
  const done = matches.filter((m) => m.status === "final").sort((a, b) => (a.ended_at ?? a.scheduled_at).localeCompare(b.ended_at ?? b.scheduled_at));
  for (const m of done) {
    const c = cats.get(m.category_id);
    const sport = c ? sports.get(c.sport_id) : undefined;
    if (!c || !sport) continue;
    const isMark = c.format === "time" || c.format === "distance";
    if (!isMark && !sport.team) continue;
    const event = isMark ? markEvent(c) : `${sport.name}, ${c.gender}`;
    const key = recordKey(sport.slug, event);
    for (const side of m.sides) {
      if (!side.school_id) continue;
      const value = isMark ? (c.format === "time" ? side.score.time_ms : side.score.cm) : teamScoreValue(c.format, side);
      if (value === undefined || value === null || (isMark && value <= 0)) continue;
      const prev = best.get(key);
      if (prev && prev.value === value) {
        prev.equalled++;
        continue;
      }
      if (prev && !better(c.format, value, prev.value)) continue;
      best.set(key, {
        key,
        kind: isMark ? "mark" : "team_score",
        sportId: sport.id,
        sportSlug: sport.slug,
        event,
        format: c.format,
        value,
        schoolId: side.school_id,
        athleteId: isMark ? side.athlete_id : null,
        matchId: m.id,
        matchLabel: m.label,
        setAt: m.ended_at ?? m.scheduled_at,
        equalled: 0,
      });
    }
  }
  return [...best.values()];
}

/** How a current best compares with the best from archived editions. */
export function versusArchive<T extends { value: number; format: ScoreFormat }>(current: { value: number; format: ScoreFormat }, archived: T | undefined): "new" | "equal" | "short" | "first" {
  if (!archived) return "first";
  if (current.value === archived.value) return "equal";
  return better(current.format, current.value, archived.value) ? "new" : "short";
}

/** "11.72s", "6.25 m", "5 goals", "142 runs", "64 points" */
export function formatRecord(format: ScoreFormat, value: number): string {
  switch (format) {
    case "time": return `${(value / 1000).toFixed(2)}s`;
    case "distance": return `${(value / 100).toFixed(2)} m`;
    case "goals": return `${value} ${value === 1 ? "goal" : "goals"}`;
    case "runs_wickets": return `${value} runs`;
    case "sets": return `${value} points`;
    default: return `${value} points`;
  }
}
