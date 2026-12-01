import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAllMatches, getDirectory, getStaff } from "@/lib/portal/data";
import { ago, clock, eventDay, headline, isMultiSide, lookup, STATUS_LABEL, type Lookup } from "@/lib/portal/format";
import type { Match, MatchStatus, Score } from "@/lib/portal/types";
import { Empty, SectionHead } from "@/components/portal/ui";

export const metadata: Metadata = { title: "Audit log" };

type Snapshot = { status?: MatchStatus; period?: string | null; scheduled_at?: string; court_id?: number | null; sides?: { slot: number; score: Score; place: number | null }[] };
type MatchRow = { id: number; at: string; match_id: string; sport_id: number; kind: string; note: string | null; actor: string | null; actor_name: string | null; before: Snapshot | null; after: Snapshot; reverted_at: string | null };
type AdminRow = { id: number; at: string; actor: string | null; actor_name: string; action: string; entity: string; entity_id: string | null; sport_id: number | null; summary: string; before: Record<string, unknown> | null; after: Record<string, unknown> | null };
type Entry = { key: string; at: string; who: string; what: string; where: { label: string; href?: string } | null; changes: string[]; note?: string | null; reverted?: boolean };

const KIND: Record<string, string> = { start: "Started match", score: "Score", status: "Status", undo: "Undo", final: "Final result", reopen: "Reopened result", reschedule: "Schedule change" };
const PAGE = 100;

type Search = Promise<{ sport?: string; match?: string; who?: string; limit?: string }>;

