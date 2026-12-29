// Made-up data for scripts/check.js and scripts/preview.js: what the command could answer, by name of the state.
import { accountView, problemOf } from "./lib.js";
import { now } from "./now.js";

const at = "2026-01-07T11:58:00Z";
const claude = { agentName: "Claude Code", providerID: "claude", glyph: "✳︎", accent: { red: 0.851, green: 0.467, blue: 0.341 }, systemAccent: { red: 0.647, green: 0.314, blue: 0.655 }, stale: false, fetchedAt: at };
const codex = { ...claude, agentName: "Codex", providerID: "codex", glyph: "⬡", accent: { red: 0.063, green: 0.639, blue: 0.498 } };
const gemini = { ...claude, agentName: "Gemini CLI", providerID: "gemini", glyph: "✦", accent: { red: 0.259, green: 0.522, blue: 0.957 } };
const antigravity = { ...claude, agentName: "Antigravity CLI", providerID: "antigravity", glyph: "∩", accent: { red: 0.631, green: 0.259, blue: 0.957 } };
const unknown = { ...claude, agentName: "Some other agent", providerID: "other", glyph: "◆" };
const meter = (tag, label, percent, resetCaption, more) => ({ id: tag, rank: "SWF".indexOf(tag), tag, label, percent, resetCaption, level: "normal", ...more });

// The chart's data as `limits --json` has it: readings every so often, each model's curve (flat after now), the stretches of work and
// the forecast. `share` is how much of the limit each model took, `to` where the forecast ends.
const HOUR = 3600000, iso = (ms) => new Date(ms).toISOString();
const PACE = [0, 0.04, 0.1, 0.1, 0.22, 0.38, 0.38, 0.41, 0.58, 0.74, 0.74, 0.86, 1];
const MODELS = { "Opus 5.6": { red: 0.78, green: 0.86, blue: 1 }, "Sonnet 5.6": { red: 0.37, green: 0.7, blue: 0.3 }, "Fable 5.2": { red: 0.79, green: 0.38, blue: 0.24 }, "Haiku 5.5": { red: 0.59, green: 0.71, blue: 0.9 }, "A model with quite a long name": { red: 0.59, green: 0.71, blue: 0.9 } };
const drawn = (percent, { hours, left, share, to, out }) => {
  const end = now + left * HOUR, start = end - hours * HOUR, done = now - 120000, at = (i, n, from = start, till = done) => from + (till - from) * i / n;
  const pace = PACE.map((p, i) => ({ t: iso(at(i, 12)), percent: Math.round(percent * p) }));
  return {
    resetsAt: iso(end), limitWindow: hours * 3600, series: [{ t: iso(start - 60000), percent: 92 }, { t: iso(start + 20000), percent: 92 }, ...pace.slice(1)],
    modelSeries: Object.entries(share).map(([displayName, part], k) => ({ displayName, color: MODELS[displayName], points: [...PACE.map((p, i) => ({ t: iso(at(i, 12)), percent: percent * part * p ** (1 + k / 2) })), { t: iso(end), percent: percent * part }] })),
    stretches: [[0.2, 2], [3.1, 5.2], [6.8, 9], [10.2, 12]].map(([a, b]) => ({ start: iso(at(a, 12)), end: iso(at(b, 12)), exhausted: false })),
    forecast: { projectedAtReset: Math.min(100, to), curve: [0, 1, 2, 3, 4, 5, 6].map((i) => ({ t: iso(at(i, 6, done, out ?? end)), percent: percent + (to - percent) * (i / 6) ** 1.1 })), ...(out ? { exhaustsAt: iso(out) } : {}) },
  };
};
const WEEK = { hours: 168, left: 102 };
const chartOf = (m, how) => { const { forecast, ...rest } = drawn(m.percent, how); return { ...m, ...rest, forecast: { ...m.forecast, ...forecast } }; };
const session = meter("S", "Session (5h)", 34, "resets in 2h 49m", { forecast: { projectedAtReset: 61 } });
const week = meter("W", "Weekly · all models", 59, "resets Sun 20:00", { risk: { red: 1, green: 0.62, blue: 0.11 }, forecast: { caption: "runs out Sat 14:00 · ~$38 extra (≈11% over)", overshoot: {} } });
const fable = meter("F", "Weekly · Fable", 22, "resets Sun 20:00", { forecast: { projectedAtReset: 40 } });
const spent = { ...week, percent: 100, level: "critical", risk: { red: 1, green: 0.271, blue: 0.227 }, forecast: { caption: "spent at 11:20" } };
const me = { id: "default", label: "dev@example.com" }, work = { id: "w", label: "someone.with.a.long.address@example.com" }, other = { id: "codex", label: "Codex" };
const one = (status, limits, a = me) => accountView(a, status, limits, now);
const show = (...accounts) => ({ accounts, problem: null, open: true });
const several = show(one(claude, [session, week, fable]), one({ ...claude, error: { text: "Signed out", hint: "Run claude and sign in again" } }, [], work), one(codex, [meter("W", "Weekly", 41, "resets Fri 14:00")], other));

