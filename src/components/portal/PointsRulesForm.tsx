"use client";

import { useKeptSubmit } from "./useKeptSubmit";
import { useActionState, useState } from "react";
import { savePointsRules, type ActionResult } from "@/app/portal/admin/actions";

export function PointsRulesForm({ rules }: { rules: { place: number; points: number }[] }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(savePointsRules, null);
  const submit = useKeptSubmit(action);
  /* controlled, so a value the server refuses stays on screen to be corrected */
  const [values, setValues] = useState<Record<number, string>>(() => Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((p) => [p, String(rules.find((r) => r.place === p)?.points ?? "")])));
  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-3">
      <div className="grid grid-cols-4 gap-2">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((p) => (
          <label key={p} className="ssl-label text-[0.68rem]">
            Place {p}
            <input name={`place-${p}`} inputMode="numeric" value={values[p]} onChange={(e) => setValues((v) => ({ ...v, [p]: e.target.value }))} className="mt-1 block w-full rounded-[3px] border-2 border-ebony/30 bg-paint px-2 py-2 text-lg font-bold focus:border-ebony" />
          </label>
        ))}
      </div>
      {state?.error ? <p className="text-sm font-semibold text-pen">{state.error}</p> : null}
      {state?.ok ? <p className="text-sm font-semibold text-turf">Saved. Standings are recalculated.</p> : null}
      <div>
        <button className="min-h-11 rounded-[3px] bg-ebony px-4 font-bold lowercase text-paint hover:bg-clay disabled:opacity-50" disabled={pending}>
          {pending ? "saving…" : "save points"}
        </button>
      </div>
    </form>
  );
}
