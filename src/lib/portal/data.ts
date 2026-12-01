import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Announcement, ArchivedRecord, ArchivedStanding, Athlete, Edition, Photo, Recap, Category, Court, Directory, LedgerRow, Match, PlayerOfDay, PlayerTotal, School, ScoreEvent, Sport, Staff, Standing } from "./types";

/* Server-side reads for the portal. Everything goes through the visitor's own Supabase session,
   so row level security decides what they see (e.g. athletes' names). Each read is cached
   for the length of one request. */

const MATCH_COLUMNS =
  "id, category_id, stage, label, court_id, scheduled_at, status, period, version, started_at, ended_at, winner_to, loser_to, updated_at, sides:match_sides(slot, school_id, athlete_id, score, place, is_winner)";

function must<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`Portal: could not load ${what}: ${res.error.message}`);
  return res.data as T;
}

export const getDirectory = cache(async (): Promise<Directory> => {
  const db = await createClient();
  const [sports, schools, courts, categories, athletes, settings] = await Promise.all([
    db.from("sports").select("id, slug, name, format, team, surface, on_surface, sort, rules").order("sort"),
    db.from("schools").select("id, slug, name, short_name, city, colour").order("name"),
    db.from("courts").select("id, slug, name, area, sport_id").order("id"),
    db.from("categories").select("id, sport_id, gender, event, name, slug, format").order("id"),
    db.from("athletes").select("id, school_id, sport_id, display_name, class"),
    db.from("settings").select("key, value"),
  ]);
  const set = new Map((must(settings, "settings") as { key: string; value: unknown }[]).map((s) => [s.key, s.value]));
  return {
    sports: must(sports, "sports") as Sport[],
    schools: must(schools, "schools") as School[],
    courts: must(courts, "courts") as Court[],
    categories: must(categories, "categories") as Category[],
    /* only individual-sport athletes travel with every page; team squads load where they are shown */
    athletes: (must(athletes, "athletes") as Athlete[]).filter((a) => !(must(sports, "sports") as Sport[]).find((sp) => sp.id === a.sport_id)?.team),
    publicNames: set.get("public_athlete_names") === true,
    demo: set.get("demo_data") === true,
    demoNow: typeof set.get("demo_now") === "string" ? (set.get("demo_now") as string) : null,
  };
});

export const getAllMatches = cache(async (): Promise<Match[]> => {
  const db = await createClient();
  const rows = must(await db.from("matches").select(MATCH_COLUMNS).order("scheduled_at").order("label"), "matches") as Match[];
  rows.forEach((m) => m.sides.sort((a, b) => a.slot - b.slot));
  return rows;
});

export async function getMatch(id: string): Promise<Match | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  return (await getAllMatches()).find((m) => m.id === id) ?? null;
}

export async function getEvents(matchId: string): Promise<ScoreEvent[]> {
  const db = await createClient();
  return must(
    await db.from("score_events").select("id, kind, snapshot, note, created_at, reverted_at").eq("match_id", matchId).order("id", { ascending: false }).limit(60),
    "score log",
  ) as ScoreEvent[];
}

export const getStandings = cache(async (): Promise<Standing[]> => {
  const db = await createClient();
  const [res, dir] = await Promise.all([db.from("school_standings").select("school_id, points, firsts, seconds, thirds, last_scored_at"), getDirectory()]);
  /* alphabetical first, so schools level on everything always appear in the same order (the sort is stable) */
  const name = new Map(dir.schools.map((s) => [s.id, s.name]));
  const rows = (must(res, "standings") as Standing[]).sort((a, b) => (name.get(a.school_id) ?? "").localeCompare(name.get(b.school_id) ?? ""));
  return sortStandings(rows, "points");
});

export type StandingsOrder = "points" | "medals";

/* Points: most points, ties split by golds, then silvers, then bronzes.
   Medals: most golds, then silvers, then bronzes, ties split by points. */
