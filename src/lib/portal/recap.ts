/* Daily recaps: the facts of a day, worked out from its results, and a template-written recap.
   Pure functions, shared by the organisers' recap desk, the AI route and the seed script.

   Names: a recap is public, so athletes appear only as the public may see them. Callers pass a
   name lookup that returns undefined for anyone whose name is not public; the recap then names
   the school instead. */
import { article, clock, dayName, eventDay, headline, isMultiSide, setsWon, type Lookup } from "./format";
import type { LedgerRow, Match, Side } from "./types";

export type RecapResult = { event: string; round: string; winner: string; loser?: string; score?: string; matchId: string };
export type RecapFacts = {
  day: number;
  date: string;
  matchesPlayed: number;
  titlesDecided: number;
  medalsDecided: number;
  medals: (RecapResult & { medal: "gold" | "bronze" })[];
  closest: RecapResult | null;
  biggestWin: RecapResult | null;
  table: { rank: number; school: string; points: number; pointsToday: number; change: number }[];
  climber: { school: string; from: number; to: number } | null;
  /** how many schools share each rank shown in the table (the table itself stops at five rows) */
  sharing?: Record<number, number>;
  standouts: { who: string; school: string; what: string; matchId: string }[];
  /** whether athletes' names could be used when these facts were gathered */
  namesPublic?: boolean;
};

export type StatRow = { match_id: string; athlete_id: string; school_id: string; stat: "goals" | "points" | "runs" | "wickets"; value: number };

const UNIT = { goals: ["goal", "goals"], points: ["point", "points"], runs: ["run", "runs"], wickets: ["wicket", "wickets"] } as const;

/** Standing of every school from the given ledger rows: points first, then golds, silvers, bronzes. */
function table(ledger: LedgerRow[], schoolIds: string[]) {
  const t = new Map(schoolIds.map((id) => [id, { id, points: 0, g: 0, s: 0, b: 0 }]));
  for (const l of ledger) {
    const r = t.get(l.school_id);
    if (!r) continue;
    r.points += l.points;
    if (l.place === 1) r.g++;
    else if (l.place === 2) r.s++;
    else if (l.place === 3) r.b++;
  }
  const rows = [...t.values()].sort((a, b) => b.points - a.points || b.g - a.g || b.s - a.s || b.b - a.b);
  const rank = new Map<string, number>();
  rows.forEach((r, i) => {
    const p = rows[i - 1];
    rank.set(r.id, p && p.points === r.points && p.g === r.g && p.s === r.s && p.b === r.b ? (rank.get(p.id) as number) : i + 1);
  });
  return { rows, rank };
}

