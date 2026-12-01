"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const LINKS = [
  { href: "/portal", label: "today" },
  { href: "/portal/live", label: "live" },
  { href: "/portal/schedule", label: "schedule" },
  { href: "/portal/standings", label: "standings" },
  { href: "/portal/sports", label: "sports" },
  { href: "/portal/schools", label: "schools" },
  { href: "/portal/performers", label: "performers" },
  { href: "/portal/records", label: "records" },
  { href: "/portal/recaps", label: "recaps" },
  { href: "/portal/gallery", label: "gallery" },
  { href: "/portal/venue", label: "venue" },
  { href: "/portal/announcements", label: "news" },
  { href: "/portal/archive", label: "archive" },
];

export function NavLinks() {
  const path = usePathname();
  const active = (href: string) => (href === "/portal" ? path === href : path.startsWith(href));
  /* On phones the menu scrolls sideways: bring the current page's link into view, and fade the
     right edge so it's clear there is more. */
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const current = list.current?.querySelector<HTMLElement>("[aria-current=page]");
    if (current && list.current && list.current.scrollWidth > list.current.clientWidth) {
      list.current.scrollLeft = current.offsetLeft - list.current.clientWidth / 2 + current.offsetWidth / 2;
    }
  }, [path]);
  return (
    <nav aria-label="Portal" className="relative border-t border-paint/20 bg-ebony">
      <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-ebony to-transparent xl:hidden" />
      <ul ref={list} className="mx-auto flex max-w-[1320px] gap-1 overflow-x-auto px-[clamp(8px,3vw,40px)] pr-10 [scrollbar-width:none] xl:pr-[clamp(8px,3vw,40px)]">
        {LINKS.map((l) => (
          <li key={l.href} className="shrink-0">
            <Link
              href={l.href}
              aria-current={active(l.href) ? "page" : undefined}
              className={`flex min-h-11 items-center px-3 text-[0.95rem] font-bold lowercase tracking-[-0.03em] text-paint/75 hover:text-paint aria-[current=page]:text-lime aria-[current=page]:shadow-[inset_0_-3px_0_var(--color-lime)]`}
            >
              {l.label}
              {l.href === "/portal/live" ? <span className="ml-1.5 size-1.5 rounded-full bg-pen live-dot" aria-hidden /> : null}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
