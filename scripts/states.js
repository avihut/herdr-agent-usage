// Made-up data for scripts/check.js and scripts/preview.js: what the command could answer, by name of the state.
import { accountView, issuesOf, problemOf } from "./lib.js";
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
const ends = (hours, left) => ({ resetsAt: iso(now + left * HOUR), limitWindow: hours * 3600 }), WEEKLY = ends(WEEK.hours, WEEK.left);
const session = meter("S", "Session (5h)", 34, "resets in 2h 49m", { ...ends(5, 2.82), forecast: { projectedAtReset: 61 } });
const week = meter("W", "Weekly · all models", 59, "resets Sun 20:00", { ...WEEKLY, risk: { red: 1, green: 0.62, blue: 0.11 }, forecast: { caption: "runs out Sat 14:00 · ~$38 extra (≈11% over)", overshoot: {} } });
const fable = meter("F", "Weekly · Fable", 22, "resets Sun 20:00", { ...WEEKLY, forecast: { projectedAtReset: 40 } });
const spent = { ...week, percent: 100, level: "critical", risk: { red: 1, green: 0.271, blue: 0.227 }, forecast: { caption: "spent at 11:20" } };
const me = { id: "default", label: "dev@example.com" }, work = { id: "w", label: "someone.with.a.long.address@example.com" }, other = { id: "codex", label: "Codex" };
// Tokens as `models --json` counts them, in millions, for today, 7 days and 30 days. The last of each is the price, or none.
const model = (displayName, input, cached, output, cost) => ({ id: displayName, displayName, color: MODELS[displayName], cost, tally: { input: 0, cacheCreation: input * 1e6, cacheRead: cached * 1e6, output: output * 1e6 } });
const counted = [
  [model("Opus 5.6", 1.2, 24, 0.3, 21), model("Sonnet 5.6", 0.5, 11, 0.16, 4.2), model("Haiku 5.5", 0.02, 0.1, 0.004, 0.008)],
  [model("Opus 5.6", 7.4, 160, 2.1, 146), model("Sonnet 5.6", 3.1, 72, 1.2, 38.5), model("Fable 5.2", 1.6, 33, 0.5, 64), model("Haiku 5.5", 0.2, 1.4, 0.03, 0.12)],
  [model("Opus 5.6", 46, 1610, 17.8, 1540), model("Sonnet 5.6", 12, 240, 4.1, 131), model("Fable 5.2", 5.2, 120, 1.7, 225), model("Haiku 5.5", 0.9, 5, 0.12, 0.5)],
];
const strange = [[], [model("A model with quite a long name", 0.4, 9, 0.1), model("Haiku 5.5", 0.2, 1.4, 0.03, 0.12)], [model("A model with quite a long name", 2100, 45000, 310)]];
const one = (status, limits, a = me, used = []) => accountView(a, { generatedAt: at, ...status }, limits, now, used);
const show = (...accounts) => ({ accounts, problem: null, open: true });
const several = show(one(claude, [session, week, fable], me, counted), one({ ...claude, error: { text: "Signed out", hint: "Run claude and sign in again" } }, [], work), one(codex, [meter("W", "Weekly", 41, "resets Fri 14:00", ends(168, 48))], other));

// An offer with the sentence it was announced with, and saved resets in each way the command answers.
const offer = { label: "Up to 2x", caption: "Up to 2x usage", startsAt: "2025-12-30T00:00:00Z", endsAt: iso(now + 108 * HOUR), endsCaption: "ends Jan 12, 02:00", words: { headline: "Twice the usage", text: "For the new year, your limits are up to twice as high until January 11. This is a made-up announcement that is long enough to take a few lines in the card.", source: "The provider's words, from its program" } };
const reset = { availability: "now", kind: "model", count: 2, caption: "2 saved Fable resets", endsAt: iso(now + 900 * HOUR), endsCaption: "until Feb 14, 10:30", detail: "Refills your Fable limit, not your whole week." };
const whole = { ...reset, kind: "weekly", count: 1, availability: "whenLimitFull", caption: "1 saved weekly reset", endsAt: undefined, endsCaption: undefined, detail: "Refills your whole week. Can be used once that limit is full." };
const known = (...groups) => ({ state: "known", checkedAt: at, groups });
const gift = { ...claude, promotions: [offer], savedResets: known(reset) };
const cant = { state: "cantCheck", groups: [], problem: { cause: "refused", caption: "can't check since Mon 14:10", detail: "Anthropic refused the request. Next try Thu 14:10.", lastKnown: "Last known: 2 Fable resets, until Feb 14, 10:30." } };

