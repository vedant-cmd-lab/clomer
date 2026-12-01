import "server-only";
import { cookies } from "next/headers";

export const FOLLOW_COOKIE = "ssl_follow";

/** The slug of the school this device follows, if any. */
export async function getFollowedSlug(): Promise<string | null> {
  return (await cookies()).get(FOLLOW_COOKIE)?.value ?? null;
}
