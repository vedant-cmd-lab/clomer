/* Records board and daily recap facts, from small hand-made results. */
import { describe, expect, it } from "vitest";
import { lookup } from "./format";
import { recapFacts, templateRecap } from "./recap";
import { currentRecords, formatRecord, teamScoreValue, versusArchive } from "./records";
import type { Category, Directory, LedgerRow, Match, Score, Side, Sport } from "./types";

const sport = (id: number, slug: string, name: string, format: Sport["format"], team: boolean): Sport => ({ id, slug, name, format, team, surface: "#000", on_surface: "#fff", sort: id, rules: {} });
const SPORTS = [sport(1, "athletics", "Athletics", "time", false), sport(2, "football", "Football", "goals", true), sport(3, "volleyball", "Volleyball", "sets", true)];
const cat = (id: number, sport_id: number, gender: Category["gender"], event: string | null, format: Category["format"]): Category => ({ id, sport_id, gender, event, name: `x${id}`, slug: `x${id}`, format });
const CATS = [cat(1, 1, "girls", "100m", "time"), cat(2, 2, "boys", null, "goals"), cat(3, 3, "girls", null, "sets")];
const SCHOOLS = ["a", "b", "c", "d"].map((id) => ({ id, slug: id, name: `School ${id.toUpperCase()}`, short_name: id.toUpperCase(), city: "Bengaluru", colour: "#123456" }));
const DIR: Directory = { sports: SPORTS, schools: SCHOOLS, courts: [], categories: CATS, athletes: [], publicNames: true, demo: true, demoNow: null };

let n = 0;
const side = (slot: number, school: string, score: Score, place: number | null = null, athlete: string | null = null): Side => ({ slot, school_id: school, athlete_id: athlete, score, place, is_winner: place === 1 });
const match = (category_id: number, day: number, stage: Match["stage"], sides: Side[], status: Match["status"] = "final"): Match => {
  const at = `2027-01-${String(8 + day).padStart(2, "0")}T${String(9 + (n % 8)).padStart(2, "0")}:00:00+05:30`;
  return { id: `m${++n}`, category_id, stage, label: stage === "final" ? "Final" : `Heat ${n}`, court_id: null, scheduled_at: at, status, period: null, version: 1, started_at: at, ended_at: at, winner_to: null, loser_to: null, updated_at: at, sides };
};

describe("records board", () => {
  const heat = match(1, 1, "heat", [side(1, "a", { time_ms: 12500 }, 1, "ath-a"), side(2, "b", { time_ms: 12700 }, 2, "ath-b")]);
  const final = match(1, 2, "final", [side(1, "b", { time_ms: 12400 }, 1, "ath-b"), side(2, "a", { time_ms: 12400 }, 2, "ath-a")]);
  const live = match(1, 3, "final", [side(1, "c", { time_ms: 11000 }, null, "ath-c")], "live");
  const fb = match(2, 1, "quarterfinal", [side(1, "a", { goals: 5 }, 1), side(2, "b", { goals: 1 }, 2)]);
  const fb2 = match(2, 2, "final", [side(1, "c", { goals: 5 }, 1), side(2, "d", { goals: 2 }, 2)]);
  const vb = match(3, 1, "final", [side(1, "a", { sets: [25, 20, 15] }, 1), side(2, "b", { sets: [22, 25, 10] }, 2)]);
  const recs = currentRecords([heat, final, live, fb, fb2, vb], DIR);
  const by = (key: string) => recs.find((r) => r.key === key);

  it("takes the fastest time from finished heats and finals, ignoring live races", () => {
    const r = by("athletics|100m, girls");
    expect(r?.value).toBe(12400);
    expect(r?.matchId).toBe(final.id);
  });
  it("credits the first to reach an equal mark and counts the equal", () => {
    const r = by("athletics|100m, girls");
    expect(r?.athleteId).toBe("ath-b");
    expect(r?.equalled).toBe(1);
  });
  it("keeps the earliest of two equal team scores", () => {
    const r = by("football|Football, boys");
    expect(r?.value).toBe(5);
    expect(r?.schoolId).toBe("a");
    expect(r?.athleteId).toBeNull();
  });
  it("scores volleyball by points won across sets", () => {
    expect(teamScoreValue("sets", { score: { sets: [25, 20, 15] } })).toBe(60);
    expect(by("volleyball|Volleyball, girls")?.value).toBe(60);
  });
  it("compares with the archive: lower is better for times, higher for scores", () => {
    expect(versusArchive({ value: 12400, format: "time" }, { value: 12500, format: "time" })).toBe("new");
    expect(versusArchive({ value: 12600, format: "time" }, { value: 12500, format: "time" })).toBe("short");
    expect(versusArchive({ value: 5, format: "goals" }, { value: 5, format: "goals" })).toBe("equal");
    expect(versusArchive({ value: 70, format: "points" }, undefined)).toBe("first");
  });
  it("formats each kind", () => {
    expect(formatRecord("time", 12400)).toBe("12.40s");
    expect(formatRecord("distance", 625)).toBe("6.25 m");
    expect(formatRecord("goals", 1)).toBe("1 goal");
    expect(formatRecord("runs_wickets", 142)).toBe("142 runs");
  });
});

