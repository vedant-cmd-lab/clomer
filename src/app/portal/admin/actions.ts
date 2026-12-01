"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { MatchStatus, Priority } from "@/lib/portal/types";

/* Staff actions that come from forms. Each calls a database function that checks the caller's role
   and scope itself, so these wrappers only shape the input and report errors back. */

export type ActionResult = { ok: boolean; error?: string };

const fail = (message: string): ActionResult => ({ ok: false, error: message.replace(/^version_conflict: /, "") });

export async function reopenMatch(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const db = await createClient();
  const { error } = await db.rpc("reopen_match", {
    p_match: String(form.get("match")),
    p_version: Number(form.get("version")),
    p_reason: String(form.get("reason") ?? "").trim(),
  });
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

export async function rescheduleMatch(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const day = String(form.get("day"));
  const time = String(form.get("time"));
  if (!/^2027-01-(09|1[0-2])$/.test(day) || !/^\d{2}:\d{2}$/.test(time)) return fail("Pick a day and a time during the event.");
  const db = await createClient();
  const { error } = await db.rpc("reschedule_match", {
    p_match: String(form.get("match")),
    p_version: Number(form.get("version")),
    p_at: `${day}T${time}:00+05:30`,
    p_court: Number(form.get("court")),
    p_status: String(form.get("status")) as MatchStatus,
    /* the announcement goes out in the same transaction as the change, only if the box was ticked */
    p_notice_title: form.get("notice") ? String(form.get("noticeTitle") ?? "").slice(0, 160) : null,
    p_notice_body: form.get("notice") ? String(form.get("notice")).trim().slice(0, 400) : null,
  });
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

export async function postAnnouncement(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const title = String(form.get("title") ?? "").trim();
  const body = String(form.get("body") ?? "").trim();
  if (!title || !body) return fail("Give the announcement a title and a message.");
  const sport = String(form.get("sport") ?? "");
  const db = await createClient();
  const { error } = await db.rpc("post_announcement", {
    p_title: title,
    p_body: body,
    p_priority: String(form.get("priority") ?? "info") as Priority,
    p_sport: sport ? Number(sport) : null,
    p_pinned: form.get("pinned") === "on",
  });
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

export async function changeAnnouncement(form: FormData) {
  const db = await createClient();
  await db.rpc("update_announcement", {
    p_id: String(form.get("id")),
    p_pinned: form.get("pinned") === "true",
    p_delete: form.get("delete") === "true",
  });
  refresh();
}

export async function setPublicNames(form: FormData) {
  const db = await createClient();
  await db.rpc("set_setting", { p_key: "public_athlete_names", p_value: form.get("value") === "true" });
  refresh();
}

export async function savePointsRules(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const db = await createClient();
  for (let place = 1; place <= 8; place++) {
    const raw = String(form.get(`place-${place}`) ?? "").trim();
    if (raw !== "" && !/^\d{1,3}$/.test(raw)) return fail(`Points for place ${place} must be a whole number.`);
    const { error } = await db.rpc("set_points_rule", { p_place: place, p_points: raw === "" ? null : Number(raw) });
    if (error) return fail(error.message);
  }
  refresh();
  return { ok: true };
}

export async function setPlayerOfDay(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const day = Number(form.get("day"));
  const clear = form.get("clear") === "true";
  const athlete = String(form.get("athlete") ?? "");
  const reason = String(form.get("reason") ?? "").trim().slice(0, 240);
  if (!clear && !athlete) return fail("Choose an athlete.");
  if (!clear && !reason) return fail("Say why they are the player of the day.");
  const db = await createClient();
  const { error } = await db.rpc("set_player_of_day", { p_day: day, p_athlete: clear ? null : athlete, p_reason: clear ? null : reason });
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}
