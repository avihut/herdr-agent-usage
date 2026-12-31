import assert from "node:assert/strict";
import { test } from "node:test";
import { accountView, accountsOf, besideOf, heightAt, issuesOf, money, placeOf, problemOf, readingAt, ringsOf, ringSizes, textColor, ticksOf, tokens, workAt } from "../mods/agent-usage/lib.js";
import { glassOf, mixed } from "../mods/agent-usage/glass.js";
import { place } from "../scripts/place.js";

const now = Date.parse("2026-01-07T12:00:00Z"), account = { id: "default", label: "dev@example.com" };
const status = { agentName: "Claude Code", glyph: "✳︎", accent: { red: 1, green: 0, blue: 0 }, fetchedAt: "2026-01-07T11:58:00Z", stale: false };
const week = { tag: "W", label: "Weekly", percent: 59, level: "normal", resetCaption: "resets Sun 20:00", risk: { red: 1, green: 0.6, blue: 0.1 }, forecast: { caption: "runs out Sat 14:00 · ~$38 extra (≈11% over)", overshoot: {} } };
const meter = (m, s = status) => accountView(account, s, [m], now).meters[0];

test("only accounts that are on, by the names of the columns", () => {
  const tsv = "id\tstate\tlabel\none\tactive\tA\ntwo\tdisabled\tB\nthree\tdormant\tC\nfour\tquiet\tD\nfive\tno sessions\tE\n";
  assert.deepEqual(accountsOf(tsv).map((a) => a.id), ["one", "four", "five"]);
  assert.deepEqual(accountsOf(""), []);
});
test("the line says when it runs out, or how near it gets", () => {
  assert.match(meter(week).forecast, /^runs out Sat 14:00 · ~\$38 extra/);
  assert.equal(meter({ ...week, forecast: { projectedAtReset: 90 } }).forecast, "about 90% by then");
  assert.equal(meter({ ...week, risk: undefined, forecast: { projectedAtReset: 40 } }).forecast, null);
});
test("no reading isn't zero", () => {
  const m = meter({ ...week, percent: undefined, forecast: null });
  assert.equal(m.percent, null);
});
test("the rings keep their order, whichever limits are there", () => {
  const [s, w, f] = [0, 1, 2].map((rank) => ({ rank, percent: 10 * rank }));
  assert.deepEqual(ringsOf([s, w, f]), [w, s, f]);
  assert.deepEqual(ringsOf([f, w]), [w, f]);
  assert.deepEqual(ringsOf([{ ...s, percent: null }, w]), [w]);
  assert.deepEqual(ringsOf([{ rank: 3, percent: 5 }]), [{ rank: 3, percent: 5 }]);
  assert.deepEqual(ringsOf([]), []);
});
test("fewer rings are wider, and they never touch or leave their square", () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is ${b}`), three = ringSizes(3);
  near(three.width, 1.75);
  three.radii.forEach((r, i) => near(r, [8.1, 5.6, 3.1][i]));
  const widths = [1, 2, 3].map((n) => {
    const { width, radii } = ringSizes(n);
    assert.equal(radii.length, n);
    assert.ok(radii[0] + width / 2 <= 9 && radii.at(-1) - width / 2 >= 2);
    radii.slice(1).forEach((r, i) => assert.ok(radii[i] - r - width >= 0.75 - 1e-9));
    return width;
  });
  assert.ok(widths[0] > widths[1] && widths[1] > widths[2]);
});
// As `limits --json` answers early in a week: the first reading is the last week's, and a model's curve goes on to the reset.
const at = (h) => new Date(Date.parse("2026-01-04T18:00:00Z") + h * 3600000).toISOString();
const drawn = { ...week, percent: 20, resetsAt: at(168), limitWindow: 604800,
  series: [[-0.1, 92], [0.01, 92], [0.3, 0], [24, 12], [60, 20]].map(([h, percent]) => ({ t: at(h), percent })),
  modelSeries: [["Small", 5], ["Big", 15]].map(([displayName, tip]) => ({ displayName, color: { red: 1, green: 1, blue: 1 }, points: [[0, 0], [30, tip / 2], [64, tip], [168, tip]].map(([h, percent]) => ({ t: at(h), percent })) })),
  stretches: [{ start: at(-1), end: at(2), exhausted: false }, { start: at(150), end: at(168), exhausted: true }],
  forecast: { projectedAtReset: 90, curve: [{ t: at(60), percent: 20 }, { t: at(168), percent: 90 }] } };
test("a chart holds its own window only", () => {
  const { chart } = meter(drawn);
  assert.deepEqual(chart.line.map(([, p]) => p), [0, 12, 20]);
  assert.deepEqual(chart.models.map((m) => [m.name, m.points.at(-1)]), [["Big", [Date.parse(at(60)), 15]], ["Small", [Date.parse(at(60)), 5]]]);
  assert.deepEqual(chart.worked, [[Date.parse(at(0)), Date.parse(at(2))]]);
  assert.equal(chart.runsOut, null);
  assert.equal(meter({ ...drawn, forecast: { ...drawn.forecast, exhaustsAt: at(120) } }).chart.runsOut, Date.parse(at(120)));
});
test("how much of a limit's time has passed, only while it runs", () => {
  const passed = (more) => meter({ ...drawn, ...more }).passed;
  assert.equal(passed().toFixed(3), (66 / 168).toFixed(3));
  assert.deepEqual([passed({ resetsAt: undefined }), passed({ limitWindow: undefined }), passed({ resetsAt: at(1) })], [null, null, null]);
});
test("no curves that say nothing about percent, and no chart without readings", () => {
  const still = drawn.series.map((p, i) => (i < 2 ? p : { ...p, percent: 0 }));
  assert.deepEqual(meter({ ...drawn, percent: 0, series: still }).chart.models, []);
  assert.equal(meter({ ...drawn, series: drawn.series.slice(0, 3) }).chart, null);
  assert.equal(meter({ ...drawn, resetsAt: undefined }).chart, null);
  assert.equal(meter(week).chart, null);
});
test("an old reading's chart has no forecast", () => {
  const { chart } = meter(drawn, { ...status, asOfCaption: "as of Mon 10:00" });
  assert.deepEqual([chart.forecast, chart.runsOut, chart.projected], [[], null, null]);
});
test("a place in the chart in words", () => {
  const { chart } = meter(drawn), ms = (h) => Date.parse(at(h));
  assert.match(readingAt(chart, ms(24)).text, /^\w{3} \d\d:\d\d · 12%$/);
  assert.match(readingAt(chart, ms(114)).text, / · about 55%$/);
  assert.equal(readingAt(chart, ms(0.1)).percent, null);
  assert.match(workAt(chart, ms(1)), /^worked .* · 2h 00m$/);
  assert.equal(workAt(chart, ms(50)), null);
  assert.equal(heightAt([[0, 0], [10, 5]], 4), 2);
});
test("hours, days or dates under a chart, a handful of them", () => {
  const from = new Date(2026, 0, 4, 20).getTime(), names = (hours) => ticksOf(from, from + hours * 3600000).map(([, name]) => name);
  assert.deepEqual(names(5), ["21:00", "22:00", "23:00", "00:00"]);
  assert.deepEqual(names(24), ["00:00", "06:00", "12:00", "18:00"]);
  assert.deepEqual(names(168), ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
  assert.deepEqual(names(720), ["Jan 5", "Jan 10", "Jan 15", "Jan 20", "Jan 25", "Jan 30"]);
});
test("an old reading is grey, says so and forecasts nothing", () => {
  for (const s of [{ ...status, asOfCaption: "as of Mon 10:00" }, { ...status, fetchedAt: "2026-01-05T10:00:00Z" }]) {
    const m = meter(week, s);
    assert.ok(m.grey);
    assert.equal(m.risk, null);
    assert.equal(m.forecast, null);
    assert.match(m.caption, /as of Mon/);
  }
});
test("an account's error is kept with its limits", () => {
  const a = accountView(account, { ...status, error: { text: "Signed out" } }, null, now);
  assert.deepEqual(a.error, { text: "Signed out", hint: null });
  assert.deepEqual(a.meters, []);
});
test("what to do when there's no answer", () => {
  assert.match(problemOf(null).command, /^brew install/);
  assert.match(problemOf(13).command, /daemon install/);
  assert.equal(problemOf(19, "[agent-usage] unknown noun\n").text, "Agent Usage: unknown noun");
});
test("risk colors are darker as text on light", () => {
  assert.equal(textColor({ red: 1, green: 0.5, blue: 0 }, false), "#ff8000");
  assert.equal(textColor({ red: 1, green: 0.5, blue: 0 }, true), "#9e4f00");
});
test("placed at the end of the status bar, once", () => {
  const status = { id: "status", type: "block", content: { mod: "bar" }, size: { px: 28 } };
  const root = { id: "root", type: "row", children: [{ id: "work", type: "column", children: [{ id: "main", type: "block" }, status] }] };
  assert.equal(place(root), null);
  const bar = root.children[0].children[1];
  assert.deepEqual([bar.type, bar.size.px, bar.children.map((c) => c.id)], ["row", 28, ["status", "agent-usage"]]);
  assert.equal(placeOf(root).parent, bar);
  assert.equal(place(root), "it's there already");
});
test("without a status bar it gets one", () => {
  const root = { id: "root", type: "row", children: [{ id: "work", type: "column", children: [{ id: "main", type: "block" }] }] };
  assert.equal(place(root), null);
  assert.deepEqual(root.children[0].children.map((c) => [c.id, c.size?.px]), [["main", undefined], ["agent-usage", 28]]);
  assert.throws(() => place({ id: "root", type: "row" }), /by hand/);
});

const view = (more) => accountView(account, { ...status, ...more }, [], now);
const said = (savedResets) => view({ savedResets }).resets.map((r) => [r.name, r.value, r.detail]);
test("an offer shows until it ends, with the sentence it came with", () => {
  const words = { headline: "Twice the usage", text: "Until Sunday.", source: "The provider's words" };
  const offer = { label: "Up to 2x", caption: "Up to 2x usage", startsAt: at(0), endsAt: at(100), endsCaption: "ends Jan 8, 22:00", words };
  assert.deepEqual(view({ promotions: [offer, { ...offer, endsAt: at(10) }] }).offers.map((o) => [o.name, o.value, o.words]), [["Up to 2x usage", "ends Jan 8, 22:00", words]]);
  // Known only by its sentence: the headline is the name, and the end isn't told.
  const [bare] = view({ promotions: [{ ...offer, label: "", caption: words.headline, endsCaption: "" }] }).offers;
  assert.deepEqual([bare.name, bare.value, bare.words.headline], ["Twice the usage", null, null]);
  assert.deepEqual([view({}).offers, view({}).resets], [[], []]);
});
test("saved resets, and never silence when nobody knows", () => {
  const group = { caption: "2 saved Fable resets", endsAt: at(900), endsCaption: "until Feb 11, 10:00", detail: "Refills your Fable limit." };
  const known = { state: "known", checkedAt: "2026-01-07T11:00:00Z", groups: [group, { ...group, endsAt: at(1) }] };
  assert.deepEqual(said(known), [["2 saved Fable resets", "until Feb 11, 10:00", "Refills your Fable limit."]]);
  assert.equal(said({ ...known, asOfCaption: "as of 09:10" })[0][2], "Refills your Fable limit. As of 09:10.");
  // None is only believed for a day.
  assert.deepEqual(said({ ...known, groups: [] }), []);
  assert.deepEqual(said({ ...known, groups: [], checkedAt: "2026-01-05T11:00:00Z" }), [["Saved resets", "not checked yet", null]]);
  assert.deepEqual(said({ state: "waiting", groups: [], waitCaption: "next check 20:55", nextCheckAt: at(90) }), [["Saved resets", "next check 20:55", null]]);
  assert.deepEqual(said({ state: "waiting", groups: [], waitCaption: "checking…", nextCheckAt: at(1) }), [["Saved resets", "not checked yet", null]]);
  assert.deepEqual(said({ state: "off", groups: [], offBecause: "turnedOff" }), []);
  assert.deepEqual(said({ state: "off", groups: [], offBecause: "notShown", offCaption: "not asked yet: read the notice first" }), [["Saved resets", "not asked yet: read the notice first", null]]);
});
test("resets that can't be checked say why, and what was last known", () => {
  const problem = { cause: "refused", caption: "can't check since Mon 14:10", detail: "Refused.", lastKnown: "Last known: 2." }, cant = { state: "cantCheck", groups: [], problem };
  assert.deepEqual(said(cant), [["Saved resets", "can't check since Mon 14:10", "Refused. You may have one waiting."]]);
  assert.equal(said({ ...cant, groups: [{ endsAt: at(900) }] })[0][2], "Refused. Last known: 2.");
  assert.equal(view({ savedResets: cant }).resets[0].warn, true);
  const [none] = view({ savedResets: { ...cant, problem: { cause: "notListed", caption: "no list", detail: "There is no list." } } }).resets;
  assert.deepEqual([none.detail, none.warn], ["There is no list.", false]);
});
test("what is wrong at the providers whose accounts show, the worst first", () => {
  const incident = (name, impact, more) => ({ name, impact, phase: "investigating", startedAt: "2026-01-07T09:54:00Z", lastMessage: " Looking into it. ", url: "https://example.com/i", ...more });
  const page = { pageName: "Claude", pageURL: "https://example.com", checkedAt: "2026-01-07T11:58:00Z", okAt: "2026-01-07T11:58:00Z", stale: false, incidents: [incident("Slow", "minor"), incident("Down", "critical")],
    maintenances: [{ name: "Upkeep", phase: "in_progress" }, { name: "Later", phase: "scheduled" }] };
  const issues = (more, providers = ["claude"]) => issuesOf([{ id: "claude", serviceStatus: { ...page, ...more } }, { id: "codex" }], providers, now);
  assert.deepEqual(issues().map((i) => [i.title, i.phase, i.text, i.message]), [["Claude: Down", "Investigating", "critical · for 2h 06m", "Looking into it."], ["Claude: Slow", "Investigating", "minor · for 2h 06m", "Looking into it."], ["Claude: Upkeep", "Maintenance", "", null]]);
  assert.equal(issues()[2].impact, null);
  assert.deepEqual([issues({}, ["codex"]), issues({ incidents: [], maintenances: [] }), issuesOf(null, ["claude"], now)], [[], [], []]);
  // A page that couldn't be read for a while: the last it said, and when.
  const [old] = issues({ okAt: "2026-01-07T09:00:00Z" });
  assert.equal(old.old, true);
  assert.match(old.text, / · as of \d\d:00$/);
  // Only a link that is one, and a long message is cut between words.
  assert.equal(issues({ incidents: [incident("x", "minor", { url: "file:///etc" })] })[0].url, "https://example.com");
  assert.match(issues({ incidents: [incident("x", "minor", { lastMessage: "word ".repeat(60) })] })[0].message, /word…$/);
});
test("tokens and amounts are written as in the menu bar's panel", () => {
  assert.deepEqual([0, 999, 1000, 12345, 123456, 4e6, 2.35e9].map(tokens), ["0", "999", "1K", "12.3K", "123K", "4M", "2.4B"]);
  assert.deepEqual([null, 0, 0.004, 0.2, 99.5, 100.4, 5400, 1234567].map(money), ["—", "$0.00", "<$0.01", "$0.20", "$99.50", "$100", "$5,400", "$1,234,567"]);
});
const used = (name, cost, tally = { input: 1, cacheCreation: 2, cacheCreation1h: 2, cacheRead: 30, output: 4 }) => ({ id: name, displayName: name, color: { red: 1, green: 1, blue: 1 }, cost, tally });
const spend = (counted, generatedAt = "2026-01-07T11:59:00Z") => accountView(account, { ...status, generatedAt }, [], now, counted).spend;
test("a period is the sum of its models, and what has no price isn't free", () => {
  const [today, week] = spend([[used("a", undefined)], [used("a", 1.5), used("b", undefined), used("c", 2)], null]);
  assert.deepEqual([today.id, today.tokens, today.cost, today.unpriced], ["today", 37, null, 1]);
  assert.deepEqual([week.id, week.tokens, week.cost, week.unpriced], ["7d", 111, 3.5, 1]);
  assert.deepEqual([week.models[0].fresh, week.models[0].cached, week.models[0].output], [3, 30, 4]);
});
test("nothing used today is zero, nothing used ever isn't shown", () => {
  const [today, week] = spend([[], [used("a", 1)], null]);
  assert.deepEqual([today.tokens, today.cost, week.cost], [0, 0, 1]);
  assert.deepEqual([spend([[], [], []]), spend([null, null, null]), spend(undefined)], [[], [], []]);
});
test("an engine that stopped yesterday knows nothing about today", () => {
  const all = [[used("a", 1)], [used("a", 1)], [used("a", 1)]];
  assert.deepEqual(spend(all).map((p) => [p.id, p.grey]), [["today", false], ["7d", false], ["30d", false]]);
  assert.deepEqual(spend(all, "2026-01-06T09:00:00Z").map((p) => [p.id, p.grey]), [["7d", true], ["30d", true]]);
});
test("the glass takes the theme's colors, and text on it stays readable", () => {
  assert.equal(mixed("#000000", "#ffffff", 0.5), "#808080");
  assert.equal(mixed("red", "#ffffff", 0.5), "red");
  const light = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const [t, isLight] of [[{ popover: "#0f0f0f", foreground: "#ffffff", blocked: "#cc0000" }, false], [{ popover: "#ffffff", foreground: "#1c1c21", blocked: "#c93a3a" }, true]]) {
    const g = glassOf(t, isLight), on = (hex) => contrast(mixed(g.popover, t.foreground, parseInt(hex.slice(7), 16) / 255), g.popover);
    assert.ok(contrast(t.foreground, g.popover) > 12);
    assert.ok(on(g.muted) > 4.5, `muted ${on(g.muted)}`);
    assert.ok(on(g.dim) > 3, `dim ${on(g.dim)}`);
    assert.ok(contrast(g.blocked, g.popover) > 3, `blocked ${contrast(g.blocked, g.popover)}`);
  }
});
test("a chart stands level with its limit, whatever the zoom", () => {
  assert.deepEqual(besideOf({ y: 380, height: 57 }, { y: 80, height: 840 }, 1), { top: 290, height: 840 });
  assert.deepEqual(besideOf({ y: 760, height: 114 }, { y: 160, height: 1680 }, 2), { top: 290, height: 840 });
  assert.equal(besideOf({ y: 84, height: 57 }, { y: 80, height: 300 }, 1).top, 0);
  assert.equal(besideOf(false, { y: 80, height: 300 }, 1), null);
});