describe("daily recap facts", () => {
  const d1 = match(2, 1, "semifinal", [side(1, "a", { goals: 2 }, 1), side(2, "b", { goals: 1 }, 2)]);
  const d1b = match(2, 1, "semifinal", [side(1, "c", { goals: 6 }, 1), side(2, "d", { goals: 0 }, 2)]);
  const race = match(1, 1, "final", [side(1, "b", { time_ms: 12300 }, 1, "ath-b"), side(2, "a", { time_ms: 12500 }, 2, "ath-a"), side(3, "c", { time_ms: 12800 }, 3, "ath-c")]);
  const d2 = match(2, 2, "final", [side(1, "c", { goals: 3 }, 1), side(2, "a", { goals: 2 }, 2)]);
  const matches = [d1, d1b, race, d2];
  const row = (m: Match, school: string, place: number, points: number): LedgerRow => ({ result_id: `${m.id}-${place}`, school_id: school, category_id: m.category_id, match_id: m.id, athlete_id: null, place, points, recorded_at: m.ended_at as string });
  const ledger = [row(race, "b", 1, 10), row(race, "a", 2, 6), row(race, "c", 3, 3), row(d2, "c", 1, 10), row(d2, "a", 2, 6)];
  const stats = [{ match_id: d1b.id, athlete_id: "p1", school_id: "c", stat: "goals" as const, value: 4 }];
  const names = (hidden: boolean) => (id: string | null) => (hidden || !id ? undefined : { "ath-b": "Asha B", p1: "Kiran C" }[id]);

  it("counts the day's finished matches, titles and medals", () => {
    const f = recapFacts(1, matches, lookup(DIR), ledger, stats, names(false));
    expect(f.matchesPlayed).toBe(3);
    expect(f.titlesDecided).toBe(1);
    expect(f.medalsDecided).toBe(3);
    expect(f.medals[0]).toMatchObject({ winner: "Asha B", event: "girls' 100m", score: "12.30 seconds" });
  });
  it("finds the closest and the widest result", () => {
    const f = recapFacts(1, matches, lookup(DIR), ledger, stats, names(false));
    expect(f.closest?.matchId).toBe(d1.id);
    expect(f.biggestWin?.matchId).toBe(d1b.id);
  });
  it("tracks movement in the table from the day before", () => {
    const f = recapFacts(2, matches, lookup(DIR), ledger, stats, names(false));
    expect(f.table[0]).toMatchObject({ school: "School C", points: 13, pointsToday: 10, rank: 1, change: 2 });
    expect(f.climber).toEqual({ school: "School C", from: 3, to: 1 });
  });
  it("names schools, not athletes, when names are hidden", () => {
    const f = recapFacts(1, matches, lookup(DIR), ledger, stats, names(true));
    expect(f.medals[0].winner).toBe("School B");
    expect(f.standouts.find((s) => s.matchId === d1b.id)?.who).toBe("A School C player");
    expect(JSON.stringify(templateRecap(f))).not.toMatch(/Asha|Kiran/);
  });
  it("writes a template recap from the facts", () => {
    const { title, body } = templateRecap(recapFacts(2, matches, lookup(DIR), ledger, stats, names(false)));
    expect(title).toMatch(/^Day 2: 1 title decided, School C top the table/);
    expect(body).toContain("School C won the boys' football title, beating School A 3–2");
    expect(body).toContain("up from 3rd to 1st");
  });
});
