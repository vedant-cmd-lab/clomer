"use client";

import { useKeptSubmit } from "./useKeptSubmit";
import { useActionState, useState } from "react";
import { setPlayerOfDay, type ActionResult } from "@/app/portal/admin/actions";

export type Candidate = { id: string; schoolId: string; name: string; school: string; reason: string };

const field = "mt-1 block w-full rounded-[3px] border-2 border-ebony/30 bg-paint px-3 py-2.5 font-semibold focus:border-ebony";

export function PlayerOfDayForm({ day, dayName, current, suggestions }: { day: number; dayName: string; current: Candidate | null; suggestions: Candidate[] }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(setPlayerOfDay, null);
  const submit = useKeptSubmit(action);
  const [athlete, setAthlete] = useState(current?.id ?? "");
  const [reason, setReason] = useState(current?.reason ?? "");
  const choose = (c: Candidate) => {
    setAthlete(c.id);
    setReason(c.reason);
  };
  const options = current && !suggestions.some((s) => s.id === current.id) ? [current, ...suggestions] : suggestions;

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-3 rounded-md bg-paint p-4 ring-1 ring-ebony/10">
      <input type="hidden" name="day" value={day} />
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="ssl-display text-2xl">
          day {day} · {dayName.toLowerCase()}
        </h3>
        {current ? <span className="rounded-[3px] bg-lime px-2 py-0.5 text-xs font-bold">picked: {current.name}</span> : <span className="text-sm text-ebony/55">not picked</span>}
      </div>
      {suggestions.length ? (
        <div>
          <p className="ssl-label mb-1.5 text-[0.66rem] text-ebony/55">Standouts that day</p>
          <ul className="grid grid-cols-1 gap-1.5">
            {suggestions.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => choose(c)}
                  aria-pressed={athlete === c.id}
                  className="w-full rounded-[3px] px-3 py-2 text-left ring-1 ring-ebony/15 hover:ring-ebony/50 aria-pressed:bg-ebony aria-pressed:text-paint"
                >
                  <span className="block font-semibold">
                    {c.name} <span className="font-normal opacity-70">· {c.school}</span>
                  </span>
                  <span className="block text-sm opacity-75">{c.reason}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-sm text-ebony/55">No results for this day yet.</p>
      )}
      <label className="ssl-label text-[0.68rem]">
        Athlete
        <select name="athlete" value={athlete} onChange={(e) => setAthlete(e.target.value)} className={field}>
          <option value="">Choose…</option>
          {options.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}, {c.school}
            </option>
          ))}
        </select>
      </label>
      <label className="ssl-label text-[0.68rem]">
        Why
        <textarea name="reason" rows={2} maxLength={240} value={reason} onChange={(e) => setReason(e.target.value)} className={`${field} font-medium normal-case tracking-normal`} />
      </label>
      {state?.error ? <p className="text-sm font-semibold text-pen">{state.error}</p> : null}
      {state?.ok ? <p className="text-sm font-semibold text-turf">Saved. It is on the performers page now.</p> : null}
      <div className="flex flex-wrap gap-2">
        <button className="min-h-11 rounded-[3px] bg-clay px-4 font-bold lowercase text-paint hover:bg-ebony disabled:opacity-50" disabled={pending || !athlete}>
          {pending ? "saving…" : current ? "change pick" : "pick"}
        </button>
        {current ? (
          <button name="clear" value="true" className="min-h-11 px-2 text-sm font-bold lowercase text-pen underline" disabled={pending}>
            clear
          </button>
        ) : null}
      </div>
    </form>
  );
}
