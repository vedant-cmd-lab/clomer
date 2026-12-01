/* What each role may do, mirrored from the database functions (private.can_score / can_manage).
   The database is the authority; these only decide which buttons and pages to show. */
import type { Directory, Match, Staff } from "./types";

const sportOfMatch = (dir: Directory, m: Pick<Match, "category_id">) => dir.categories.find((c) => c.id === m.category_id)?.sport_id;

export function canScore(staff: Staff | null, m: Pick<Match, "category_id" | "court_id">, dir: Directory): boolean {
  if (!staff) return false;
  if (staff.role === "organiser") return true;
  if (staff.role === "coordinator") return sportOfMatch(dir, m) === staff.sport_id;
  if (staff.role === "scorer") return m.court_id === staff.court_id;
  return false;
}

export function canManage(staff: Staff | null, m: Pick<Match, "category_id">, dir: Directory): boolean {
  if (!staff) return false;
  return staff.role === "organiser" || (staff.role === "coordinator" && sportOfMatch(dir, m) === staff.sport_id);
}

/** The matches a staff member looks after: everything, a sport, a court, or a school's. */
export function myMatches(staff: Staff, matches: Match[], dir: Directory): Match[] {
  switch (staff.role) {
    case "organiser": return matches;
    case "coordinator": return matches.filter((m) => sportOfMatch(dir, m) === staff.sport_id);
    case "scorer": return matches.filter((m) => m.court_id === staff.court_id);
    case "coach": return matches.filter((m) => m.sides.some((s) => s.school_id === staff.school_id));
  }
}

export function scopeLabel(staff: Staff, dir: Directory): string {
  switch (staff.role) {
    case "organiser": return "Whole event";
    case "coordinator": return dir.sports.find((s) => s.id === staff.sport_id)?.name ?? "One sport";
    case "scorer": return dir.courts.find((c) => c.id === staff.court_id)?.name ?? "One court";
    case "coach": return dir.schools.find((s) => s.id === staff.school_id)?.name ?? "One school";
  }
}
