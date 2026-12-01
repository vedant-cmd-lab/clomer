"use client";

import Link from "next/link";
import { useActionState } from "react";
import { rescheduleMatch, type ActionResult } from "@/app/portal/admin/actions";
import { EVENT_DAYS, TZ } from "@/lib/portal/format";
import type { Match } from "@/lib/portal/types";
import { StatusPill } from "./ui";

const input = "min-h-11 rounded-[3px] border-2 border-ebony/30 bg-paint px-2 font-semibold focus:border-ebony";

export function RescheduleRow({ match, title, courts }: { match: Match; title: string; courts: { id: number; name: string }[] }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(rescheduleMatch, null);
  const d = new Date(match.scheduled_at);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
  return (
    <li className="rounded-md bg-paint p-3 ring-1 ring-ebony/10">
      <form action={action} className="grid grid-cols-1 items-center gap-2 lg:grid-cols-[minmax(0,1fr)_auto_auto_auto_auto_auto]">
        <input type="hidden" name="match" value={match.id} />
        <input type="hidden" name="version" value={match.version} />
        <span className="flex min-w-0 items-center gap-2">
          <StatusPill status={match.status} />
          <Link href={`/portal/matches/${match.id}`} className="truncate font-semibold hover:text-clay">
            {title}
          </Link>
        </span>
        <select name="day" defaultValue={day} className={input} aria-label="Day">
          {EVENT_DAYS.map((d, i) => (
            <option key={d} value={d}>
              Day {i + 1}
            </option>
          ))}
        </select>
        <input name="time" type="time" defaultValue={time} className={input} aria-label="Start time" />
        <select name="court" defaultValue={match.court_id ?? undefined} className={input} aria-label="Court">
          {courts.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select name="status" defaultValue={match.status} className={input} aria-label="Status">
          <option value="scheduled">scheduled</option>
          <option value="postponed">postponed</option>
          <option value="cancelled">cancelled</option>
        </select>
        <button className="min-h-11 rounded-[3px] bg-ebony px-4 font-bold lowercase text-paint hover:bg-clay disabled:opacity-50" disabled={pending}>
          {pending ? "saving…" : "save"}
        </button>
      </form>
      {state?.error ? <p className="mt-2 text-sm font-semibold text-pen">{state.error}</p> : null}
      {state?.ok ? <p className="mt-2 text-sm font-semibold text-turf">Saved. Everyone watching sees the change now.</p> : null}
    </li>
  );
}
