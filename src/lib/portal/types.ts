/* Portal data shapes. These mirror the Supabase schema in supabase/migrations. */

export type MatchStatus = "scheduled" | "live" | "paused" | "final" | "postponed" | "cancelled";
export type ScoreFormat = "goals" | "points" | "runs_wickets" | "sets" | "time" | "distance";
export type StageKind = "heat" | "quarterfinal" | "semifinal" | "bronze" | "final";
export type Gender = "boys" | "girls" | "mixed";
export type StaffRole = "organiser" | "coordinator" | "scorer" | "coach";
export type Priority = "info" | "important" | "urgent";

/* A side's running score. Which fields are used depends on the category's format. */
export type Score = {
  goals?: number;
  pens?: number;
  points?: number;
  runs?: number;
  wickets?: number;
  overs?: string;
  sets?: number[];
  time_ms?: number;
  cm?: number;
};

/* period_name: what one unit of a sets match is called, "set" (volleyball, tennis) or "game" (badminton, table tennis, squash). */
export type SportRules = { label?: string; best_of?: number; to?: number; decider_to?: number; unit?: string; overs?: number; period_name?: "set" | "game" };

export type Sport = {
  id: number;
  slug: string;
  name: string;
  format: ScoreFormat;
  team: boolean;
  surface: string;
  on_surface: string;
  sort: number;
  rules: SportRules;
};
export type School = { id: string; slug: string; name: string; short_name: string; city: string; colour: string };
export type Court = { id: number; slug: string; name: string; area: string; sport_id: number | null };
export type Category = { id: number; sport_id: number; gender: Gender; event: string | null; name: string; slug: string; format: ScoreFormat };
export type Athlete = { id: string; school_id: string; sport_id: number; display_name: string; class: number; gender?: Gender; squad_no?: number | null };

export type Stat = "goals" | "points" | "runs" | "wickets";
export type PlayerTotal = { athlete_id: string; school_id: string; sport_id: number; gender: Gender; stat: Stat; total: number; matches: number };
export type PlayerOfDay = { day: number; athlete_id: string; school_id: string; reason: string; picked_at: string };

export type Side = {
  slot: number;
  school_id: string | null;
  athlete_id: string | null;
  score: Score;
  place: number | null;
  is_winner: boolean | null;
};

export type Match = {
  id: string;
  category_id: number;
  stage: StageKind;
  label: string;
  court_id: number | null;
  scheduled_at: string;
  status: MatchStatus;
  period: string | null;
  version: number;
  started_at: string | null;
  ended_at: string | null;
  winner_to: string | null;
  loser_to: string | null;
  updated_at: string;
  sides: Side[];
};

/* What a realtime "match" broadcast carries. */
export type MatchUpdate = Pick<Match, "id" | "status" | "period" | "version" | "scheduled_at" | "court_id" | "started_at" | "ended_at" | "updated_at" | "sides"> & {
  event?: ScoreEvent | null;
};

export type ScoreEvent = {
  id: number;
  kind: "start" | "score" | "status" | "undo" | "final" | "reopen" | "reschedule";
  snapshot: { status: MatchStatus; period: string | null; sides: Pick<Side, "slot" | "score" | "place" | "is_winner">[] };
  note: string | null;
  created_at: string;
  reverted_at?: string | null;
};

export type Announcement = {
  id: string;
  title: string;
  body: string;
  priority: Priority;
  sport_id: number | null;
  pinned: boolean;
  published_at: string;
};

export type LedgerRow = {
  result_id: string;
  school_id: string;
  category_id: number;
  match_id: string;
  athlete_id: string | null;
  place: number;
  points: number;
  recorded_at: string;
};

export type Standing = { school_id: string; points: number; firsts: number; seconds: number; thirds: number; last_scored_at: string | null };

export type Staff = {
  user_id: string;
  display_name: string;
  role: StaffRole;
  sport_id: number | null;
  court_id: number | null;
  school_id: string | null;
  email: string | null;
};

/* Everything needed to put names on ids. Small enough to send to the browser once per page. */
export type Directory = {
  sports: Sport[];
  schools: School[];
  courts: Court[];
  categories: Category[];
  athletes: Athlete[];
  publicNames: boolean;
  demo: boolean;
  demoNow: string | null;
};

export type Edition = {
  id: number;
  slug: string;
  name: string;
  city: string;
  starts_on: string;
  ends_on: string;
  is_current: boolean;
  status: "live" | "archived";
  is_sample: boolean;
  archived_at: string | null;
  note: string | null;
};

export type Recap = {
  day: number;
  title: string;
  body: string;
  facts: unknown;
  source: "template" | "ai" | "edited";
  model: string | null;
  status: "draft" | "published";
  generated_at: string;
  published_at: string | null;
  updated_at: string;
};

export type Photo = {
  id: string;
  day: number | null;
  sport_id: number | null;
  url: string;
  storage_path: string | null;
  caption: string;
  alt: string;
  credit: string | null;
  is_placeholder: boolean;
  created_at: string;
};

export type ArchivedStanding = { rank: number; school_id: string | null; school_name: string; school_short: string; school_city: string; school_colour: string; points: number; golds: number; silvers: number; bronzes: number };
export type ArchivedRecord = {
  id: number;
  edition_id: number;
  kind: "mark" | "team_score";
  sport_slug: string;
  event: string;
  format: ScoreFormat;
  value: number;
  athlete_name: string | null;
  school_id: string | null;
  school_name: string;
  school_short: string;
  school_colour: string;
  match_label: string;
  match_id: string | null;
  set_on: string;
};
