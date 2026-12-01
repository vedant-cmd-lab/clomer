"use client";

import { useKeptSubmit } from "./useKeptSubmit";
import Link from "next/link";
import { useActionState, useState } from "react";
import { rescheduleMatch, type ActionResult } from "@/app/portal/admin/actions";
import { EVENT_DAYS, TZ } from "@/lib/portal/format";
import { scheduleNotice, type Slot } from "@/lib/portal/notices";
import type { Match, MatchStatus } from "@/lib/portal/types";
import { StatusPill } from "./ui";

const input = "min-h-11 rounded-[3px] border-2 border-ebony/30 bg-paint px-2 font-semibold focus:border-ebony";

export function RescheduleRow({ match, title, subject, courts }: { match: Match; title: string; subject: string; courts: { id: number; name: string }[] }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(rescheduleMatch, null);
  const submit = useKeptSubmit(action);
  const d = new Date(match.scheduled_at);
  const from: Slot = {
    day: new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d),
    time: new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(d),
    court: match.court_id ?? courts[0]?.id ?? 0,
    status: match.status,
  };
  const [to, setTo] = useState<Slot>(from);
  const [announce, setAnnounce] = useState(true);
  const [edited, setEdited] = useState<string | null>(null);
  const courtName = (id: number) => courts.find((c) => c.id === id)?.name ?? "court to be confirmed";
  const suggested = scheduleNotice(subject, from, to, courtName);
  const notice = edited ?? suggested ?? "";
  const changed = to.day !== from.day || to.time !== from.time || to.court !== from.court || to.status !== from.status;
  const set = (patch: Partial<Slot>) => setTo({ ...to, ...patch });

  return (
    <li className="rounded-md bg-paint p-3 ring-1 ring-ebony/10">
      <form onSubmit={submit} className="grid grid-cols-1 gap-3">
        <input type="hidden" name="match" value={match.id} />
        <input type="hidden" name="version" value={match.version} />
        <div className="grid grid-cols-1 items-center gap-2 lg:grid-cols-[minmax(0,1fr)_auto_auto_auto_auto]">
          <span className="flex min-w-0 items-center gap-2">
            <StatusPill status={match.status} />
            <Link href={`/portal/matches/${match.id}`} className="truncate font-semibold hover:text-clay">
              {title}
            </Link>
          </span>
          <select name="day" value={to.day} onChange={(e) => set({ day: e.target.value })} className={input} aria-label="Day">
            {EVENT_DAYS.map((day, i) => (
              <option key={day} value={day}>
                Day {i + 1}
              </option>
            ))}
          </select>
          <input name="time" type="time" value={to.time} onChange={(e) => set({ time: e.target.value })} className={input} aria-label="Start time" />
          <select name="court" value={to.court} onChange={(e) => set({ court: Number(e.target.value) })} className={input} aria-label="Court">
            {courts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select name="status" value={to.status} onChange={(e) => set({ status: e.target.value as MatchStatus })} className={input} aria-label="Status">
            <option value="scheduled">scheduled</option>
            <option value="postponed">postponed</option>
            <option value="cancelled">cancelled</option>
          </select>
        </div>

        {changed ? (
          <div className="grid gap-2 rounded-[3px] bg-chalk p-3">
            <label className="flex items-center gap-2 text-sm font-bold">
              <input type="checkbox" checked={announce} onChange={(e) => setAnnounce(e.target.checked)} className="size-5 accent-clay" />
              Post an announcement about this change
            </label>
            {announce ? (
              <>
                <textarea
                  name="notice"
                  rows={2}
                  maxLength={400}
                  value={notice}
                  onChange={(e) => setEdited(e.target.value)}
                  className="w-full rounded-[3px] border-2 border-ebony/30 bg-paint px-3 py-2 font-medium focus:border-ebony"
                  aria-label="Announcement text"
                />
                <input type="hidden" name="noticeTitle" value={`Schedule change: ${subject}`} />
                <p className="text-xs text-ebony/60">
                  Goes out as an important announcement for this sport the moment you save.
                  {edited !== null ? (
                    <button type="button" className="ml-2 font-bold underline" onClick={() => setEdited(null)}>
                      use the suggested text
                    </button>
                  ) : null}
                </p>
              </>
            ) : null}
            <div>
              <button className="min-h-11 rounded-[3px] bg-ebony px-4 font-bold lowercase text-paint hover:bg-clay disabled:opacity-50" disabled={pending || (announce && !notice.trim())}>
                {pending ? "saving…" : announce ? "save and announce" : "save"}
              </button>
            </div>
          </div>
        ) : null}
      </form>
      {state?.error ? <p className="mt-2 text-sm font-semibold text-pen">{state.error}</p> : null}
      {state?.ok ? <p className="mt-2 text-sm font-semibold text-turf">Saved. Everyone watching sees the change now{announce ? ", and the announcement is out" : ""}.</p> : null}
    </li>
  );
}
