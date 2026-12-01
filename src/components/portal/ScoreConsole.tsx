"use client";

/* The scoring desk. Built for a phone held courtside: big buttons, one tap per scoring event.
   Every tap calls a database function with the version the scorer last saw; if someone else
   scored in between, the desk reloads the latest score instead of overwriting it. */
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { getBrowserClient } from "@/lib/supabase/browser";
import { clock, decideResult, fmtDistance, fmtTime, headline, isInPlay, isMultiSide, setsWon } from "@/lib/portal/format";
import type { Match, MatchStatus, Score, Side } from "@/lib/portal/types";
import { useLive, useLiveMatch } from "./live";
import { StatusPill } from "./ui";

const MATCH_COLUMNS =
  "id, category_id, stage, label, court_id, scheduled_at, status, period, version, started_at, ended_at, winner_to, loser_to, updated_at, sides:match_sides(slot, school_id, athlete_id, score, place, is_winner)";

const big = "min-h-14 rounded-md text-xl font-bold tracking-[-0.03em] transition active:scale-[0.97] disabled:opacity-40 disabled:active:scale-100";
const btn = {
  dark: `${big} bg-ebony text-paint hover:bg-clay`,
  light: `${big} bg-paint text-ebony ring-2 ring-ebony/20 hover:ring-ebony`,
  go: `${big} bg-clay text-paint hover:bg-ebony`,
  warn: `${big} bg-pen text-white hover:bg-ebony`,
};

const PERIODS: Partial<Record<string, string[]>> = {
  goals: ["1st half", "Half time", "2nd half", "Full time", "Penalties"],
  points: ["Q1", "Q2", "Q3", "Q4", "Overtime"],
  runs_wickets: ["Innings 1", "Innings 2"],
};

const balls = (overs?: string) => {
  if (!overs) return 0;
  const [o, b] = overs.split(".").map(Number);
  return (o || 0) * 6 + (b || 0);
};
const overs = (n: number) => `${Math.floor(n / 6)}.${n % 6}`;