const keys = (r: Standing, by: StandingsOrder) => (by === "points" ? [r.points, r.firsts, r.seconds, r.thirds] : [r.firsts, r.seconds, r.thirds, r.points]);

export function sortStandings(rows: Standing[], by: StandingsOrder): Standing[] {
  return [...rows].sort((a, b) => {
    const ka = keys(a, by), kb = keys(b, by);
    for (let i = 0; i < ka.length; i++) if (kb[i] !== ka[i]) return kb[i] - ka[i];
    return 0;
  });
}

/** Standing position in rows already sorted by `by`, with ties sharing a rank. */
export function ranks(rows: Standing[], by: StandingsOrder = "points"): Record<string, number> {
  const out: Record<string, number> = {};
  rows.forEach((r, i) => {
    const prev = rows[i - 1];
    const same = prev && keys(prev, by).every((v, k) => v === keys(r, by)[k]);
    out[r.school_id] = same ? out[prev.school_id] : i + 1;
  });
  return out;
}

export const getLedger = cache(async (schoolId?: string): Promise<LedgerRow[]> => {
  const db = await createClient();
  let query = db.from("points_ledger").select("result_id, school_id, category_id, match_id, athlete_id, place, points, recorded_at").order("recorded_at", { ascending: false });
  if (schoolId) query = query.eq("school_id", schoolId);
  return must(await query, "points ledger") as LedgerRow[];
});

/** Results that were corrected: kept on record so every change to the points can be traced. */
export async function getRevokedResults(filter: { schoolId?: string; matchId?: string }) {
  const db = await createClient();
  let query = db.from("results").select("id, category_id, match_id, place, school_id, recorded_at, revoked_at, revoke_reason").not("revoked_at", "is", null).order("revoked_at", { ascending: false });
  if (filter.schoolId) query = query.eq("school_id", filter.schoolId);
  if (filter.matchId) query = query.eq("match_id", filter.matchId);
  return must(await query, "corrections") as { id: string; category_id: number; match_id: string; place: number; school_id: string; recorded_at: string; revoked_at: string; revoke_reason: string | null }[];
}

export const getPointsRules = cache(async () => {
  const db = await createClient();
  return must(await db.from("points_rules").select("place, points").order("place"), "points table") as { place: number; points: number }[];
});

export const getAnnouncements = cache(async (): Promise<Announcement[]> => {
  const db = await createClient();
  return must(
    await db.from("announcements").select("id, title, body, priority, sport_id, pinned, published_at").order("pinned", { ascending: false }).order("published_at", { ascending: false }),
    "announcements",
  ) as Announcement[];
});

/** The signed-in staff member, or null for visitors and accounts without a staff role. */
export const getStaff = cache(async (): Promise<Staff | null> => {
  const db = await createClient();
  const { data } = await db.auth.getUser();
  if (!data.user) return null;
  const { data: row } = await db.from("staff").select("user_id, display_name, role, sport_id, court_id, school_id").eq("user_id", data.user.id).maybeSingle();
  return row ? ({ ...(row as Omit<Staff, "email">), email: data.user.email ?? null } as Staff) : null;
});

/** A school's squads (every sport), in squad-number order. Names follow the athletes' access rules. */
export async function getSquads(schoolId: string): Promise<Athlete[]> {
  const db = await createClient();
  return must(
    await db.from("athletes").select("id, school_id, sport_id, display_name, class, gender, squad_no").eq("school_id", schoolId).order("sport_id").order("gender").order("squad_no", { nullsFirst: false }),
    "squad",
  ) as Athlete[];
}

/** Athletes by id, for naming performers. Hidden names simply do not come back. */
export async function getAthletes(ids: string[]): Promise<Map<string, Athlete>> {
  if (!ids.length) return new Map();
  const db = await createClient();
  const rows = must(await db.from("athletes").select("id, school_id, sport_id, display_name, class, gender, squad_no").in("id", ids), "athletes") as Athlete[];
  return new Map(rows.map((a) => [a.id, a]));
}

