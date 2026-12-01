"use server";

import { cookies } from "next/headers";
import { refresh } from "next/cache";
import { FOLLOW_COOKIE } from "@/lib/portal/follow";

/* Follow a school, without an account: the school's slug is kept in a cookie on this device for a year.
   The cookie holds nothing else, and only the portal reads it. */

export async function followSchool(form: FormData) {
  const slug = String(form.get("school") ?? "");
  const jar = await cookies();
  if (/^[a-z0-9-]{1,80}$/.test(slug)) {
    jar.set(FOLLOW_COOKIE, slug, { path: "/portal", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
  } else {
    jar.delete({ name: FOLLOW_COOKIE, path: "/portal" });
  }
  refresh();
}

export async function unfollowSchool() {
  (await cookies()).delete({ name: FOLLOW_COOKIE, path: "/portal" });
  refresh();
}
