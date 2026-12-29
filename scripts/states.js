// Made-up data for scripts/check.js and scripts/preview.js: what the command could answer, by name of the state.
import { accountView, problemOf } from "./lib.js";

const now = Date.parse("2026-01-07T12:00:00Z"), at = "2026-01-07T11:58:00Z";
const claude = { agentName: "Claude Code", glyph: "✳︎", accent: { red: 0.851, green: 0.467, blue: 0.341 }, systemAccent: { red: 0.647, green: 0.314, blue: 0.655 }, stale: false, fetchedAt: at };
const codex = { ...claude, agentName: "Codex", glyph: "⬡", accent: { red: 0.063, green: 0.639, blue: 0.498 } };
const meter = (tag, label, percent, resetCaption, more) => ({ tag, label, percent, resetCaption, level: "normal", ...more });
const session = meter("S", "Session (5h)", 34, "resets in 2h 49m", { forecast: { projectedAtReset: 61 } });
const week = meter("W", "Weekly · all models", 59, "resets Sun 20:00", { risk: { red: 1, green: 0.62, blue: 0.11 }, forecast: { caption: "runs out Sat 14:00 · ~$38 extra (≈11% over)", overshoot: {} } });
const fable = meter("F", "Weekly · Fable", 22, "resets Sun 20:00", { forecast: { projectedAtReset: 40 } });
const spent = { ...week, percent: 100, level: "critical", risk: { red: 1, green: 0.271, blue: 0.227 }, forecast: { caption: "spent at 11:20" } };
const me = { id: "default", label: "dev@example.com" }, work = { id: "w", label: "someone.with.a.long.address@example.com" }, other = { id: "codex", label: "Codex" };
const one = (status, limits, a = me) => accountView(a, status, limits, now);
const show = (...accounts) => ({ accounts, problem: null });
const several = show(one(claude, [session, week, fable]), one({ ...claude, error: { text: "Signed out", hint: "Run claude and sign in again" } }, [], work), one(codex, [meter("W", "Weekly", 41, "resets Fri 14:00")], other));

export const states = {
  loading: { accounts: null, problem: null },
  one: show(one(claude, [session, week, fable])),
  folded: { ...show(one(claude, [session, week, fable])), folded: true },
  several,
  severalFolded: { ...several, folded: true },
  spent: show(one(claude, [session, spent])),
  empty: show(one(claude, [meter("S", "Session (5h)", 0, null), meter("W", "Weekly · all models", null, null)])),
  old: show(one({ ...claude, fetchedAt: "2026-01-05T11:58:00Z" }, [session, week])),
  stale: show(one({ ...claude, stale: true }, [session, week])),
  error: show(one({ ...claude, stale: true, error: { text: "Sign-in expired", hint: null } }, [session, week])),
  noLimits: show(one(claude, [])),
  notInstalled: { accounts: null, problem: problemOf(null) },
  noEngine: { accounts: null, problem: problemOf(13) },
  failed: { accounts: null, problem: problemOf(19, "[agent-usage] unknown flag '--raw'\n") },
  failedFolded: { accounts: null, problem: problemOf(13), folded: true },
  rail: { ...show(one(claude, [session, week, fable])), width: 76 },
  railProblem: { accounts: null, problem: problemOf(null), width: 76 },
};
