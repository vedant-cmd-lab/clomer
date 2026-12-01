/* Formatting shared by server and client components: scores, times and labels. */
import type { Category, Directory, Match, MatchStatus, Score, ScoreFormat, Side, Sport, SportRules, StageKind } from "./types";

export const TZ = "Asia/Kolkata";
export const EVENT_DAYS = ["2027-01-09", "2027-01-10", "2027-01-11", "2027-01-12"] as const;

const istDate = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));

/** Day 1 to 4 of the event, or null outside it. */
export function eventDay(iso: string): number | null {
  const i = EVENT_DAYS.indexOf(istDate(iso) as (typeof EVENT_DAYS)[number]);
  return i < 0 ? null : i + 1;
}

export const clock = (iso: string) => new Intl.DateTimeFormat("en-IN", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
export const dayName = (day: number) => new Intl.DateTimeFormat("en-IN", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" }).format(new Date(`${EVENT_DAYS[day - 1]}T12:00:00+05:30`));
export const dayLabel = (day: number) => `Day ${day} · ${dayName(day)}`;

/** "12 min ago" for recent moments, otherwise a day and clock time. */
export function ago(iso: string, now = Date.now()): string {
  const diff = Math.round((now - new Date(iso).getTime()) / 60000);
  if (diff >= 0 && diff < 1) return "just now";
  if (diff >= 1 && diff < 60) return `${diff} min ago`;
  if (diff >= 60 && diff < 24 * 60) return `${Math.floor(diff / 60)} h ago`;
  const d = eventDay(iso);
  return d ? `Day ${d}, ${clock(iso)}` : new Intl.DateTimeFormat("en-IN", { timeZone: TZ, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
}

export const STATUS_LABEL: Record<MatchStatus, string> = {
  scheduled: "Scheduled",
  live: "Live",
  paused: "Paused",
  final: "Final",
  postponed: "Postponed",
  cancelled: "Cancelled",
};

export const STAGE_LABEL: Record<StageKind, string> = {
  heat: "Heat",
  quarterfinal: "Quarter-final",
  semifinal: "Semi-final",
  bronze: "Bronze medal match",
  final: "Final",
};

export const isInPlay = (s: MatchStatus) => s === "live" || s === "paused";
export const isMultiSide = (format: ScoreFormat) => format === "time" || format === "distance";

/** Sets (or games) won by each side, from the per-set points of both. */
export function setsWon(a: number[] = [], b: number[] = [], complete = true): [number, number] {
  let wa = 0, wb = 0;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) {
    if (!complete && i === n - 1) break; // the set in progress does not count yet
    if ((a[i] ?? 0) > (b[i] ?? 0)) wa++;
    else if ((b[i] ?? 0) > (a[i] ?? 0)) wb++;
  }
  return [wa, wb];
}

export const fmtTime = (ms?: number) => (ms === undefined ? "–" : `${(ms / 1000).toFixed(2)}s`);
export const fmtDistance = (cm?: number) => (cm === undefined ? "–" : `${(cm / 100).toFixed(2)} m`);

/** The headline number for one side: "2", "54", "96/6", "2" (sets), "12.34s", "6.12 m". */
export function headline(format: ScoreFormat, score: Score, other: Score | undefined, status: MatchStatus): string {
  switch (format) {
    case "goals": return score.goals === undefined ? "0" : String(score.goals);
    case "points": return String(score.points ?? 0);
    case "runs_wickets": return score.runs === undefined ? "–" : `${score.runs}/${score.wickets ?? 0}`;
    case "sets": return String(setsWon(score.sets, other?.sets, status === "final")[0]);
    case "time": return fmtTime(score.time_ms);
    case "distance": return fmtDistance(score.cm);
  }
}

/** The smaller line under the headline: overs, set scores, penalties. */
export function detail(format: ScoreFormat, score: Score): string | null {
  if (format === "runs_wickets" && score.overs) return `${score.overs} ov`;
  if (format === "goals" && score.pens !== undefined) return `${score.pens} pens`;
  if (format === "sets" && score.sets?.length) return score.sets.join(" · ");
  return null;
}

/** Sides ordered for display: by place once final, by best performance for races, else by slot. */
export function orderedSides(format: ScoreFormat, m: Pick<Match, "sides" | "status">): Side[] {
  const sides = [...m.sides].sort((a, b) => a.slot - b.slot);
  if (!isMultiSide(format)) return sides;
  const val = (s: Side) => (format === "time" ? s.score.time_ms ?? Infinity : -(s.score.cm ?? -Infinity));
  return sides.sort((a, b) => (a.place ?? 99) - (b.place ?? 99) || val(a) - val(b) || a.slot - b.slot);
}

export type Decision = {
  /** slot → place, as implied by the score. Empty when the score does not decide a winner. */
  places: Record<number, number>;
  /** Why the score alone is not a clean result; the scorer must confirm or pick places by hand. */
  issue: string | null;
};

/** Who won, from the score: used to pre-fill "finish match" and to warn about unfinished or level scores. */
export function decideResult(format: ScoreFormat, rules: SportRules, sides: Side[]): Decision {
  const filled = sides.filter((s) => s.school_id);
  const rank = (ranked: Side[]) => Object.fromEntries(ranked.map((s, i) => [s.slot, i + 1]));

  if (format === "time" || format === "distance") {
    const mark = (s: Side) => (format === "time" ? s.score.time_ms : s.score.cm);
    const better = (a: Side, b: Side) => {
      const x = mark(a), y = mark(b);
      if (x === undefined || y === undefined) return x === undefined ? (y === undefined ? 0 : 1) : -1; // no mark goes last
      return format === "time" ? x - y : y - x;
    };
    const ranked = [...filled].sort((a, b) => better(a, b) || a.slot - b.slot);
    const missing = filled.filter((s) => mark(s) === undefined).length;
    const tiedTop = ranked.length > 1 && mark(ranked[0]) !== undefined && mark(ranked[0]) === mark(ranked[1]);
    const issue = missing
      ? `${missing} without a ${format === "time" ? "time" : "mark"}; they are placed last`
      : tiedTop
        ? "The top two marks are equal; choose who wins"
        : null;
    return { places: rank(ranked), issue };
  }

  const [a, b] = filled;
  if (!a || !b) return { places: {}, issue: "Both sides must be known" };

  if (format === "sets") {
    const need = Math.ceil((rules.best_of ?? 3) / 2);
    const [wa, wb] = setsWon(a.score.sets, b.score.sets);
    const unit = rules.period_name === "set" ? "sets" : "games";
    if (wa === wb) return { places: {}, issue: `Level at ${wa}–${wb} in ${unit}; choose who wins` };
    const ranked = wa > wb ? [a, b] : [b, a];
    const issue = Math.max(wa, wb) < need ? `Neither side has won ${need} ${unit} yet (${wa}–${wb})` : null;
    return { places: rank(ranked), issue };
  }

  const value = (s: Side): [number, number] => {
    switch (format) {
      case "goals": return [s.score.goals ?? 0, s.score.pens ?? -1];
      case "points": return [s.score.points ?? 0, 0];
      case "runs_wickets": return [s.score.runs ?? 0, 0];
      default: return [0, 0];
    }
  };
  const [va, vb] = [value(a), value(b)];
  const cmp = va[0] - vb[0] || va[1] - vb[1];
  if (cmp === 0) {
    const what = format === "runs_wickets" ? "Scores are tied" : format === "goals" ? "Level with no penalty winner" : "Scores are level";
    return { places: {}, issue: `${what}; choose who wins` };
  }
  return { places: rank(cmp > 0 ? [a, b] : [b, a]), issue: null };
}

/* ------------------------------------------------------------ directory lookups */
export function lookup(dir: Directory) {
  const sports = new Map(dir.sports.map((s) => [s.id, s]));
  const schools = new Map(dir.schools.map((s) => [s.id, s]));
  const courts = new Map(dir.courts.map((c) => [c.id, c]));
  const categories = new Map(dir.categories.map((c) => [c.id, c]));
  const athletes = new Map(dir.athletes.map((a) => [a.id, a]));
  const category = (id: number) => categories.get(id) as Category;
  const sportOf = (catId: number) => sports.get(category(catId).sport_id) as Sport;
  /** "Aarav Sharma, Lotus Tank School" for individuals, the school for teams, "To be decided" if empty. */
  const sideName = (s: Pick<Side, "school_id" | "athlete_id">) => {
    const school = s.school_id ? schools.get(s.school_id) : undefined;
    const athlete = s.athlete_id ? athletes.get(s.athlete_id) : undefined;
    return { school, athlete, primary: athlete?.display_name ?? school?.name ?? "To be decided", secondary: athlete ? school?.name ?? null : null };
  };
  return { sports, schools, courts, categories, athletes, category, sportOf, sideName };
}
export type Lookup = ReturnType<typeof lookup>;

/** The portal's "now": the demo's frozen moment while demo data is loaded, otherwise the real clock. */
export const portalNow = (demoNow: string | null): number => (demoNow ? new Date(demoNow).getTime() : Date.now());

/** "a" or "an" before a word, by its first letter: "an Indradhanush Vidya Niketan athlete". */
export const article = (word: string, capital = false) => {
  const a = /^[aeiou]/i.test(word) ? "an" : "a";
  return capital ? a.charAt(0).toUpperCase() + a.slice(1) : a;
};
