"use client";

import { useKeptSubmit } from "./useKeptSubmit";
import Link from "next/link";
import { useActionState, useState } from "react";
import { saveRecap, type ActionResult } from "@/app/portal/admin/actions";
import type { Recap } from "@/lib/portal/types";

const field = "mt-1 block w-full rounded-[3px] border-2 border-ebony/30 bg-paint px-3 py-2.5 focus:border-ebony";
const SOURCE = { template: "template", ai: "AI model", edited: "edited by hand" } as const;

type Draft = { title: string; body: string; source: "template" | "ai" | "edited"; model: string | null; fresh: boolean };

/* One day's recap: generate (AI if configured, template otherwise), edit, save as draft, publish or
   unpublish. Generating calls the server route; the API key never comes near the browser. */
export function RecapEditor({ day, dayName, hasResults, recap, aiReady }: { day: number; dayName: string; hasResults: boolean; recap: Recap | null; aiReady: boolean }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(saveRecap, null);
  const submit = useKeptSubmit(action);
  const [draft, setDraft] = useState<Draft>(() => ({ title: recap?.title ?? "", body: recap?.body ?? "", source: recap?.source ?? "template", model: recap?.model ?? null, fresh: false }));
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const generate = async (useAi: boolean) => {
    if (draft.body && !window.confirm("Replace the current text with a newly written recap?")) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/portal/admin/recaps/generate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ day, useAi }) });
      const data = (await res.json()) as { title?: string; body?: string; source?: "ai" | "template"; model?: string | null; note?: string; error?: string };
      if (!res.ok || !data.title || !data.body) throw new Error(data.error ?? "Could not write the recap.");
      setDraft({ title: data.title, body: data.body, source: data.source ?? "template", model: data.model ?? null, fresh: true });
      setNote(data.note ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not write the recap.");
    } finally {
      setBusy(false);
    }
  };
  const edit = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch, source: "edited" }));
  const words = draft.body.trim() ? draft.body.trim().split(/\s+/).length : 0;
  const published = recap?.status === "published";

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-3 rounded-md bg-paint p-4 ring-1 ring-ebony/10 sm:p-5">
      <input type="hidden" name="day" value={day} />
      <input type="hidden" name="source" value={draft.source} />
      <input type="hidden" name="model" value={draft.model ?? ""} />
      <input type="hidden" name="fresh" value={draft.fresh ? "1" : "0"} />
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="ssl-display text-2xl">
          day {day} · {dayName.toLowerCase()}
        </h3>
        <span className={`ssl-label rounded-[3px] px-2 py-1 text-[0.62rem] ${published ? "bg-turf text-white" : recap ? "bg-court text-ebony" : "bg-ebony/10"}`}>
          {published ? "published" : recap ? "draft" : "not written"}
        </span>
      </div>
      {!hasResults ? (
        <p className="text-sm text-ebony/60">No finished matches on this day yet, so there is nothing to recap.</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => generate(true)} className="min-h-11 rounded-[3px] bg-ebony px-4 font-bold lowercase text-paint hover:bg-clay disabled:opacity-50">
              {busy ? "writing…" : recap || draft.body ? "regenerate" : "generate"}
              {aiReady ? " with ai" : ""}
            </button>
            {aiReady ? (
              <button type="button" disabled={busy} onClick={() => generate(false)} className="min-h-11 rounded-[3px] px-4 font-bold lowercase ring-2 ring-ebony/25 hover:ring-ebony disabled:opacity-50">
                use template
              </button>
            ) : null}
          </div>
          {note ? <p className="rounded-[3px] bg-court/20 px-3 py-2 text-sm font-semibold">{note}</p> : null}
          {error ? <p className="text-sm font-semibold text-pen">{error}</p> : null}
          <label className="ssl-label text-[0.68rem]">
            Title
            <input name="title" value={draft.title} maxLength={140} onChange={(e) => edit({ title: e.target.value })} className={`${field} font-bold normal-case tracking-normal`} />
          </label>
          <label className="ssl-label text-[0.68rem]">
            Recap <span className="font-normal normal-case tracking-normal text-ebony/55">· blank line between paragraphs · {words} words</span>
            <textarea name="body" rows={12} value={draft.body} onChange={(e) => edit({ body: e.target.value })} className={`${field} font-medium normal-case leading-relaxed tracking-normal`} />
          </label>
          <p className="text-sm text-ebony/60">
            Written by: {SOURCE[draft.source]}
            {draft.model ? ` (${draft.model})` : ""}. Check every result against the scores before publishing.
            {recap?.published_at ? <> Published version: <Link href={`/portal/recaps/${day}`} className="font-semibold underline underline-offset-2">day {day} recap</Link>.</> : null}
          </p>
          {state?.error ? <p className="text-sm font-semibold text-pen">{state.error}</p> : null}
          {state?.ok ? <p className="text-sm font-semibold text-turf">Saved.</p> : null}
          <div className="flex flex-wrap gap-2">
            <button name="intent" value="publish" disabled={pending || busy || !draft.body.trim()} className="min-h-11 rounded-[3px] bg-turf px-4 font-bold lowercase text-white hover:bg-ebony disabled:opacity-50">
              {published ? "save and keep published" : "publish"}
            </button>
            <button name="intent" value="draft" disabled={pending || busy || !draft.body.trim()} className="min-h-11 rounded-[3px] px-4 font-bold lowercase ring-2 ring-ebony/25 hover:ring-ebony disabled:opacity-50">
              {published ? "unpublish (back to draft)" : "save draft"}
            </button>
          </div>
        </>
      )}
    </form>
  );
}
