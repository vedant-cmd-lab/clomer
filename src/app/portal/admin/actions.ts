"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { MatchStatus, Priority } from "@/lib/portal/types";
import { buildRecapFacts } from "@/lib/portal/recap-server";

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
  /* check every place before saving any, so a refused form changes nothing */
  const values: (number | null)[] = [];
  for (let place = 1; place <= 8; place++) {
    const raw = String(form.get(`place-${place}`) ?? "").trim();
    if (raw !== "" && !/^\d{1,3}$/.test(raw)) return fail(`Points for place ${place} must be a whole number.`);
    values.push(raw === "" ? null : Number(raw));
  }
  const db = await createClient();
  for (const [i, points] of values.entries()) {
    const { error } = await db.rpc("set_points_rule", { p_place: i + 1, p_points: points });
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

/* Recaps: the draft text comes from the form. When it was just (re)generated, the facts it was
   written from are rebuilt here on the server rather than trusted from the browser. */
export async function saveRecap(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const day = Number(form.get("day"));
  const title = String(form.get("title") ?? "").trim().slice(0, 140);
  const body = String(form.get("body") ?? "").trim().slice(0, 6000);
  const source = String(form.get("source") ?? "edited");
  const intent = String(form.get("intent") ?? "draft");
  if (![1, 2, 3, 4].includes(day)) return fail("Choose a day.");
  if (!title || !body) return fail("A recap needs a title and some text.");
  if (!["template", "ai", "edited"].includes(source)) return fail("Unknown source.");
  const facts = form.get("fresh") === "1" ? await buildRecapFacts(day) : null;
  const db = await createClient();
  const { error } = await db.rpc("save_recap", {
    p_day: day,
    p_title: title,
    p_body: body,
    p_facts: facts,
    p_source: source,
    p_model: source === "ai" ? String(form.get("model") ?? "") || null : null,
    p_publish: intent === "publish",
  });
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

export async function archiveEdition(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const db = await createClient();
  const { error } = await db.rpc("archive_current_edition", {
    p_confirm: String(form.get("confirm") ?? "").trim(),
    p_allow_unfinished: form.get("unfinished") === "on",
  });
  if (error) return fail(error.message);
  refresh();
  return { ok: true };
}

export async function removePhoto(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const db = await createClient();
  const { data, error } = await db.rpc("remove_photo", { p_id: String(form.get("id")) });
  if (error) return fail(error.message);
  /* an uploaded file goes with its photo; placeholders have no file */
  if (typeof data === "string" && data) await db.storage.from("gallery").remove([data]);
  refresh();
  return { ok: true };
}

export async function addPhoto(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const url = String(form.get("url") ?? "");
  const path = String(form.get("path") ?? "");
  if (!url || !path.startsWith("uploads/")) return fail("Upload a photo first.");
  const day = String(form.get("day") ?? "");
  const sport = String(form.get("sport") ?? "");
  const db = await createClient();
  const { error } = await db.rpc("add_photo", {
    p_url: url,
    p_storage_path: path,
    p_caption: String(form.get("caption") ?? "").slice(0, 160),
    p_alt: String(form.get("alt") ?? "").slice(0, 300),
    p_credit: String(form.get("credit") ?? "").slice(0, 80),
    p_day: day ? Number(day) : null,
    p_sport: sport ? Number(sport) : null,
    p_no_identifiable_students: form.get("consent") === "on",
  });
  if (error) {
    await db.storage.from("gallery").remove([path]);
    return fail(error.message);
  }
  refresh();
  return { ok: true };
}
