/* Wording for automatic schedule-change announcements. */
import { EVENT_DAYS } from "./format";
import type { MatchStatus } from "./types";

export type Slot = { day: string; time: string; court: number; status: MatchStatus };

/* 24-hour, like every time shown in the portal ("15:30") */
const time24 = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};
const dayNo = (day: string) => EVENT_DAYS.indexOf(day as (typeof EVENT_DAYS)[number]) + 1;

/** The announcement a schedule change implies, e.g. "Boys football semi-final 1 moved to Football turf B, starting 15:30 on Day 2." */
export function scheduleNotice(subject: string, from: Slot, to: Slot, courtName: (id: number) => string): string | null {
  const Subject = subject.charAt(0).toUpperCase() + subject.slice(1);
  if (to.status === "cancelled") return from.status === "cancelled" ? null : `${Subject} is cancelled.`;
  if (to.status === "postponed") return from.status === "postponed" ? null : `${Subject} is postponed. A new time will be announced.`;
  const when = `${time24(to.time)} on Day ${dayNo(to.day)}`;
  if (from.status !== "scheduled") return `${Subject} is back on: ${when}, ${courtName(to.court)}.`;
  const courtMoved = from.court !== to.court;
  const timeMoved = from.day !== to.day || from.time !== to.time;
  if (courtMoved && timeMoved) return `${Subject} moved to ${courtName(to.court)}, starting ${when}.`;
  if (courtMoved) return `${Subject} moved to ${courtName(to.court)}, same time (${when}).`;
  if (timeMoved) return `${Subject} now starts at ${when}, ${courtName(to.court)}.`;
  return null;
}
