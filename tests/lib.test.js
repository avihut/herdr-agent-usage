import assert from "node:assert/strict";
import { test } from "node:test";
import { accountView, accountsOf, heightAt, placeOf, problemOf, readingAt, ringsOf, textColor, ticksOf, workAt } from "../mods/agent-usage/lib.js";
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
test("each limit has its own ring, whatever else is there", () => {
  const [s, w, f] = [0, 1, 2].map((rank) => ({ rank, percent: 10 * rank }));
  assert.deepEqual(ringsOf([s, w, f]), [w, s, f]);
  assert.deepEqual(ringsOf([w, f]), [w, null, f]);
  assert.deepEqual(ringsOf([{ ...s, percent: null }, w]), [w, null, null]);
  assert.deepEqual(ringsOf([s]), [s]);
  assert.deepEqual(ringsOf([]), [null, null, null]);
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
