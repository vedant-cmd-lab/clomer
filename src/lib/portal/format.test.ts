/* Winner logic for every sport: what the scoring desk pre-fills when a scorer taps "finish".
   Rules mirror the seeded sports (supabase/seed.sql). */
import { describe, expect, it } from "vitest";
import { decideResult, headline, setsWon } from "./format";
import type { Score, Side, SportRules } from "./types";

const side = (slot: number, score: Score, school = `school-${slot}`): Side => ({ slot, school_id: school, athlete_id: null, score, place: null, is_winner: null });
const two = (a: Score, b: Score) => [side(1, a), side(2, b)];
const winner = (d: ReturnType<typeof decideResult>) => Number(Object.entries(d.places).find(([, p]) => p === 1)?.[0] ?? 0);

const RULES: Record<string, SportRules> = {
  volleyball: { best_of: 3, to: 25, decider_to: 15, period_name: "set" },
  badminton: { best_of: 3, to: 21 },
  tennis: { best_of: 3, to: 6, unit: "games", period_name: "set" },
  tableTennis: { best_of: 5, to: 11 },
  squash: { best_of: 5, to: 11 },
};

describe("cricket (runs, wickets, overs)", () => {
  it("the side batting first wins by defending its total", () => {
    const d = decideResult("runs_wickets", {}, two({ runs: 112, wickets: 6, overs: "10.0" }, { runs: 98, wickets: 8, overs: "10.0" }));
    expect(winner(d)).toBe(1);
    expect(d.issue).toBeNull();
  });
  it("the chasing side wins by passing the total, whatever the wickets", () => {
    const d = decideResult("runs_wickets", {}, two({ runs: 96, wickets: 2, overs: "10.0" }, { runs: 97, wickets: 7, overs: "8.4" }));
    expect(winner(d)).toBe(2);
  });
  it("a tie is not decided by the score", () => {
    const d = decideResult("runs_wickets", {}, two({ runs: 80, wickets: 5, overs: "10.0" }, { runs: 80, wickets: 9, overs: "10.0" }));
    expect(d.places).toEqual({});
    expect(d.issue).toMatch(/tied/);
  });
  it("shows runs and wickets", () => {
    expect(headline("runs_wickets", { runs: 96, wickets: 6, overs: "10.0" }, undefined, "final")).toBe("96/6");
  });
});

describe("football (goals, then penalties)", () => {
  it("more goals wins", () => {
    expect(winner(decideResult("goals", {}, two({ goals: 1 }, { goals: 3 })))).toBe(2);
  });
  it("level on goals goes to penalties", () => {
    const d = decideResult("goals", {}, two({ goals: 2, pens: 4 }, { goals: 2, pens: 5 }));
    expect(winner(d)).toBe(2);
    expect(d.issue).toBeNull();
  });
  it("level with no shoot-out is not decided", () => {
    const d = decideResult("goals", {}, two({ goals: 1 }, { goals: 1 }));
    expect(d.places).toEqual({});
    expect(d.issue).toMatch(/penalty/);
  });
  it("an empty score counts as nil-nil", () => {
    expect(decideResult("goals", {}, two({}, {})).issue).not.toBeNull();
  });
});

describe("basketball (points)", () => {
  it("more points wins", () => {
    expect(winner(decideResult("points", {}, two({ points: 54 }, { points: 51 })))).toBe(1);
  });
  it("level is not decided", () => {
    expect(decideResult("points", {}, two({ points: 40 }, { points: 40 })).places).toEqual({});
  });
});

describe("volleyball (best of 3 sets)", () => {
  it("two sets wins, including a deciding set to 15", () => {
    const d = decideResult("sets", RULES.volleyball, two({ sets: [25, 21, 15] }, { sets: [22, 25, 12] }));
    expect(winner(d)).toBe(1);
    expect(d.issue).toBeNull();
  });
  it("one set each is level", () => {
    expect(decideResult("sets", RULES.volleyball, two({ sets: [25, 18] }, { sets: [20, 25] })).issue).toMatch(/Level at 1–1/);
  });
  it("one set up is not yet a win", () => {
    const d = decideResult("sets", RULES.volleyball, two({ sets: [25] }, { sets: [19] }));
    expect(winner(d)).toBe(1);
    expect(d.issue).toMatch(/Neither side has won 2 sets/);
  });
});

describe("badminton (best of 3 games to 21)", () => {
  it("straight games", () => {
    expect(winner(decideResult("sets", RULES.badminton, two({ sets: [17, 19] }, { sets: [21, 21] })))).toBe(2);
  });
  it("extended games count like any other (22–20)", () => {
    const d = decideResult("sets", RULES.badminton, two({ sets: [22, 18, 21] }, { sets: [20, 21, 16] }));
    expect(winner(d)).toBe(1);
    expect(setsWon([22, 18, 21], [20, 21, 16])).toEqual([2, 1]);
  });
});

describe("tennis (best of 3 sets, scored in games)", () => {
  it("two sets wins, tie-break set counts 7–6", () => {
    const d = decideResult("sets", RULES.tennis, two({ sets: [6, 6] }, { sets: [3, 7] }));
    expect(d.issue).toMatch(/Level at 1–1 in sets/);
    const done = decideResult("sets", RULES.tennis, two({ sets: [6, 6, 6] }, { sets: [3, 7, 4] }));
    expect(winner(done)).toBe(1);
    expect(done.issue).toBeNull();
  });
});

