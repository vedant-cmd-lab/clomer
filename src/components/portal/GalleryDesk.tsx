"use client";

import { useKeptSubmit } from "./useKeptSubmit";
import { startTransition, useActionState, useRef, useState } from "react";
import { addPhoto, removePhoto, type ActionResult } from "@/app/portal/admin/actions";
import { getBrowserClient } from "@/lib/supabase/browser";
import type { Photo, Sport } from "@/lib/portal/types";

const field = "mt-1 block w-full rounded-[3px] border-2 border-ebony/30 bg-paint px-3 py-2.5 font-semibold normal-case tracking-normal focus:border-ebony";
const TYPES = ["image/jpeg", "image/png", "image/webp"];

/* Upload: the file goes straight from the browser to the 'gallery' storage bucket (organisers
   only, enforced by storage policies), then add_photo records it. */
export function PhotoUpload({ sports }: { sports: Pick<Sport, "id" | "name">[] }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(addPhoto, null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  /* onSubmit rather than a form action: React clears a form after its action runs, which would
     throw away the chosen file and the caption whenever a check fails */
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError(null);
    const file = form.get("file");
    if (!(file instanceof File) || !file.size) return setError("Choose a photo.");
    if (!TYPES.includes(file.type)) return setError("Use a JPEG, PNG or WebP image.");
    if (file.size > 8 * 1024 * 1024) return setError("Photos can be up to 8 MB.");
    if (form.get("consent") !== "on") return setError("Confirm that no student can be identified, or that consent is on file.");
    setUploading(true);
    const db = getBrowserClient();
    const path = `uploads/${crypto.randomUUID()}.${file.type.split("/")[1].replace("jpeg", "jpg")}`;
    const { error: upErr } = await db.storage.from("gallery").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
    setUploading(false);
    if (upErr) return setError(upErr.message);
    form.delete("file");
    form.set("path", path);
    form.set("url", db.storage.from("gallery").getPublicUrl(path).data.publicUrl);
    startTransition(() => action(form));
    formRef.current?.reset();
  };

  return (
    <form ref={formRef} onSubmit={submit} className="grid grid-cols-1 gap-3 rounded-md bg-paint p-4 ring-1 ring-ebony/10 sm:grid-cols-2 sm:p-5">
      <label className="ssl-label text-[0.68rem] sm:col-span-2">
        Photo (JPEG, PNG or WebP, up to 8 MB)
        <input name="file" type="file" accept={TYPES.join(",")} required className={`${field} font-medium`} />
      </label>
      <label className="ssl-label text-[0.68rem]">
        Day
        <select name="day" className={field} defaultValue="">
          <option value="">Not a match day (venue, ceremony)</option>
          {[1, 2, 3, 4].map((d) => (
            <option key={d} value={d}>
              Day {d}
            </option>
          ))}
        </select>
      </label>
      <label className="ssl-label text-[0.68rem]">
        Sport
        <select name="sport" className={field} defaultValue="">
          <option value="">No sport (general)</option>
          {sports.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <label className="ssl-label text-[0.68rem] sm:col-span-2">
        Caption
        <input name="caption" required maxLength={160} placeholder="Basketball court 1 before the girls’ semi-final" className={field} />
      </label>
      <label className="ssl-label text-[0.68rem] sm:col-span-2">
        Description for screen readers
        <input name="alt" required maxLength={300} placeholder="What the photo shows" className={field} />
      </label>
      <label className="ssl-label text-[0.68rem]">
        Credit (optional)
        <input name="credit" maxLength={80} placeholder="Photographer" className={field} />
      </label>
      <label className="flex items-start gap-3 rounded-[3px] bg-court/20 p-3 text-sm font-semibold sm:col-span-2">
        <input name="consent" type="checkbox" className="mt-0.5 size-5 shrink-0 accent-ebony" />
        <span>No student can be identified in this photo, or their school has confirmed consent for it to be published.</span>
      </label>
      {error || state?.error ? <p className="text-sm font-semibold text-pen sm:col-span-2">{error ?? state?.error}</p> : null}
      {state?.ok && !error ? <p className="text-sm font-semibold text-turf sm:col-span-2">Added. It is in the gallery now.</p> : null}
      <div className="sm:col-span-2">
        <button disabled={uploading || pending} className="min-h-11 rounded-[3px] bg-ebony px-4 font-bold lowercase text-paint hover:bg-clay disabled:opacity-50">
          {uploading ? "uploading…" : pending ? "saving…" : "add photo"}
        </button>
      </div>
    </form>
  );
}

export function RemovePhoto({ photo }: { photo: Pick<Photo, "id" | "caption"> }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(removePhoto, null);
  const submit = useKeptSubmit(action);
  return (
    <form
      onSubmit={(e) => {
        if (window.confirm(`Remove “${photo.caption}” from the gallery?`)) submit(e);
        else e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={photo.id} />
      <button disabled={pending} className="min-h-10 rounded-[3px] px-3 text-sm font-bold lowercase ring-1 ring-pen/40 text-pen hover:bg-pen hover:text-white disabled:opacity-50">
        {pending ? "removing…" : "remove"}
      </button>
      {state?.error ? <p className="mt-1 text-xs font-semibold text-pen">{state.error}</p> : null}
    </form>
  );
}