const weekDrawn = chartOf(week, { ...WEEK, share: { "Opus 5.6": 0.5, "Sonnet 5.6": 0.28, "Fable 5.2": 0.2, "Haiku 5.5": 0.004 }, to: 100, out: now + 72 * HOUR });
const nearDrawn = chartOf({ ...week, percent: 41, forecast: {} }, { ...WEEK, share: { "Opus 5.6": 0.6, "A model with quite a long name": 0.4 }, to: 90 });
const sessionDrawn = chartOf(session, { hours: 5, left: 2.82, share: { "Opus 5.6": 0.7, "Sonnet 5.6": 0.3 }, to: 61 });
const fableDrawn = chartOf(fable, { ...WEEK, share: { "Fable 5.2": 1 }, to: 40 });
const idle = { ...chartOf({ ...fable, percent: 0 }, { ...WEEK, share: { "Fable 5.2": 1 }, to: 25 }), modelSeries: [{ displayName: "Fable 5.2", color: MODELS["Fable 5.2"], points: [{ t: iso(now - 60 * HOUR), percent: 0 }, { t: iso(now), percent: 100 }] }] };
const month = chartOf({ ...week, label: "Monthly", percent: 48, risk: undefined, forecast: {} }, { hours: 720, left: 300, share: { "Opus 5.6": 1 }, to: 80 });
const drawnOne = show(one(gift, [sessionDrawn, weekDrawn, fableDrawn], me, counted));

// Outages, as the providers' status pages tell them.
const incident = (name, impact, phase, hours, lastMessage) => ({ id: name, name, impact, phase, startedAt: iso(now - hours * HOUR), lastMessage, url: "https://status.example.com/i" });
const page = (incidents, more) => issuesOf([{ id: "claude", serviceStatus: { pageName: "Claude", pageURL: "https://status.example.com", checkedAt: at, okAt: at, stale: false, incidents, maintenances: [], ...more } }], ["claude"], now);
const slow = incident("Slow answers from several models", "minor", "monitoring", 2.1, "A fix is in place and we are watching the results.");
const down = incident("Requests fail for many people in all regions", "major", "investigating", 0.4, "We are looking into failing requests. This made-up message is much longer than what fits, so that it has to be cut off somewhere near the end of its third line, or even before that.");
const gone = incident("Nothing answers", "critical", "identified", 60), notice = incident("A note without an impact", "none", "monitoring", 1);
const upkeep = { name: "Moving to new machines", phase: "in_progress", windowEnd: iso(now + 2 * HOUR) };

