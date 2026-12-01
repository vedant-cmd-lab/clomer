"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DEMO_COOKIE, demoEnabled, demoToken, demoUnlocked, passcodeMatches } from "@/lib/portal/demo-gate";
import { createClient } from "@/lib/supabase/server";

/* Staff sign-in. Real use: a one-time code sent by email (only existing staff accounts can sign in).
   Live demos: one-click sign-in to the seeded demo accounts, only when PORTAL_DEMO_LOGIN is "true",
   and only on a device that has entered PORTAL_DEMO_PASSCODE. The demo password and passcode live on
   the server and are never sent to the browser. */

export type AuthState = { step: "email" | "code"; email?: string; error?: string; message?: string };

const DEMO_ACCOUNTS = {
  organiser: "organiser@demo.ssl27.example",
  coordinator: "coordinator@demo.ssl27.example",
  scorer: "scorer@demo.ssl27.example",
  coach: "coach@demo.ssl27.example",
} as const;
export type DemoRole = keyof typeof DEMO_ACCOUNTS;

const safeNext = (next: FormDataEntryValue | null) => {
  const n = typeof next === "string" ? next : "";
  return n.startsWith("/portal/") && !n.startsWith("//") ? n : "/portal/admin";
};

export async function sendCode(_prev: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { step: "email", error: "Enter a valid email address." };
  const db = await createClient();
  const { error } = await db.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
  if (error) {
    const unknown = /signups not allowed|not found/i.test(error.message);
    return { step: "email", email, error: unknown ? "There is no staff account for that email. Ask an organiser to add you." : error.message };
  }
  return { step: "code", email, message: `We sent a 6-digit code to ${email}.` };
}

export async function verifyCode(_prev: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "");
  const token = String(form.get("code") ?? "").replace(/\s/g, "");
  if (!/^\d{6,10}$/.test(token)) return { step: "code", email, error: "Enter the code from the email." };
  const db = await createClient();
  const { error } = await db.auth.verifyOtp({ email, token, type: "email" });
  if (error) return { step: "code", email, error: "That code is wrong or has expired. Request a new one." };
  redirect(safeNext(form.get("next")));
}

const loginUrl = (next: FormDataEntryValue | null, extra = "") => {
  const n = typeof next === "string" && next.startsWith("/portal/") ? `next=${encodeURIComponent(next)}` : "";
  const q = [n, extra].filter(Boolean).join("&");
  return `/portal/login${q ? `?${q}` : ""}`;
};

/** Unlocks the demo buttons on this device for a year, if the passcode is right. */
export async function unlockDemo(form: FormData) {
  if (!demoEnabled()) redirect(loginUrl(form.get("next")));
  const given = String(form.get("passcode") ?? "").trim();
  if (!passcodeMatches(given)) {
    await new Promise((r) => setTimeout(r, 800)); // slows down guessing
    redirect(loginUrl(form.get("next"), "demo=wrong"));
  }
  (await cookies()).set(DEMO_COOKIE, demoToken(given), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/portal", maxAge: 60 * 60 * 24 * 365 });
  redirect(loginUrl(form.get("next")));
}

export async function demoSignIn(form: FormData) {
  /* checked here too, so the buttons can't be used by posting to this action directly */
  if (!(await demoUnlocked())) redirect(loginUrl(form.get("next"), "demo=locked"));
  const role = String(form.get("role")) as DemoRole;
  const email = DEMO_ACCOUNTS[role];
  if (!email) redirect("/portal/login");
  const db = await createClient();
  const { error } = await db.auth.signInWithPassword({ email, password: process.env.PORTAL_DEMO_PASSWORD as string });
  if (error) redirect("/portal/login?error=demo-failed");
  redirect(safeNext(form.get("next")));
}

export async function signOut() {
  const db = await createClient();
  await db.auth.signOut();
  redirect("/portal");
}