/** Everything a recap of `day` can say, from that day's finished matches and the points ledger. */
export function recapFacts(day: number, matches: Match[], look: Lookup, ledger: LedgerRow[], stats: StatRow[], publicName: (athleteId: string | null) => string | undefined): RecapFacts {
  const dayOf = (iso: string) => eventDay(iso) ?? 0;
  const finished = matches.filter((m) => m.status === "final" && dayOf(m.scheduled_at) === day);
  const sideName = (s?: Side) => (s ? (publicName(s.athlete_id) ?? look.sideName(s).school?.name ?? "To be decided") : "");
  const schoolOf = (s?: Side) => (s?.school_id ? (look.schools.get(s.school_id)?.name ?? "") : "");
  /* "boys' 100m", "girls' football" */
  const eventName = (m: Match) => {
    const c = look.category(m.category_id);
    return `${c.gender === "mixed" ? "mixed" : `${c.gender}'`} ${c.event ?? look.sportOf(c.id).name.toLowerCase()}`;
  };

  const twoSided = finished.filter((m) => !isMultiSide(look.category(m.category_id).format) && m.sides.length === 2);
  const scoreLine = (m: Match, w: Side, l: Side) => {
    const fmt = look.category(m.category_id).format;
    if (fmt === "runs_wickets") return `${headline(fmt, w.score, l.score, "final")} to ${headline(fmt, l.score, w.score, "final")}`;
    const pens = fmt === "goals" && w.score.pens !== undefined ? ` (${w.score.pens}–${l.score.pens} on penalties)` : "";
    return `${headline(fmt, w.score, l.score, "final")}–${headline(fmt, l.score, w.score, "final")}${pens}`;
  };
  const margin = (m: Match, w: Side, l: Side) => {
    const fmt = look.category(m.category_id).format;
    if (fmt === "sets") { const [a, b] = setsWon(w.score.sets, l.score.sets); return a - b; }
    if (fmt === "goals") return (w.score.goals ?? 0) - (l.score.goals ?? 0);
    if (fmt === "points") return ((w.score.points ?? 0) - (l.score.points ?? 0)) / 10; // a point is not a goal
    if (fmt === "runs_wickets") return ((w.score.runs ?? 0) - (l.score.runs ?? 0)) / 10;
    return 0;
  };
  const result = (m: Match): RecapResult | null => {
    const w = m.sides.find((s) => s.place === 1);
    const l = m.sides.find((s) => s.place === 2);
    if (!w) return null;
    return { event: eventName(m), round: m.label.toLowerCase(), winner: sideName(w), loser: l ? sideName(l) : undefined, score: l && !isMultiSide(look.category(m.category_id).format) ? scoreLine(m, w, l) : undefined, matchId: m.id };
  };

  const medals = finished
    .filter((m) => m.stage === "final" || m.stage === "bronze")
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))
    .flatMap((m) => {
      const r = result(m);
      if (!r) return [];
      const fmt = look.category(m.category_id).format;
      const w = m.sides.find((s) => s.place === 1);
      if (isMultiSide(fmt) && w) r.score = fmt === "time" ? `${((w.score.time_ms ?? 0) / 1000).toFixed(2)} seconds` : `${((w.score.cm ?? 0) / 100).toFixed(2)} metres`;
      return [{ ...r, medal: m.stage === "final" ? ("gold" as const) : ("bronze" as const) }];
    });

  const withMargins = twoSided
    .map((m) => ({ m, w: m.sides.find((s) => s.place === 1), l: m.sides.find((s) => s.place === 2) }))
    .filter((x): x is { m: Match; w: Side; l: Side } => !!x.w && !!x.l)
    .map((x) => ({ ...x, margin: margin(x.m, x.w, x.l) }));
  const byMargin = [...withMargins].sort((a, b) => a.margin - b.margin || a.m.scheduled_at.localeCompare(b.m.scheduled_at));
  const closest = byMargin[0] ? result(byMargin[0].m) : null;
  const widest = byMargin[byMargin.length - 1];
  const biggestWin = widest && widest.m.id !== byMargin[0]?.m.id ? result(widest.m) : null;

  /* the points table before and after the day */
  const matchDay = new Map(matches.map((m) => [m.id, dayOf(m.scheduled_at)]));
  const schoolIds = [...look.schools.keys()];
  const before = table(ledger.filter((l) => (matchDay.get(l.match_id) ?? 0) < day), schoolIds);
  const after = table(ledger.filter((l) => (matchDay.get(l.match_id) ?? 0) <= day), schoolIds);
  const todayPoints = new Map<string, number>();
  ledger.filter((l) => matchDay.get(l.match_id) === day).forEach((l) => todayPoints.set(l.school_id, (todayPoints.get(l.school_id) ?? 0) + l.points));
  const top = after.rows.filter((r) => r.points > 0).slice(0, 5).map((r) => ({
    rank: after.rank.get(r.id) as number,
    school: look.schools.get(r.id)?.name ?? "",
    points: r.points,
    pointsToday: todayPoints.get(r.id) ?? 0,
    change: day === 1 ? 0 : (before.rank.get(r.id) as number) - (after.rank.get(r.id) as number),
  }));
  const climbers = day === 1 ? [] : after.rows
    .filter((r) => (todayPoints.get(r.id) ?? 0) > 0)
    .map((r) => ({ id: r.id, from: before.rank.get(r.id) as number, to: after.rank.get(r.id) as number }))
    .sort((a, b) => b.from - b.to - (a.from - a.to) || a.to - b.to);
  const climber = climbers[0] && climbers[0].from - climbers[0].to > 0 ? { school: look.schools.get(climbers[0].id)?.name ?? "", from: climbers[0].from, to: climbers[0].to } : null;

  /* standouts: race and jump winners, then the biggest single-match hauls */
  const dayMatchIds = new Set(finished.map((m) => m.id));
  const raceWinners = medals.filter((r) => r.medal === "gold" && /seconds|metres/.test(r.score ?? "")).map((r) => {
    const m = finished.find((x) => x.id === r.matchId) as Match;
    const w = m.sides.find((s) => s.place === 1);
    return { who: r.winner, school: schoolOf(w), what: `won the ${r.event} final ${r.score?.includes("metres") ? "with" : "in"} ${r.score}`, matchId: r.matchId };
  });
  const hauls = stats
    .filter((s) => dayMatchIds.has(s.match_id) && s.value > 0)
    .sort((a, b) => b.value / (b.stat === "points" || b.stat === "runs" ? 10 : 1) - a.value / (a.stat === "points" || a.stat === "runs" ? 10 : 1))
    .slice(0, 3)
    .map((s) => {
      const m = finished.find((x) => x.id === s.match_id) as Match;
      const school = look.schools.get(s.school_id)?.name ?? "";
      return { who: publicName(s.athlete_id) ?? `${article(school, true)} ${school} player`, school, what: `${s.stat === "wickets" ? "took" : "scored"} ${s.value} ${UNIT[s.stat][s.value === 1 ? 0 : 1]} in the ${eventName(m)} ${m.label.toLowerCase()}`, matchId: m.id };
    });

  return {
    day,
    date: dayName(day),
    matchesPlayed: finished.length,
    titlesDecided: medals.filter((m) => m.medal === "gold").length,
    /* a race final hands out three medals, a final match two, a bronze match one */
    medalsDecided: medals.reduce((n, m) => n + (m.medal === "bronze" ? 1 : /seconds|metres/.test(m.score ?? "") ? 3 : 2), 0),
    medals,
    closest,
    biggestWin,
    table: top,
    climber,
    sharing: Object.fromEntries([...new Set(top.map((t) => t.rank))].map((r) => [r, after.rows.filter((x) => x.points > 0 && after.rank.get(x.id) === r).length])),
    standouts: [...hauls, ...raceWinners].slice(0, 5),
  };
}