export function ScoreConsole({ initial, manage }: { initial: Match; manage: boolean }) {
  const live = useLiveMatch(initial);
  const { look } = useLive();
  const [local, setLocal] = useState<Match | null>(null);
  const m = local && local.version >= live.version ? local : live;
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [finishing, setFinishing] = useState<Record<number, number> | null>(null);
  const [finishIssue, setFinishIssue] = useState<string | null>(null);
  const [reopenReason, setReopenReason] = useState("");

  const cat = look.category(m.category_id);
  const sport = look.sportOf(m.category_id);
  const court = m.court_id ? look.courts.get(m.court_id) : undefined;
  const fmt = cat.format;
  const inPlay = isInPlay(m.status);
  const sides = [...m.sides].sort((a, b) => a.slot - b.slot);
  const db = getBrowserClient();

  /* Reload the match from the database, e.g. after a version conflict. */
  const reload = async () => {
    const { data } = await db.from("matches").select(MATCH_COLUMNS).eq("id", m.id).single();
    if (data) setLocal(data as Match);
  };

  /* Runs one database function; on success applies the change locally straight away. */
  const run = async (fn: string, args: Record<string, unknown>, apply?: (version: number) => Partial<Match>, ok?: string): Promise<boolean> => {
    setBusy(true);
    setNotice(null);
    const { data, error } = await db.rpc(fn, { p_match: m.id, p_version: m.version, ...args });
    if (error) {
      const conflict = error.message.startsWith("version_conflict");
      setNotice({ tone: "error", text: conflict ? "Someone else just updated this match. The latest score is loaded; check it and try again." : error.message });
      if (conflict) await reload();
      setBusy(false);
      return false;
    } else {
      if (apply) setLocal({ ...m, ...apply(data as number), version: data as number });
      else await reload();
      if (ok) setNotice({ tone: "ok", text: ok });
    }
    setBusy(false);
    return true;
  };

  const score = (next: Record<number, Score>, period?: string | null) => {
    const changed = Object.entries(next).map(([slot, s]) => ({ slot: Number(slot), score: s }));
    return run("update_score", { p_sides: changed, p_period: period ?? null }, () => ({
      sides: m.sides.map((s) => (next[s.slot] ? { ...s, score: next[s.slot] } : s)),
      period: period ?? m.period,
    }));
  };
  const status = (s: MatchStatus, period?: string) =>
    run("set_match_status", { p_status: s, p_period: period ?? null }, () => ({ status: s, period: period ?? m.period }));

  /* ------------------------------------------------------------ format-specific controls */
  const controls = (): ReactNode => {
    if (isMultiSide(fmt)) return <MarksEntry sides={sides} fmt={fmt} busy={busy || !inPlay} onSave={(next) => score(next)} />;
    const [a, b] = sides;
    if (fmt === "runs_wickets") {
      const battingSlot = m.period === "Innings 2" ? b.slot : a.slot;
      const bat = sides.find((s) => s.slot === battingSlot) as Side;
      const sc = bat.score;
      const add = (runs: number, ball = true, wicket = false) =>
        score({ [bat.slot]: { runs: (sc.runs ?? 0) + runs, wickets: Math.min(10, (sc.wickets ?? 0) + (wicket ? 1 : 0)), overs: overs(balls(sc.overs) + (ball ? 1 : 0)) } }, m.period ?? "Innings 1");
      return (
        <div className="grid grid-cols-1 gap-3">
          <p className="text-sm font-semibold text-ebony/70">
            Batting: <b className="text-ebony">{look.sideName(bat).primary}</b> · {sc.runs ?? 0}/{sc.wickets ?? 0} ({sc.overs ?? "0.0"} ov)
          </p>
          <div className="grid grid-cols-4 gap-2">
            {[0, 1, 2, 3, 4, 6].map((r) => (
              <button key={r} className={btn.dark} disabled={busy || !inPlay} onClick={() => add(r)}>
                {r === 0 ? "dot" : `+${r}`}
              </button>
            ))}
            <button className={btn.light} disabled={busy || !inPlay} onClick={() => add(1, false)} title="Wide or no-ball: one run, ball not counted">
              wide
            </button>
            <button className={btn.warn} disabled={busy || !inPlay} onClick={() => add(0, true, true)}>
              wicket
            </button>
          </div>
          {m.period !== "Innings 2" ? (
            <button className={btn.light} disabled={busy || !inPlay} onClick={() => score({ [b.slot]: { runs: 0, wickets: 0, overs: "0.0" } }, "Innings 2")}>
              end innings 1 → {look.sideName(b).school?.short_name} to bat
            </button>
          ) : null}
        </div>
      );
    }
    if (fmt === "sets") {
      const sa = a.score.sets ?? [], sb = b.score.sets ?? [];
      const n = Math.max(sa.length, sb.length, 1);
      const cur = (arr: number[]) => arr[n - 1] ?? 0;
      const unit = sport.rules.period_name === "set" ? "Set" : "Game";
      const bump = (slot: number, d: number) => {
        const next = (arr: number[]) => {
          const copy = [...arr];
          while (copy.length < n) copy.push(0);
          return copy;
        };
        const na = next(sa), nb = next(sb);
        const target = slot === a.slot ? na : nb;
        target[n - 1] = Math.max(0, target[n - 1] + d);
        return score({ [a.slot]: { sets: na }, [b.slot]: { sets: nb } }, `${unit} ${n}`);
      };
      const [wa, wb] = setsWon(sa, sb, false);
      return (
        <div className="grid grid-cols-1 gap-3">
          <p className="text-sm font-semibold text-ebony/70">
            {unit} {n} · {unit === "Set" ? "sets" : "games"} won {wa}–{wb}
          </p>
          <div className="grid grid-cols-2 gap-3">
            {[a, b].map((s) => (
              <div key={s.slot} className="grid grid-cols-1 gap-2">
                <p className="truncate text-center font-bold">{look.sideName(s).primary}</p>
                <p className="text-center text-6xl font-bold tracking-[-0.05em]">{cur(s.slot === a.slot ? sa : sb)}</p>
                <button className={btn.dark} disabled={busy || !inPlay} onClick={() => bump(s.slot, 1)}>
                  +1
                </button>
                <button className={btn.light} disabled={busy || !inPlay} onClick={() => bump(s.slot, -1)}>
                  −1
                </button>
              </div>
            ))}
          </div>
          <button
            className={btn.light}
            disabled={busy || !inPlay || cur(sa) === cur(sb)}
            onClick={() => score({ [a.slot]: { sets: [...sa, 0] }, [b.slot]: { sets: [...sb, 0] } }, `${unit} ${n + 1}`)}
          >
            {unit.toLowerCase()} {n} over → start {unit.toLowerCase()} {n + 1}
          </button>
        </div>
      );
    }
    /* goals and points */
    const key = fmt === "goals" ? "goals" : "points";
    const steps = fmt === "goals" ? [1] : [1, 2, 3];
    const showPens = fmt === "goals" && m.period === "Penalties";
    return (
      <div className="grid grid-cols-2 gap-3">
        {[a, b].map((s) => {
          const v = (s.score[key] as number | undefined) ?? 0;
          return (
            <div key={s.slot} className="grid grid-cols-1 content-start gap-2">
              <p className="truncate text-center font-bold">{look.sideName(s).primary}</p>
              <p className="text-center text-6xl font-bold tracking-[-0.05em]">
                {v}
                {showPens ? <span className="ml-2 text-2xl text-ebony/50">({s.score.pens ?? 0})</span> : null}
              </p>
              {steps.map((st) => (
                <button key={st} className={btn.dark} disabled={busy || !inPlay} onClick={() => score({ [s.slot]: { ...s.score, [key]: v + st } }, m.period)}>
                  {fmt === "goals" ? `+${st} goal` : `+${st}`}
                </button>
              ))}
              {showPens ? (
                <button className={btn.go} disabled={busy || !inPlay} onClick={() => score({ [s.slot]: { ...s.score, pens: (s.score.pens ?? 0) + 1 } }, m.period)}>
                  +1 penalty
                </button>
              ) : null}
              <button className={btn.light} disabled={busy || !inPlay || v === 0} onClick={() => score({ [s.slot]: { ...s.score, [key]: v - 1 } }, m.period)}>
                −1
              </button>
            </div>
          );
        })}
      </div>
    );
  };

  /* ------------------------------------------------------------ finishing */
  const playing = sides.filter((s) => s.school_id);
  const startFinish = () => {
    const d = decideResult(fmt, sport.rules, sides);
    setFinishing(d.places);
    setFinishIssue(d.issue);
  };
  /* every side needs a place, no two sides share one, and someone finishes first */
  const placeProblem = (() => {
    if (!finishing) return null;
    const given = playing.map((s) => finishing[s.slot]).filter(Boolean);
    if (given.length < playing.length) return "Give every side a place.";
    if (new Set(given).size < given.length) return "Two sides have the same place.";
    if (!given.includes(1)) return "Someone has to finish first.";
    return null;
  })();
  const confirmFinish = async () => {
    const saved = await run(
      "finalize_match",
      { p_places: Object.entries(finishing ?? {}).map(([slot, place]) => ({ slot: Number(slot), place })) },
      undefined,
      "Final result saved. Points and the next round have been updated.",
    );
    if (saved) setFinishing(null);
  };

  return (
    <div className="mt-3 grid gap-6">
      <header className="rounded-md p-4 sm:p-5" style={{ background: sport.surface, color: sport.on_surface }}>
        <p className="ssl-label text-[0.7rem] opacity-85">
          {cat.name} · {clock(m.scheduled_at)} · {court?.name}
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <h1 className="ssl-display text-[clamp(1.8rem,5vw,2.8rem)]">{m.label}</h1>
          <StatusPill status={m.status} period={m.period} />
        </div>
        {!isMultiSide(fmt) && sides.length === 2 ? (
          <p className="mt-3 text-2xl font-bold tracking-[-0.03em]">
            {sides.map((s, i) => `${look.sideName(s).school?.short_name ?? "TBD"} ${headline(fmt, s.score, sides[1 - i].score, m.status)}`).join("  –  ")}
          </p>
        ) : null}
      </header>

      {notice ? (
        <p role="status" className={`rounded-md px-4 py-3 font-semibold ${notice.tone === "error" ? "bg-pen text-white" : "bg-lime text-ebony"}`}>
          {notice.text}
        </p>
      ) : null}

      {sides.some((s) => !s.school_id) ? (
        <p className="rounded-md bg-court/20 px-4 py-3 font-semibold">Waiting for an earlier round to decide who plays. Scoring opens once both sides are known.</p>
      ) : m.status === "scheduled" || m.status === "postponed" ? (
        <button className={btn.go} disabled={busy} onClick={() => status("live", PERIODS[fmt]?.[0] ?? (fmt === "sets" ? `${sport.rules.period_name === "set" ? "Set" : "Game"} 1` : undefined))}>
          start match
        </button>
      ) : null}

      {inPlay && !finishing ? (
        <>
          <section className="rounded-md bg-paint p-4 ring-1 ring-ebony/10 sm:p-5">{controls()}</section>
          {PERIODS[fmt] ? (
            <section>
              <p className="ssl-label mb-2 text-[0.7rem] text-ebony/60">Period</p>
              <div className="flex flex-wrap gap-2">
                {PERIODS[fmt]?.map((p) => (
                  <button
                    key={p}
                    disabled={busy || fmt === "runs_wickets"}
                    onClick={() => score({}, p)}
                    className={`min-h-11 rounded-[3px] px-3 text-sm font-bold ${m.period === p ? "bg-ebony text-paint" : "bg-paint ring-1 ring-ebony/20"} disabled:opacity-60`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </section>
          ) : null}
          <section className="grid grid-cols-3 gap-2">
            <button className={btn.light} disabled={busy} onClick={() => run("undo_last_score", {}, undefined, "Last score taken back.")}>
              undo
            </button>
            {m.status === "live" ? (
              <button className={btn.light} disabled={busy} onClick={() => status("paused")}>
                pause
              </button>
            ) : (
              <button className={btn.go} disabled={busy} onClick={() => status("live")}>
                resume
              </button>
            )}
            <button className={btn.dark} disabled={busy} onClick={startFinish}>
              finish
            </button>
          </section>
        </>
      ) : null}

      {finishing ? (
        <section className="rounded-md bg-paint p-4 ring-2 ring-ebony sm:p-5">
          <h2 className="ssl-display text-2xl">confirm the result</h2>
          {finishIssue ? <p className="mt-3 rounded-[3px] bg-court/25 px-3 py-2 text-sm font-semibold">{finishIssue}</p> : null}
          <p className="mt-2 text-sm text-ebony/70">
            Places are filled in from the score. {m.stage === "final" ? (isMultiSide(fmt) ? "Places 1 to 3 earn points." : "Both finalists earn points: 1st and 2nd.") : m.stage === "bronze" ? "The winner earns 3rd place points." : "The winner moves on."}
          </p>
          <ul className="mt-4 grid gap-2">
            {sides
              .filter((s) => s.school_id)
              .map((s) => (
                <li key={s.slot} className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate font-semibold">
                    {look.sideName(s).primary}
                    <span className="ml-2 text-sm font-normal text-ebony/60">
                      {fmt === "time" ? fmtTime(s.score.time_ms) : fmt === "distance" ? fmtDistance(s.score.cm) : headline(fmt, s.score, sides.find((o) => o.slot !== s.slot)?.score, "final")}
                    </span>
                  </span>
                  <select
                    className="min-h-11 rounded-[3px] border-2 border-ebony bg-paint px-2 font-bold"
                    value={finishing[s.slot] ?? ""}
                    onChange={(e) => setFinishing({ ...finishing, [s.slot]: Number(e.target.value) })}
                    aria-label={`Place for ${look.sideName(s).primary}`}
                  >
                    <option value="">–</option>
                    {sides.filter((x) => x.school_id).map((_, i) => (
                      <option key={i} value={i + 1}>
                        {i + 1}
                      </option>
                    ))}
                  </select>
                </li>
              ))}
          </ul>
          {placeProblem ? <p className="mt-3 text-sm font-semibold text-pen">{placeProblem}</p> : null}
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button className={btn.light} onClick={() => setFinishing(null)} disabled={busy}>
              back
            </button>
            <button className={btn.go} onClick={confirmFinish} disabled={busy || !!placeProblem}>
              save final result
            </button>
          </div>
        </section>
      ) : null}

      {m.status === "final" ? (
        <section className="rounded-md bg-paint p-4 ring-1 ring-ebony/10 sm:p-5">
          <p className="font-semibold">This match is final.</p>
          {manage ? (
            <div className="mt-3 grid gap-2">
              <label className="ssl-label text-[0.7rem]" htmlFor="reason">
                Reopen for a correction
              </label>
              <input
                id="reason"
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                placeholder="Reason, e.g. score entered for the wrong side"
                className="min-h-12 rounded-[3px] border-2 border-ebony bg-paint px-3"
              />
              <button
                className={btn.warn}
                disabled={busy || !reopenReason.trim()}
                onClick={() => run("reopen_match", { p_reason: reopenReason.trim() }, undefined, "Reopened. Its points are revoked (kept on record) until you finish it again.")}
              >
                reopen result
              </button>
            </div>
          ) : (
            <p className="mt-1 text-sm text-ebony/70">Corrections are made by an organiser or the sport’s coordinator.</p>
          )}
        </section>
      ) : null}

      <Link href={`/portal/matches/${m.id}`} className="text-sm font-semibold underline">
        public match page and scoring log
      </Link>
    </div>
  );
}

/* Times or distances, one input per lane or jumper. */
function MarksEntry({ sides, fmt, busy, onSave }: { sides: Side[]; fmt: "time" | "distance" | string; busy: boolean; onSave: (next: Record<number, Score>) => Promise<unknown> }) {
  const { look } = useLive();
  const toText = (s: Side) => (fmt === "time" ? (s.score.time_ms ? (s.score.time_ms / 1000).toFixed(2) : "") : s.score.cm ? (s.score.cm / 100).toFixed(2) : "");
  const [values, setValues] = useState<Record<number, string>>(Object.fromEntries(sides.map((s) => [s.slot, toText(s)])));
  const save = () => {
    const next: Record<number, Score> = {};
    for (const s of sides) {
      const v = values[s.slot]?.trim();
      if (!v) continue;
      const n = Number(v);
      if (!Number.isFinite(n) || n <= 0) continue;
      next[s.slot] = fmt === "time" ? { time_ms: Math.round(n * 1000) } : { cm: Math.round(n * 100) };
    }
    return onSave(next);
  };
  return (
    <div className="grid grid-cols-1 gap-2">
      <p className="text-sm font-semibold text-ebony/70">{fmt === "time" ? "Times in seconds, e.g. 12.34" : "Best jump in metres, e.g. 5.86"}</p>
      {sides.map((s) => (
        <label key={s.slot} className="grid grid-cols-[2.5rem_minmax(0,1fr)_7rem] items-center gap-3">
          <span className="text-sm font-bold text-ebony/50">#{s.slot}</span>
          <span className="min-w-0 truncate font-semibold">{look.sideName(s).primary}</span>
          <input
            inputMode="decimal"
            value={values[s.slot] ?? ""}
            onChange={(e) => setValues({ ...values, [s.slot]: e.target.value })}
            className="min-h-11 rounded-[3px] border-2 border-ebony bg-paint px-2 text-right text-lg font-bold"
          />
        </label>
      ))}
      <button className={`${btn.dark} mt-2`} disabled={busy} onClick={save}>
        save marks
      </button>
    </div>
  );
}
