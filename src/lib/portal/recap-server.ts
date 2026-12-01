import "server-only";
import { getAllMatches, getDirectory, getLedger, getPlayerStats, getPublicNames, getRecaps } from "./data";
import { eventDay, lookup } from "./format";
import { recapFacts, templateRecap, type RecapFacts } from "./recap";
import type { Recap } from "./types";

/** The facts for one day's recap, from the database as it stands. Names follow the public-names
    setting even when an organiser (who can see every name) generates the recap. */
export async function buildRecapFacts(day: number): Promise<RecapFacts> {
  const [dir, matches, ledger] = await Promise.all([getDirectory(), getAllMatches(), getLedger()]);
  const dayMatches = matches.filter((m) => m.status === "final" && eventDay(m.scheduled_at) === day);
  const stats = await getPlayerStats(dayMatches.map((m) => m.id));
  const ids = [...new Set([...dayMatches.flatMap((m) => m.sides.flatMap((s) => (s.athlete_id ? [s.athlete_id] : []))), ...stats.map((s) => s.athlete_id)])];
  const names = await getPublicNames(ids);
  return { ...recapFacts(day, matches, lookup(dir), ledger, stats, (id) => (id ? names.get(id) : undefined)), namesPublic: dir.publicNames };
}

/** Days that have finished matches, so a recap can be written for them. */
export async function daysWithResults(): Promise<number[]> {
  const matches = await getAllMatches();
  return [1, 2, 3, 4].filter((d) => matches.some((m) => m.status === "final" && eventDay(m.scheduled_at) === d));
}

/** Published recaps as the public may see them. A recap written while athletes' names were public
    still carries them in its text; while names are off, it is re-written from the results without
    names (title, text and facts), and `redacted` says so. */
export async function getPublicRecaps(): Promise<(Recap & { redacted: boolean })[]> {
  const [dir, recaps] = await Promise.all([getDirectory(), getRecaps()]);
  const published = recaps.filter((r) => r.status === "published");
  return Promise.all(
    published.map(async (r) => {
      const usedNames = (r.facts as { namesPublic?: boolean } | null)?.namesPublic !== false;
      if (dir.publicNames || !usedNames) return { ...r, redacted: false };
      const facts = await buildRecapFacts(r.day);
      return { ...r, ...templateRecap(facts), facts, source: "template" as const, redacted: true };
    }),
  );
}
