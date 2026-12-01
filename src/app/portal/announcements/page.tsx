import type { Metadata } from "next";
import { getAnnouncements } from "@/lib/portal/data";
import { getPublicRecaps } from "@/lib/portal/recap-server";
import { RecapTeaser } from "@/components/portal/RecapTeaser";
import { AnnouncementList } from "@/components/portal/AnnouncementList";
import { RefreshOn } from "@/components/portal/live";

export const metadata: Metadata = { title: "News" };

export default async function AnnouncementsPage() {
  const [items, recaps] = await Promise.all([getAnnouncements(), getPublicRecaps()]);
  const published = [...recaps].sort((a, b) => b.day - a.day);
  return (
    <div className="max-w-3xl">
      <RefreshOn topics={["announcements"]} />
      <p className="ssl-label text-clay">Announcements and daily recaps</p>
      <h1 className="ssl-display mt-2 mb-8 text-[clamp(2.4rem,6vw,4.6rem)]">news</h1>
      {published[0] ? (
        <div className="mb-8">
          <RecapTeaser recap={published[0]} others={published.slice(1)} />
        </div>
      ) : null}
      <AnnouncementList items={items} />
    </div>
  );
}