describe("table tennis and squash (best of 5 games to 11)", () => {
  it("three games wins", () => {
    const d = decideResult("sets", RULES.tableTennis, two({ sets: [11, 9, 12, 5] }, { sets: [8, 11, 10, 11] }));
    expect(d.issue).toMatch(/Level at 2–2/);
    const done = decideResult("sets", RULES.tableTennis, two({ sets: [11, 9, 12, 5, 11] }, { sets: [8, 11, 10, 11, 7] }));
    expect(winner(done)).toBe(1);
  });
  it("squash: two games up is not yet a win", () => {
    const d = decideResult("sets", RULES.squash, two({ sets: [11, 11] }, { sets: [4, 6] }));
    expect(winner(d)).toBe(1);
    expect(d.issue).toMatch(/won 3 games/);
  });
});

describe("athletics 100m and swimming 50m (fastest time wins)", () => {
  const lanes = [side(1, { time_ms: 12210 }), side(2, { time_ms: 11980 }), side(3, { time_ms: 12050 }), side(4, {})];
  it("orders by time and puts a missing time last", () => {
    const d = decideResult("time", {}, lanes);
    expect(d.places).toEqual({ 2: 1, 3: 2, 1: 3, 4: 4 });
    expect(d.issue).toMatch(/1 without a time/);
  });
  it("a dead heat for first is flagged", () => {
    expect(decideResult("time", {}, [side(1, { time_ms: 28440 }), side(2, { time_ms: 28440 })]).issue).toMatch(/equal/);
  });
  it("swimming times format to hundredths", () => {
    expect(headline("time", { time_ms: 28440 }, undefined, "final")).toBe("28.44s");
  });
});

describe("athletics long jump (longest jump wins)", () => {
  it("orders by distance, furthest first", () => {
    const d = decideResult("distance", {}, [side(1, { cm: 512 }), side(2, { cm: 604 }), side(3, { cm: 587 })]);
    expect(d.places).toEqual({ 2: 1, 3: 2, 1: 3 });
    expect(d.issue).toBeNull();
  });
});

describe("sides still to be decided", () => {
  it("a match missing a side cannot be decided", () => {
    const d = decideResult("goals", {}, [side(1, { goals: 1 }), { ...side(2, {}), school_id: null }]);
    expect(d.places).toEqual({});
  });
});

import { scheduleNotice, type Slot } from "./notices";

describe("schedule-change announcements", () => {
  const court = (id: number) => ({ 3: "Football turf A", 4: "Football turf B" })[id] ?? "?";
  const from: Slot = { day: "2027-01-10", time: "09:30", court: 3, status: "scheduled" };
  const subject = "boys football semi-final 1";
  it("names the new court and time", () => {
    expect(scheduleNotice(subject, from, { ...from, court: 4, time: "15:30" }, court)).toBe("Boys football semi-final 1 moved to Football turf B, starting 3:30 pm on Day 2.");
  });
  it("says when only the time moves", () => {
    expect(scheduleNotice(subject, from, { ...from, day: "2027-01-11", time: "12:00" }, court)).toBe("Boys football semi-final 1 now starts at 12:00 pm on Day 3, Football turf A.");
  });
  it("postponements and cancellations", () => {
    expect(scheduleNotice(subject, from, { ...from, status: "postponed" }, court)).toMatch(/is postponed/);
    expect(scheduleNotice(subject, from, { ...from, status: "cancelled" }, court)).toBe("Boys football semi-final 1 is cancelled.");
  });
  it("a postponed match back on the schedule", () => {
    expect(scheduleNotice(subject, { ...from, status: "postponed" }, { ...from, time: "17:00" }, court)).toBe("Boys football semi-final 1 is back on: 5:00 pm on Day 2, Football turf A.");
  });
  it("nothing to announce when nothing changed", () => {
    expect(scheduleNotice(subject, from, from, court)).toBeNull();
  });
});

import { bestMarks, topTotals } from "./performers";
import type { Match, PlayerTotal } from "./types";

describe("top performers", () => {
  const t = (athlete_id: string, total: number, matches: number, gender: "boys" | "girls" = "boys"): PlayerTotal => ({ athlete_id, school_id: "s", sport_id: 2, gender, stat: "goals", total, matches });
  it("ranks by total, then by fewer matches", () => {
    const rows = [t("a", 3, 3), t("b", 4, 2), t("c", 3, 1), t("d", 9, 1, "girls")];
    expect(topTotals(rows, 2, "goals", "boys").map((r) => r.athlete_id)).toEqual(["b", "c", "a"]);
  });
  const match = (id: string, status: Match["status"], marks: [string, number][]): Match => ({
    id, category_id: 7, stage: "heat", label: "Heat", court_id: 1, scheduled_at: "2027-01-09T08:00:00+05:30", status, period: null, version: 1,
    started_at: null, ended_at: null, winner_to: null, loser_to: null, updated_at: "",
    sides: marks.map(([a, v], i) => ({ slot: i + 1, school_id: `school-${a}`, athlete_id: a, score: { time_ms: v }, place: null, is_winner: null })),
  });
  it("keeps each athlete's fastest time across heats and the final, ignoring unplayed races", () => {
    const ms = [match("h1", "final", [["x", 12300], ["y", 12100]]), match("f", "final", [["x", 11900], ["y", 12500]]), match("later", "scheduled", [["z", 1]])];
    expect(bestMarks(ms, 7, "time").map((m) => [m.athlete_id, m.value])).toEqual([["x", 11900], ["y", 12100]]);
  });
});
