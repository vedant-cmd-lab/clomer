"use client";

import type { ReactNode } from "react";
import { ago } from "@/lib/portal/format";
import type { Announcement } from "@/lib/portal/types";
import { useLive } from "./live";
import { Empty } from "./ui";

const TONE = { info: "border-ebony/15", important: "border-c1", urgent: "border-pen" } as const;

export function AnnouncementList({ items, actions }: { items: Announcement[]; actions?: (a: Announcement) => ReactNode }) {
  const { look } = useLive();
  if (!items.length) return <Empty>No announcements yet.</Empty>;
  return (
    <ul className="grid grid-cols-1 gap-3">
      {items.map((a) => {
        const sport = a.sport_id ? look.sports.get(a.sport_id) : null;
        return (
          <li key={a.id} className={`rounded-md border-l-[5px] bg-paint px-4 py-3 ring-1 ring-ebony/10 ${TONE[a.priority]}`}>
            <p className="ssl-label flex flex-wrap items-center gap-x-2 text-[0.66rem] text-ebony/60">
              {a.pinned ? <span className="text-clay">Pinned</span> : null}
              {a.priority !== "info" ? <span className={a.priority === "urgent" ? "text-pen" : "text-c1"}>{a.priority}</span> : null}
              {sport ? <span>{sport.name}</span> : null}
              <time dateTime={a.published_at} suppressHydrationWarning>
                {ago(a.published_at)}
              </time>
            </p>
            <h3 className="mt-1 font-bold tracking-[-0.02em]">{a.title}</h3>
            <p className="mt-1 text-[0.95rem] text-ebony/80">{a.body}</p>
            {actions ? <div className="mt-3 flex gap-3">{actions(a)}</div> : null}
          </li>
        );
      })}
    </ul>
  );
}