const weekDrawn = chartOf(week, { ...WEEK, share: { "Opus 5.6": 0.5, "Sonnet 5.6": 0.28, "Fable 5.2": 0.2, "Haiku 5.5": 0.004 }, to: 100, out: now + 72 * HOUR });
const nearDrawn = chartOf({ ...week, percent: 41, forecast: {} }, { ...WEEK, share: { "Opus 5.6": 0.6, "A model with quite a long name": 0.4 }, to: 90 });
const sessionDrawn = chartOf(session, { hours: 5, left: 2.82, share: { "Opus 5.6": 0.7, "Sonnet 5.6": 0.3 }, to: 61 });
const fableDrawn = chartOf(fable, { ...WEEK, share: { "Fable 5.2": 1 }, to: 40 });
const idle = { ...chartOf({ ...fable, percent: 0 }, { ...WEEK, share: { "Fable 5.2": 1 }, to: 25 }), modelSeries: [{ displayName: "Fable 5.2", color: MODELS["Fable 5.2"], points: [{ t: iso(now - 60 * HOUR), percent: 0 }, { t: iso(now), percent: 100 }] }] };
const month = chartOf({ ...week, label: "Monthly", percent: 48, risk: undefined, forecast: {} }, { hours: 720, left: 300, share: { "Opus 5.6": 1 }, to: 80 });
const drawnOne = show(one(claude, [sessionDrawn, weekDrawn, fableDrawn]));

export const states = {
  chart: { ...drawnOne, shown: "default/W" },
  chartMeasured: { ...drawnOne, shown: "default/W", at: { x: 0.3, strip: false } },
  chartAhead: { ...drawnOne, shown: "default/W", at: { x: 0.6, strip: false } },
  chartWork: { ...drawnOne, shown: "default/W", at: { x: 0.03, strip: true } },
  chartNear: { ...show(one(claude, [sessionDrawn, nearDrawn])), shown: "default/W" },
  chartSession: { ...drawnOne, shown: "default/S" },
  chartIdle: { ...show(one(claude, [sessionDrawn, idle])), shown: "default/F" },
  chartMonth: { ...show(one(claude, [month])), shown: "default/W" },
  chartOld: { ...show(one({ ...claude, fetchedAt: "2026-01-07T09:00:00Z" }, [sessionDrawn, weekDrawn])), shown: "default/W" },
  chartNone: { ...show(one(claude, [session, week])), shown: "default/W" },
  logos: show(...[claude, codex, gemini, antigravity, unknown].map((s, i) => one(s, [meter("W", "Weekly", 20 + i, "resets Fri 14:00")], { id: `${i}`, label: s.agentName }))),
  rings: { ...several, look: "rings" },
  ringsNoSession: { ...show(one(claude, [week, { ...fable, percent: 0 }])), look: "rings", open: false },
  ringsSpent: { ...show(one(claude, [session, spent, { ...fable, percent: 100, level: "critical" }])), look: "rings", open: false },
  ringsOld: { ...show(one({ ...claude, stale: true }, [session, week, fable])), look: "rings", open: false },
  ringsNoReading: { ...show(one(claude, [meter("S", "Session (5h)", null, null), meter("W", "Weekly", null, null)])), look: "rings", open: false },
  loading: { accounts: null, problem: null, open: true },
  closed: { ...several, open: false },
  one: show(one(claude, [session, week, fable])),
  several,
  near: show(one(claude, [meter("W", "Weekly · all models", 22, "resets Sun 20:00", { risk: { red: 1, green: 0.65, blue: 0.1 }, forecast: { projectedAtReset: 90 } }), fable])),
  spent: show(one(claude, [session, spent])),
  empty: show(one(claude, [meter("S", "Session (5h)", 0, null), meter("W", "Weekly · all models", null, null)])),
  old: show(one({ ...claude, fetchedAt: "2026-01-05T11:58:00Z" }, [session, week])),
  error: show(one({ ...claude, stale: true, error: { text: "Sign-in expired", hint: null } }, [session, week])),
  noLimits: show(one(claude, [])),
  notInstalled: { accounts: null, problem: problemOf(null), open: true },
  noEngine: { accounts: null, problem: problemOf(13), open: true },
  failed: { accounts: null, problem: problemOf(19, "[agent-usage] unknown flag '--raw'\n"), open: true },
};