const list = (items: string[]) => (items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);
const ordinal = (n: number) => `${n}${n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th"}`;

/** "Sahyadri Crest Academy", or "Sahyadri Crest Academy and three other schools" when several share second place. */
function chasers(f: RecapFacts, second: RecapFacts["table"][number]) {
  const level = f.sharing?.[second.rank] ?? f.table.filter((t) => t.rank === second.rank).length;
  const words = ["", "one other school", "two other schools", "three other schools"];
  return level > 1 ? `${second.school} and ${words[level - 1] ?? `${level - 1} other schools`}` : second.school;
}

/** A recap written from the facts alone: used when no AI model is configured, and as the fallback. */
export function templateRecap(f: RecapFacts): { title: string; body: string } {
  const [leader, second] = f.table;
  const shared = !!leader && !!second && leader.points === second.points && second.rank === leader.rank;
  const top = shared ? `${leader.school} and ${second.school} share the lead` : leader ? `${leader.school} ${f.day === 1 ? "lead" : "top the table"}` : "";
  const title = leader
    ? `Day ${f.day}: ${f.titlesDecided ? `${f.titlesDecided} ${f.titlesDecided === 1 ? "title" : "titles"} decided, ` : ""}${top}`
    : `Day ${f.day}: ${f.matchesPlayed} matches played`;
  const paras: string[] = [];

  let opener = `${f.matchesPlayed} matches finished on day ${f.day} (${f.date})`;
  if (f.titlesDecided) opener += `, and ${f.titlesDecided} ${f.titlesDecided === 1 ? "title was" : "titles were"} decided, with ${f.medalsDecided} medals handed out`;
  else if (f.medalsDecided) opener += `, and ${f.medalsDecided} bronze ${f.medalsDecided === 1 ? "medal was" : "medals were"} won`;
  opener += ".";
  if (leader) {
    opener += shared
      ? ` ${leader.school} and ${second.school} share the lead in the Baton of Pride table on ${leader.points} points each.`
      : ` ${leader.school} lead the Baton of Pride table on ${leader.points} points${second ? `, ahead of ${chasers(f, second)} on ${second.points}` : ""}.`;
  }
  paras.push(opener);

  const golds = f.medals.filter((m) => m.medal === "gold");
  const bronzes = f.medals.filter((m) => m.medal === "bronze");
  const timed = (m: RecapResult) => /seconds|metres/.test(m.score ?? "");
  if (golds.length) {
    const lines = golds.slice(0, 4).map((g) => `${g.winner} won the ${g.event} title${timed(g) ? `${g.score?.includes("metres") ? " with" : " in"} ${g.score}` : g.loser ? `, beating ${g.loser} ${g.score}` : ""}`);
    paras.push(`${lines.join(". ")}.${golds.length > 4 ? ` ${golds.length - 4} more titles were won.` : ""}`);
  }
  if (bronzes.length) paras.push(`Bronze went to ${list(bronzes.slice(0, 5).map((b) => `${b.winner} (${b.event})`))}${bronzes.length > 5 ? `, with ${bronzes.length - 5} more` : ""}.`);

  const tight: string[] = [];
  if (f.closest) tight.push(`The closest finish of the day was the ${f.closest.event} ${f.closest.round}, where ${f.closest.winner} edged ${f.closest.loser} ${f.closest.score}.`);
  if (f.biggestWin) tight.push(`The widest margin came in the ${f.biggestWin.event} ${f.biggestWin.round}: ${f.biggestWin.winner} beat ${f.biggestWin.loser} ${f.biggestWin.score}.`);
  if (tight.length) paras.push(tight.join(" "));

  /* standouts not already told as a title above */
  const told = new Set(golds.slice(0, 4).map((g) => g.matchId));
  const standouts = f.standouts.filter((s) => !told.has(s.matchId) || !/ final (in|with) /.test(s.what)).slice(0, 3);
  if (standouts.length) paras.push(`Standout performances: ${standouts.map((s) => `${s.who}${s.who.includes(s.school) ? "" : ` (${s.school})`} ${s.what}`).join("; ")}.`);
  if (f.climber) paras.push(`Biggest climber in the table: ${f.climber.school}, up from ${ordinal(f.climber.from)} to ${ordinal(f.climber.to)}.`);

  return { title, body: paras.join("\n\n") };
}

/** The day whose recap is most recent, given which days have results. */
export const lastResultDay = (matches: Match[]) => Math.max(0, ...matches.filter((m) => m.status === "final").map((m) => eventDay(m.ended_at ?? m.scheduled_at) ?? 0));

export const recapClock = clock;
