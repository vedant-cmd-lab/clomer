"use client";

import { useKeptSubmit } from "./useKeptSubmit";
import { useActionState, useState } from "react";
import { changeAnnouncement, postAnnouncement, type ActionResult } from "@/app/portal/admin/actions";
import type { Announcement } from "@/lib/portal/types";
import { AnnouncementList } from "./AnnouncementList";
import { SectionHead } from "./ui";

const field = "mt-1 block w-full rounded-[3px] border-2 border-ebony/30 bg-paint px-3 py-2.5 font-semibold focus:border-ebony";

export function AnnouncementDesk({ items, sports, anySport, editable }: { items: Announcement[]; sports: { id: number; name: string }[]; anySport: boolean; editable: string[] }) {
  /* Controlled fields: React clears a form after its action runs, which would throw away a draft
     the server refused. They are emptied only once the announcement is posted. */
  const blank = { title: "", body: "", priority: "info", sport: anySport ? "" : String(sports[0]?.id ?? ""), pinned: false };
  const [draft, setDraft] = useState(blank);
  const set = (patch: Partial<typeof blank>) => setDraft((d) => ({ ...d, ...patch }));
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(async (prev, form) => {
    const result = await postAnnouncement(prev, form);
    if (result.ok) setDraft(blank);
    return result;
  }, null);
  const submit = useKeptSubmit(action);
  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <section>
        <SectionHead title="post an announcement" />
        <form onSubmit={submit} className="grid grid-cols-1 gap-4">
          <label className="ssl-label text-[0.7rem]">
            Title
            <input name="title" required maxLength={120} value={draft.title} onChange={(e) => set({ title: e.target.value })} className={field} />
          </label>
          <label className="ssl-label text-[0.7rem]">
            Message
            <textarea name="body" required rows={4} maxLength={600} value={draft.body} onChange={(e) => set({ body: e.target.value })} className={`${field} font-medium normal-case tracking-normal`} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="ssl-label text-[0.7rem]">
              Priority
              <select name="priority" className={field} value={draft.priority} onChange={(e) => set({ priority: e.target.value })}>
                <option value="info">info</option>
                <option value="important">important</option>
                <option value="urgent">urgent</option>
              </select>
            </label>
            <label className="ssl-label text-[0.7rem]">
              Sport
              <select name="sport" className={field} value={draft.sport} onChange={(e) => set({ sport: e.target.value })}>
                {anySport ? <option value="">whole event</option> : null}
                {sports.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="flex items-center gap-2 font-semibold">
            <input type="checkbox" name="pinned" checked={draft.pinned} onChange={(e) => set({ pinned: e.target.checked })} className="size-5 accent-clay" /> Pin to the top
          </label>
          {state?.error ? <p className="text-sm font-semibold text-pen">{state.error}</p> : null}
          {state?.ok ? <p className="text-sm font-semibold text-turf">Posted. It is on every open portal page now.</p> : null}
          <div>
            <button className="min-h-12 rounded-[3px] bg-clay px-5 text-lg font-bold lowercase text-paint hover:bg-ebony disabled:opacity-50" disabled={pending}>
              {pending ? "posting…" : "post"}
            </button>
          </div>
        </form>
      </section>
      <section>
        <SectionHead title="posted" />
        <AnnouncementList
          items={items}
          actions={(a) =>
            editable.includes(a.id) ? (
              <>
                <form action={changeAnnouncement}>
                  <input type="hidden" name="id" value={a.id} />
                  <input type="hidden" name="pinned" value={String(!a.pinned)} />
                  <button className="text-sm font-bold lowercase underline">{a.pinned ? "unpin" : "pin"}</button>
                </form>
                <form action={changeAnnouncement}>
                  <input type="hidden" name="id" value={a.id} />
                  <input type="hidden" name="delete" value="true" />
                  <button className="text-sm font-bold lowercase text-pen underline">delete</button>
                </form>
              </>
            ) : null
          }
        />
      </section>
    </div>
  );
}