export const states = {
  everything: { ...several, look: "rings", issues: page([slow]) },
  issue: { ...show(one(gift, [session, week, fable])), issues: page([slow]) },
  issuesMany: { ...show(one(claude, [week]), one(codex, [meter("W", "Weekly", 41, "resets Fri 14:00", ends(168, 48))], other)), look: "rings", issues: page([slow, down, gone, notice]) },
  issueOld: { ...show(one(claude, [week])), issues: page([down], { okAt: "2026-01-07T09:10:00Z", stale: true }) },
  issueQuiet: { ...show(one(claude, [week])), issues: page([notice], { maintenances: [upkeep, { ...upkeep, phase: "scheduled" }] }) },
  chart: { ...drawnOne, shown: "default/W", place: { top: 117, height: 441 } },
  chartLow: { ...drawnOne, shown: "default/F", place: { top: 176, height: 441 } },
  chartHigher: { ...show(one(claude, [weekDrawn])), shown: "default/W", place: { top: 20, height: 130 } },
  chartMeasured: { ...drawnOne, shown: "default/W", at: { x: 0.3, strip: false } },
  chartAhead: { ...drawnOne, shown: "default/W", at: { x: 0.6, strip: false } },
  chartWork: { ...drawnOne, shown: "default/W", at: { x: 0.03, strip: true } },
  chartNear: { ...show(one(claude, [sessionDrawn, nearDrawn])), shown: "default/W" },
  chartSession: { ...drawnOne, shown: "default/S" },
  chartIdle: { ...show(one(claude, [sessionDrawn, idle])), shown: "default/F" },
  chartMonth: { ...show(one(claude, [month])), shown: "default/W" },
  chartOld: { ...show(one({ ...claude, fetchedAt: "2026-01-07T09:00:00Z" }, [sessionDrawn, weekDrawn])), shown: "default/W" },
  chartNone: { ...show(one(claude, [session, week])), shown: "default/W" },
  spendToday: { ...show(one(claude, [session, week, fable], me, counted)), shown: "default/today" },
  spendMonth: { ...show(one(claude, [session, week, fable], me, counted)), shown: "default/30d" },
  spendUnpriced: { ...show(one(claude, [week], me, strange)), shown: "default/7d" },
  spendNone: { ...show(one(claude, [week], me, strange)), shown: "default/today" },
  spendOld: { ...show(one({ ...claude, fetchedAt: "2026-01-05T11:58:00Z", generatedAt: "2026-01-05T11:58:00Z" }, [week], me, strange)), shown: "default/30d" },
  logos: show(...[claude, codex, gemini, antigravity, unknown].map((s, i) => one(s, [meter("W", "Weekly", 20 + i, "resets Fri 14:00")], { id: `${i}`, label: s.agentName }))),
  gifts: show(one(gift, [session, week, fable])),
  giftsTold: { ...show(one({ ...gift, savedResets: known(reset, whole) }, [week, fable])), told: `default/${offer.caption} ${offer.startsAt}` },
  giftsSeveral: show(one(gift, [session, week, fable]), one({ ...claude, promotions: [{ ...offer, label: "", caption: "An offer with a headline that is much too long for its line", endsCaption: "", words: { ...offer.words, text: undefined } }], savedResets: { state: "waiting", waitCaption: "next check 20:55", nextCheckAt: iso(now + HOUR) } }, [week], work), one(codex, [meter("W", "Weekly", 41, "resets Fri 14:00", ends(168, 48))], other)),
  resetsCantCheck: show(one({ ...claude, savedResets: cant }, [week]), one({ ...claude, savedResets: { ...cant, groups: [reset] } }, [week], work)),
  resetsNoList: show(one({ ...claude, savedResets: { ...cant, problem: { cause: "notListed", caption: "no list", detail: "Anthropic gives this account no list of saved resets." } } }, [week]), one({ ...claude, savedResets: { state: "off", offBecause: "notShown", offCaption: "not asked yet: read the notice first" } }, [week], work)),
  rings: { ...several, look: "rings" },
  ringsOne: { ...show(one(claude, [week])), look: "rings", open: false },
  ringsNoSession: { ...show(one(claude, [week, { ...fable, percent: 0 }])), look: "rings", open: false },
  ringsSpent: { ...show(one(claude, [session, spent, { ...fable, percent: 100, level: "critical" }])), look: "rings", open: false },
  ringsOld: { ...show(one({ ...claude, stale: true }, [session, week, fable])), look: "rings", open: false },
  ringsNoReading: { ...show(one(claude, [meter("S", "Session (5h)", null, null), meter("W", "Weekly", null, null)])), look: "rings", open: false },
  loading: { accounts: null, problem: null, open: true },
  closed: { ...several, open: false },
  one: show(one(claude, [session, week, fable])),
  several,
  near: show(one(claude, [meter("W", "Weekly · all models", 22, "resets Sun 20:00", { ...WEEKLY, risk: { red: 1, green: 0.65, blue: 0.1 }, forecast: { projectedAtReset: 90 } }), fable])),
  spent: show(one(claude, [session, spent])),
  empty: show(one(claude, [meter("S", "Session (5h)", 0, null), meter("W", "Weekly · all models", null, null)])),
  old: show(one({ ...claude, fetchedAt: "2026-01-05T11:58:00Z" }, [session, week])),
  error: show(one({ ...claude, stale: true, error: { text: "Sign-in expired", hint: null } }, [session, week])),
  noLimits: show(one(claude, [])),
  notInstalled: { accounts: null, problem: problemOf(null), open: true },
  noEngine: { accounts: null, problem: problemOf(13), open: true },
  failed: { accounts: null, problem: problemOf(19, "[agent-usage] unknown flag '--raw'\n"), open: true },
};