export const getPlayerTotals = cache(async (): Promise<PlayerTotal[]> => {
  const db = await createClient();
  return must(await db.from("player_totals").select("athlete_id, school_id, sport_id, gender, stat, total, matches").order("total", { ascending: false }), "player totals") as PlayerTotal[];
});

export const getPlayersOfDay = cache(async (): Promise<PlayerOfDay[]> => {
  const db = await createClient();
  return must(await db.from("player_of_day").select("day, athlete_id, school_id, reason, picked_at").order("day"), "player of the day") as PlayerOfDay[];
});

/** Per-player contributions in the given matches (for picking a player of the day). */
export async function getPlayerStats(matchIds: string[]) {
  if (!matchIds.length) return [];
  const db = await createClient();
  return must(await db.from("player_stats").select("match_id, athlete_id, school_id, stat, value").in("match_id", matchIds), "player stats") as {
    match_id: string;
    athlete_id: string;
    school_id: string;
    stat: "goals" | "points" | "runs" | "wickets";
    value: number;
  }[];
}

const EDITION_COLUMNS = "id, slug, name, city, starts_on, ends_on, is_current, status, is_sample, archived_at, note";

/** Every edition, newest first. */
export const getEditions = cache(async (): Promise<Edition[]> => {
  const db = await createClient();
  return must(await db.from("editions").select(EDITION_COLUMNS).order("starts_on", { ascending: false }), "editions") as Edition[];
});

export const getCurrentEdition = cache(async (): Promise<Edition | null> => (await getEditions()).find((e) => e.is_current) ?? null);

/** Recaps the visitor may read: published ones for the public, drafts too for organisers. */
export const getRecaps = cache(async (): Promise<Recap[]> => {
  const db = await createClient();
  const edition = await getCurrentEdition();
  if (!edition) return [];
  return must(
    await db.from("recaps").select("day, title, body, facts, source, model, status, generated_at, published_at, updated_at").eq("edition_id", edition.id).order("day"),
    "recaps",
  ) as Recap[];
});

export const getPhotos = cache(async (editionId?: number): Promise<Photo[]> => {
  const db = await createClient();
  const edition = editionId ?? (await getCurrentEdition())?.id;
  if (!edition) return [];
  return must(
    await db.from("photos").select("id, day, sport_id, url, storage_path, caption, alt, credit, is_placeholder, created_at").eq("edition_id", edition).order("day", { nullsFirst: true }).order("created_at"),
    "photos",
  ) as Photo[];
});

/** An archived edition's frozen standings. */
export async function getArchivedStandings(editionId: number): Promise<ArchivedStanding[]> {
  const db = await createClient();
  return must(
    await db.from("edition_standings").select("rank, school_id, school_name, school_short, school_city, school_colour, points, golds, silvers, bronzes").eq("edition_id", editionId).order("rank").order("school_name"),
    "archived standings",
  ) as ArchivedStanding[];
}

/** Records from archived editions. Athletes' names come back only when public names are on. */
export const getArchivedRecords = cache(async (editionId?: number): Promise<ArchivedRecord[]> => {
  const db = await createClient();
  let query = db.from("archived_records").select("id, edition_id, kind, sport_slug, event, format, value, athlete_name, school_id, school_name, school_short, school_colour, match_label, match_id, set_on").order("sport_slug").order("event");
  if (editionId !== undefined) query = query.eq("edition_id", editionId);
  return must(await query, "archived records") as ArchivedRecord[];
});

/** Names a public page may print: only when public names are on and the school has confirmed consent.
    Checked explicitly because staff sessions can read names the public cannot. */
export async function getPublicNames(ids: string[]): Promise<Map<string, string>> {
  const dir = await getDirectory();
  if (!dir.publicNames || !ids.length) return new Map();
  const db = await createClient();
  const rows = must(await db.from("athletes").select("id, display_name, consent_public").in("id", ids), "athletes") as { id: string; display_name: string; consent_public: boolean }[];
  return new Map(rows.filter((r) => r.consent_public).map((r) => [r.id, r.display_name]));
}
