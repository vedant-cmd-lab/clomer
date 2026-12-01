import type { Metadata } from "next";
import { getAnnouncements } from "@/lib/portal/data";
import { AnnouncementList } from "@/components/portal/AnnouncementList";
import { RefreshOn } from "@/components/portal/live";

export const metadata: Metadata = { title: "Announcements" };

export default async function AnnouncementsPage() {
  const items = await getAnnouncements();
  return (
    <div className="max-w-3xl">
      <RefreshOn topics={["announcements"]} />
      <h1 className="ssl-display mb-8 text-[clamp(2.4rem,6vw,4.6rem)]">announcements</h1>
      <AnnouncementList items={items} />
    </div>
  );
}
