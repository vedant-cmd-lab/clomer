"use client";

import { useKeptSubmit } from "./useKeptSubmit";
import { useActionState, useState } from "react";
import { sendCode, verifyCode, type AuthState } from "@/app/portal/auth-actions";

const field = "mt-1 block w-full rounded-[3px] border-[3px] border-ebony bg-paint px-3 py-3 text-lg font-semibold outline-none focus:border-clay";
const button = "inline-flex min-h-12 items-center gap-2 rounded-[3px] bg-clay px-5 text-lg font-bold lowercase tracking-[-0.03em] text-paint hover:bg-ebony disabled:opacity-60";

/* Two steps: email, then the 6-digit code from the email. */
export function LoginForm({ next }: { next: string }) {
  const [sent, send, sending] = useActionState<AuthState, FormData>(sendCode, { step: "email" });
  const [checked, verify, verifying] = useActionState<AuthState, FormData>(verifyCode, { step: "code" });
  const submitEmail = useKeptSubmit(send);
  const submitCode = useKeptSubmit(verify);
  const email = sent.step === "code" ? sent.email : undefined;
  /* controlled, so a refused email or code stays in the field to be corrected */
  const [typedEmail, setTypedEmail] = useState("");
  const [code, setCode] = useState("");

  if (!email) {
    return (
      <form onSubmit={submitEmail} className="grid max-w-md gap-4">
        <label className="ssl-label text-[0.72rem]">
          Email
          <input name="email" type="email" autoComplete="email" required value={typedEmail} onChange={(e) => setTypedEmail(e.target.value)} className={field} />
        </label>
        {sent.error ? <p className="text-sm font-semibold text-pen">{sent.error}</p> : null}
        <div>
          <button className={button} disabled={sending}>
            {sending ? "sending…" : "send code"} <span aria-hidden>→</span>
          </button>
        </div>
      </form>
    );
  }
  return (
    <form onSubmit={submitCode} className="grid max-w-md gap-4">
      <p className="text-ebony/80">{sent.message}</p>
      <input type="hidden" name="email" value={email} />
      <input type="hidden" name="next" value={next} />
      <label className="ssl-label text-[0.72rem]">
        Code
        <input name="code" inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value)} className={`${field} tracking-[0.3em]`} />
      </label>
      {checked.error ? <p className="text-sm font-semibold text-pen">{checked.error}</p> : null}
      <div className="flex items-center gap-4">
        <button className={button} disabled={verifying}>
          {verifying ? "checking…" : "sign in"} <span aria-hidden>→</span>
        </button>
        {/* a full page load on purpose: it clears the sign-in step and starts again */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/portal/login" className="text-sm font-semibold underline">
          use another email
        </a>
      </div>
    </form>
  );
}
