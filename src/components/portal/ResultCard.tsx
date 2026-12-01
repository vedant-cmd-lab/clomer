"use client";

/* The share card for a finished match: a preview, a download, and the phone's share sheet where it exists. */
import { useState } from "react";

export function ResultCard({ matchId, fileName, title }: { matchId: string; fileName: string; title: string }) {
  const src = `/portal/matches/${matchId}/card`;
  const [state, setState] = useState<"idle" | "busy" | "copied" | "error">("idle");

  /* The phone's share sheet with the image where it can take files, else with the link;
     where there is no share sheet, or it refuses, the link is copied instead. */
  const share = async () => {
    setState("busy");
    const page = `${location.origin}/portal/matches/${matchId}`;
    try {
      const blob = await (await fetch(src)).blob();
      const file = new File([blob], fileName, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title, text: `${title} · ${page}` });
      else if (navigator.share) await navigator.share({ title, url: page });
      else throw new Error("no share sheet");
      setState("idle");
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return setState("idle"); /* closed the sheet */
      try {
        await navigator.clipboard.writeText(page);
        setState("copied");
      } catch {
        setState("error");
      }
    }
  };

  const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-[3px] px-4 font-bold lowercase";
  return (
    <div className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] items-center gap-4 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]">
      <a href={src} target="_blank" rel="noopener" className="block overflow-hidden rounded-md ring-1 ring-ebony/15">
        {/* eslint-disable-next-line @next/next/no-img-element -- generated on request, not a static asset */}
        <img src={src} alt={`Result card: ${title}`} width={1080} height={1350} loading="lazy" className="block h-auto w-full bg-clay" />
      </a>
      <div className="grid gap-2">
        <p className="text-sm text-ebony/70">A 1080 × 1350 image of this result, sized for social posts and stories.</p>
        <div className="flex flex-wrap gap-2">
          <a href={src} download={fileName} className={`${button} bg-ebony text-paint hover:bg-clay`}>
            download
          </a>
          <button onClick={share} disabled={state === "busy"} className={`${button} bg-clay text-paint hover:bg-ebony disabled:opacity-60`}>
            {state === "busy" ? "preparing…" : "share"}
          </button>
        </div>
        {state === "copied" ? <p className="text-sm font-semibold text-turf">Sharing isn’t available here, so the link is copied.</p> : null}
        {state === "error" ? <p className="text-sm font-semibold text-pen">Couldn’t share. Use download instead.</p> : null}
      </div>
    </div>
  );
}