export default async function AuditPage({ searchParams }: { searchParams: Search }) {
  const q = await searchParams;
  const [staff, dir, matches] = await Promise.all([getStaff(), getDirectory(), getAllMatches()]);
  if (staff?.role !== "organiser") redirect("/portal/admin");
  const look = lookup(dir);
  const db = await createClient();
  const limit = Math.min(Number(q.limit) || PAGE, 2000);
  const sport = dir.sports.find((s) => s.slug === q.sport) ?? null;
  const match = matches.find((m) => m.id === q.match) ?? null;
  const who = q.who ?? null; // a staff user id, or "system" for seed data and automatic changes

  /* The demo's seeded history is dated during the event (January 2027), which can be later than today.
     Changes up to now are read first, newest first, then anything dated in the future, so a change made
     a minute ago is never buried under seed data. */
  const now = new Date().toISOString();
  const matchRows = (when: "past" | "future", n: number) => {
    let q = db.from("match_audit").select("id, at, match_id, sport_id, kind, note, actor, actor_name, before, after, reverted_at").order("at", { ascending: false }).order("id", { ascending: false }).limit(n);
    q = when === "past" ? q.lte("at", now) : q.gt("at", now);
    if (sport) q = q.eq("sport_id", sport.id);
    if (match) q = q.eq("match_id", match.id);
    if (who) q = who === "system" ? q.is("actor", null) : q.eq("actor", who);
    return q;
  };
  let aq = db.from("admin_log").select("id, at, actor, actor_name, action, entity, entity_id, sport_id, summary, before, after").order("at", { ascending: false }).limit(limit);
  if (sport) aq = aq.eq("sport_id", sport.id);
  if (who) aq = who === "system" ? aq.is("actor", null) : aq.eq("actor", who);

  const [past, future, a, people] = await Promise.all([
    matchRows("past", limit),
    matchRows("future", limit),
    match ? Promise.resolve({ data: [], error: null }) : aq,
    db.from("staff").select("user_id, display_name, role").order("display_name"),
  ]);
  if (past.error || future.error || a.error) throw new Error(`Audit log: ${(past.error ?? future.error ?? a.error)?.message}`);

  const byId = new Map(matches.map((x) => [x.id, x]));
  const recent: Entry[] = [
    ...((past.data ?? []) as MatchRow[]).map((r) => matchEntry(r, byId.get(r.match_id), look)),
    ...((a.data ?? []) as AdminRow[]).map((r) => adminEntry(r, look)),
  ].sort((x, y) => y.at.localeCompare(x.at));
  const seeded = ((future.data ?? []) as MatchRow[]).map((r) => matchEntry(r, byId.get(r.match_id), look));
  const all = [...recent, ...seeded];
  const entries = all.slice(0, limit);
  const more = all.length > limit || (past.data?.length ?? 0) >= limit || (future.data?.length ?? 0) >= limit || (a.data?.length ?? 0) >= limit;

  const href = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams();
    const next = { sport: sport?.slug ?? null, match: match?.id ?? null, who, ...patch };
    Object.entries(next).forEach(([k, v]) => v && p.set(k, v));
    return `/portal/admin/audit${p.size ? `?${p}` : ""}`;
  };
  const matchOptions = matches.filter((x) => !sport || look.sportOf(x.category_id).id === sport.id);
  const select = "min-h-11 w-full rounded-[3px] border-2 border-ebony/30 bg-paint px-2 font-semibold";

  return (
    <section>
      <SectionHead title="audit log" label="Every change, newest first" />
      <form className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_2fr_1fr_auto]" action="/portal/admin/audit">
        <label className="ssl-label text-[0.68rem]">
          Sport
          <select name="sport" defaultValue={sport?.slug ?? ""} className={select}>
            <option value="">all sports</option>
            {dir.sports.map((s) => (
              <option key={s.id} value={s.slug}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="ssl-label text-[0.68rem]">
          Match
          <select name="match" defaultValue={match?.id ?? ""} className={select}>
            <option value="">all matches</option>
            {matchOptions.map((x) => (
              <option key={x.id} value={x.id}>
                {matchTitle(x, look)} · Day {eventDay(x.scheduled_at)} {clock(x.scheduled_at)}
              </option>
            ))}
          </select>
        </label>
        <label className="ssl-label text-[0.68rem]">
          Person
          <select name="who" defaultValue={who ?? ""} className={select}>
            <option value="">everyone</option>
            {((people.data ?? []) as { user_id: string; display_name: string; role: string }[]).map((p) => (
              <option key={p.user_id} value={p.user_id}>
                {p.display_name} ({p.role})
              </option>
            ))}
            <option value="system">seed data and system</option>
          </select>
        </label>
        <div className="flex items-end gap-2">
          <button className="min-h-11 rounded-[3px] bg-ebony px-4 font-bold lowercase text-paint hover:bg-clay">filter</button>
          {sport || match || who ? (
            <Link href="/portal/admin/audit" className="min-h-11 content-center px-2 text-sm font-bold underline">
              clear
            </Link>
          ) : null}
        </div>
      </form>

      {entries.length ? (
        <ol className="grid grid-cols-1 gap-2">
          {entries.map((e) => (
            <li key={e.key} className={`grid grid-cols-1 gap-x-4 gap-y-1 rounded-md bg-paint px-4 py-3 ring-1 ring-ebony/10 md:grid-cols-[9rem_10rem_minmax(0,1fr)] ${e.reverted ? "opacity-55" : ""}`}>
              <time dateTime={e.at} className="text-sm font-semibold text-ebony/70" title={new Date(e.at).toISOString()}>
                {ago(e.at)}
              </time>
              <span className="text-sm font-bold">{e.who}</span>
              <div className="min-w-0">
                <p className="text-sm">
                  <b>{e.reverted ? <s>{e.what}</s> : e.what}</b>
                  {e.where ? (
                    <>
                      {" · "}
                      {e.where.href ? (
                        <Link href={e.where.href} className="underline hover:text-clay">
                          {e.where.label}
                        </Link>
                      ) : (
                        e.where.label
                      )}
                    </>
                  ) : null}
                </p>
                {e.changes.map((c, i) => (
                  <p key={i} className="text-sm text-ebony/75">
                    {c}
                  </p>
                ))}
                {e.note ? <p className="text-sm text-ebony/60">“{e.note}”</p> : null}
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <Empty>No changes match these filters.</Empty>
      )}
      {more ? (
        <p className="mt-6">
          <Link href={href({ limit: String(limit + PAGE) })} className="font-bold underline">
            show older changes
          </Link>
        </p>
      ) : null}
    </section>
  );
}

function matchTitle(m: Pick<Match, "category_id" | "label">, look: Lookup) {
  return `${look.category(m.category_id).name} · ${m.label}`;
}

/* A match change: what it was before and after, in words. */
function matchEntry(r: MatchRow, m: Match | undefined, look: Lookup): Entry {
  const changes: string[] = [];
  /* the first entry of a match has nothing earlier to compare with: it starts from a scheduled, unscored match */
  const before: Snapshot = r.before ?? { status: "scheduled", sides: [] };
  const after = r.after;
  if (m) {
    const fmt = look.category(m.category_id).format;
    const name = (slot: number) => {
      const s = m.sides.find((x) => x.slot === slot);
      return s ? (look.sideName(s).school?.short_name ?? `#${slot}`) : `#${slot}`;
    };
    const line = (snap: Snapshot) => {
      const sides = snap.sides ?? [];
      if (!sides.length || sides.every((s) => !Object.keys(s.score ?? {}).length)) return "–";
      if (isMultiSide(fmt)) return `${sides.filter((s) => Object.keys(s.score ?? {}).length).length} of ${sides.length} marks`;
      return sides.map((s, i) => `${name(s.slot)} ${headline(fmt, s.score ?? {}, sides[1 - i]?.score, snap.status ?? "live")}`).join(" – ");
    };
    const b = line(before), a = line(after);
    if (b !== a && a !== "–") changes.push(`Score: ${b} → ${a}`);
    if (isMultiSide(fmt) && r.kind === "score") changes.push("Times or marks entered");
    if (before.status !== after.status && after.status) changes.push(`Status: ${before.status ? STATUS_LABEL[before.status] : "–"} → ${STATUS_LABEL[after.status]}`);
    if ((before.period ?? null) !== (after.period ?? null) && r.kind !== "final") changes.push(`Period: ${before.period ?? "–"} → ${after.period ?? "–"}`);
    if (before.scheduled_at && after.scheduled_at && before.scheduled_at !== after.scheduled_at)
      changes.push(`Start: Day ${eventDay(before.scheduled_at)} ${clock(before.scheduled_at)} → Day ${eventDay(after.scheduled_at)} ${clock(after.scheduled_at)}`);
    if (before.court_id !== undefined && after.court_id !== undefined && before.court_id !== after.court_id)
      changes.push(`Court: ${look.courts.get(before.court_id ?? -1)?.name ?? "–"} → ${look.courts.get(after.court_id ?? -1)?.name ?? "–"}`);
    if (r.kind === "final") {
      const placed = (after.sides ?? []).filter((s) => s.place).sort((x, y) => (x.place ?? 0) - (y.place ?? 0));
      if (placed.length) changes.push(`Places: ${placed.slice(0, 3).map((s) => `${s.place}. ${name(s.slot)}`).join(", ")}${placed.length > 3 ? " …" : ""}`);
    }
  }
  return {
    key: `m${r.id}`,
    at: r.at,
    who: r.actor_name ?? (r.actor ? "Former staff member" : "Seed data"),
    what: KIND[r.kind] ?? r.kind,
    where: m ? { label: matchTitle(m, look), href: `/portal/matches/${m.id}` } : null,
    changes,
    note: r.kind === "undo" ? null : r.note,
    reverted: !!r.reverted_at,
  };
}

const ADMIN_HREF: Record<string, (r: AdminRow) => string> = {
  announcement: () => "/portal/announcements",
  player_of_day: () => "/portal/performers",
  setting: () => "/portal/admin/settings",
  points_rule: () => "/portal/admin/settings",
  recap: () => "/portal/admin/recaps",
  photo: () => "/portal/admin/gallery",
  edition: () => "/portal/archive",
};

/* An announcement, setting, points-table, recap, photo or archive change. */
function adminEntry(r: AdminRow, look: Lookup): Entry {
  const changes: string[] = [];
  const show = (v: unknown) => (v === null || v === undefined ? "–" : typeof v === "boolean" ? (v ? "on" : "off") : String(v));
  if (r.entity === "announcement" && r.after && !r.before) {
    changes.push(String(r.after.body ?? ""));
  } else if (r.before || r.after) {
    const keys = new Set([...Object.keys(r.before ?? {}), ...Object.keys(r.after ?? {})]);
    for (const k of keys) {
      const b = r.before?.[k], a = r.after?.[k];
      const label = { value: "Value", points: "Points", pinned: "Pinned", reason: "Reason", title: "Title", status: "Status", source: "Written by", words: "Words", day: "Day", url: "Image", unfinished_matches: "Unfinished matches" }[k];
      /* image addresses are long: the file name is enough to tell them apart */
      const fmt = (v: unknown) => (k === "url" && typeof v === "string" ? (v.split("/").pop() ?? v) : show(v));
      if (label && JSON.stringify(b) !== JSON.stringify(a)) changes.push(`${label}: ${fmt(b)} → ${fmt(a)}`);
    }
    if (r.action === "announcement deleted" && r.before) changes.push(`Was: ${String(r.before.body ?? "")}`);
  }
  const sport = r.sport_id ? look.sports.get(r.sport_id)?.name : null;
  return {
    key: `a${r.id}`,
    at: r.at,
    who: r.actor_name,
    what: r.action.charAt(0).toUpperCase() + r.action.slice(1),
    where: { label: `${r.summary}${sport ? ` (${sport})` : ""}`, href: ADMIN_HREF[r.entity]?.(r) },
    changes,
  };
}
