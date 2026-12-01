"use client";

import { useKeptSubmit } from "./useKeptSubmit";
import { useActionState, useState } from "react";
import { archiveEdition, type ActionResult } from "@/app/portal/admin/actions";

const field = "mt-1 block w-full rounded-[3px] border-2 border-ebony/30 bg-paint px-3 py-2.5 font-semibold normal-case tracking-normal focus:border-ebony";

/* Freezing the edition copies the final standings and records into the archive and stops all
   scoring. It cannot be undone from the portal, so the organiser types the edition's slug. */
export function ArchiveForm({ slug, name, unfinished }: { slug: string; name: string; unfinished: number }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(archiveEdition, null);
  const submit = useKeptSubmit(action);
  /* controlled, so a refused attempt doesn't clear what the organiser typed */
  const [confirm, setConfirm] = useState("");
  const [anyway, setAnyway] = useState(false);
  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-3 rounded-md border-2 border-pen/40 bg-paint p-4">
      <p className="text-ebony/80">
        When {name} is over, freeze it: its final standings, medal table and records go into the season archive, and no match can be scored, moved or corrected after that.
        {unfinished ? <b> {unfinished} {unfinished === 1 ? "match is" : "matches are"} not finished yet.</b> : " Every match is finished."}
      </p>
      <label className="ssl-label text-[0.68rem]">
        Type <code className="rounded bg-ebony/10 px-1 normal-case">{slug}</code> to confirm
        <input name="confirm" autoComplete="off" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={field} />
      </label>
      {unfinished ? (
        <label className="flex items-start gap-3 text-sm font-semibold">
          <input name="unfinished" type="checkbox" checked={anyway} onChange={(e) => setAnyway(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-pen" />
          Archive anyway, with {unfinished} unfinished {unfinished === 1 ? "match" : "matches"} left as they are
        </label>
      ) : null}
      {state?.error ? <p className="text-sm font-semibold text-pen">{state.error}</p> : null}
      <div>
        <button disabled={pending} className="min-h-11 rounded-[3px] bg-pen px-4 font-bold lowercase text-white hover:bg-ebony disabled:opacity-50">
          {pending ? "archiving…" : "freeze and archive this edition"}
        </button>
      </div>
    </form>
  );
}
