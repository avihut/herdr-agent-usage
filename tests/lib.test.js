import assert from "node:assert/strict";
import { test } from "node:test";
import { HEAD, METER, PAD, PROBLEM, accountView, accountsOf, blockOf, heightOf, problemOf, textColor } from "../mods/agent-usage/lib.js";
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
test("the line says when it runs out, the tooltip also what that would cost", () => {
  const m = meter(week);
  assert.equal(m.caption, "resets Sun 20:00");
  assert.equal(m.runsOut, "runs out Sat 14:00");
  assert.match(m.tip, /~\$38 extra/);
});
test("no reading isn't zero", () => {
  const m = meter({ ...week, percent: undefined, forecast: null });
  assert.equal(m.percent, null);
  assert.match(m.tip, /no reading/);
});
test("an old reading is grey, says so and forecasts nothing", () => {
  for (const s of [{ ...status, asOfCaption: "as of Mon 10:00" }, { ...status, fetchedAt: "2026-01-05T10:00:00Z" }]) {
    const m = meter(week, s);
    assert.ok(m.grey);
    assert.equal(m.risk, null);
    assert.equal(m.runsOut, null);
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
test("room for exactly what is shown", () => {
  const a = accountView(account, status, [week, week], now);
  assert.equal(heightOf({ accounts: [a] }), HEAD + PAD + 2 * METER);
  assert.equal(heightOf({ accounts: [a], folded: true }), HEAD);
  assert.equal(heightOf({ accounts: [a], problem: {} }), HEAD + PROBLEM);
});
test("risk colors are darker as text on light", () => {
  assert.equal(textColor({ red: 1, green: 0.5, blue: 0 }, false), "#ff8000");
  assert.equal(textColor({ red: 1, green: 0.5, blue: 0 }, true), "#9e4f00");
});
test("placed under the lists and above the footer, once", () => {
  const root = { id: "root", type: "row", children: [{ id: "sidebar", type: "column", children: [{ id: "lists", type: "column" }, { id: "foot", type: "block", size: { px: 32 } }] }] };
  assert.equal(place(root), null);
  assert.deepEqual(root.children[0].children.map((c) => c.id), ["lists", "agent-usage", "foot"]);
  assert.equal(blockOf(root).id, "agent-usage");
  assert.equal(place(root), "it's there already");
  assert.throws(() => place({ id: "root", type: "row" }), /by hand/);
});
