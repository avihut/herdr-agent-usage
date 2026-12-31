// How the item, its card and the charts open and close, with a made-up pointer. Nothing is drawn.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

const stub = "data:text/javascript," + encodeURIComponent(`export const div = 0, image = 0, svg = 0, h_flex = 0, v_flex = 0, Popup = 0, PathBuilder = 0, Background = 0, theme = 0, settings = () => ({ zoom: 1 });
export const exec = (_program, args) => globalThis.answer(args), window = () => ({ visible: true });`);
registerHooks({ resolve: (name, context, next) => (["gpui-kit", "gpui-base", "herdr"].includes(name) ? { url: stub, shortCircuit: true } : next(name, context)) });
const saved = new Map();
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) };
let pointer = { x: 500, y: 500 };
globalThis.answer = () => new Promise(() => {});
globalThis.window = { mouse_position: () => pointer, viewport_size: () => ({ width: 1000, height: 1000 }) };
const { Usage } = await import("../mods/agent-usage/item.js");

const BOXES = { item: { x: 900, y: 975, width: 80, height: 20 }, card: { x: 640, y: 700, width: 340, height: 270 }, chart: { x: 290, y: 700, width: 340, height: 270 } };
const ROWS = { S: { x: 650, y: 740, width: 320, height: 50 }, W: { x: 650, y: 800, width: 320, height: 50 } };
function stage() {
  const timers = new Set(), cx = { notify() {}, spawn() {}, timer: { every: (ms, run) => { const timer = { run, ms, cancel: () => timers.delete(timer) }; timers.add(timer); return timer; } } };
  const usage = new Usage(cx);
  const go = (part, limit = null) => {
    const box = limit ? ROWS[limit] : BOXES[part] ?? { x: 100, y: 300, width: 0, height: 0 };
    const to = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    if (limit) usage.row = { limit, box };
    // The last bit of the way, in small steps: a pointer that would leave the window with its next step counts as gone.
    for (const left of [2, 1, 0]) {
      pointer = { x: to.x - left, y: to.y };
      if (BOXES[part]) usage.over(part, { position: pointer, bounds: BOXES[part] }, cx);
    }
  };
  const wait = (ms) => { for (let i = 0; i < Math.floor(ms / 40); i++) for (const t of [...timers]) if (t.ms === 40) t.run(cx); };
  return { usage, go, wait, cx };
}

test("resting on the item opens the card, passing over it doesn't", () => {
  const { usage, go, wait } = stage();
  go("item"); wait(80); go("away"); wait(80);
  assert.equal(usage.open, false);
  go("item"); wait(120);
  assert.equal(usage.open, true);
  go("away"); wait(240);
  assert.equal(usage.open, true);
  wait(40);
  assert.equal(usage.open, false);
});
test("resting on a limit opens its chart, and it stays on the way there and on it", () => {
  const { usage, go, wait } = stage();
  go("item"); wait(120); go("card", "S"); wait(80);
  assert.equal(usage.shown, "S");
  assert.deepEqual(usage.place, { top: 30, height: 270 });
  go("card", "W"); wait(80); go("chart"); wait(500);
  assert.equal(usage.shown, "S");
  go("card", "W"); wait(120);
  assert.equal(usage.shown, "W");
  assert.deepEqual(usage.place, { top: 90, height: 270 });
  go("away"); wait(280);
  assert.deepEqual([usage.open, usage.shown, usage.place], [false, null, null]);
});
test("a pinned card stays when the pointer leaves, without the chart", () => {
  const { usage, go, wait, cx } = stage();
  usage.pin(true, cx);
  go("card", "W"); wait(200);
  assert.equal(usage.shown, "W");
  go("away"); wait(280);
  assert.deepEqual([usage.open, usage.shown], [true, null]);
});
test("numbers or rings, remembered", () => {
  const { usage, cx } = stage();
  assert.equal(usage.look, "numbers");
  usage.flip(cx);
  assert.equal(stage().usage.look, "rings");
  usage.flip(cx);
  assert.equal(stage().usage.look, "numbers");
});
test("tokens that can't be read leave the limits alone, and the last ones stay", async () => {
  const { usage } = stage(), say = (stdout, code = 0) => ({ code, stdout, stderr: "" });
  let models = () => say("unknown flag", 19);
  globalThis.answer = async (args) => ({
    accounts: () => say("id\tstate\tlabel\none\tactive\tA\n"), harnesses: () => say("[]"), status: () => say('{"agentName":"Claude Code","providerID":"claude"}'),
    limits: () => say('[{"id":"W","rank":1,"tag":"W","label":"Weekly","percent":40}]'), models: () => models(args),
  })[args[0]]();
  const read = async () => { await usage.read(); assert.equal(usage.problem, null); assert.equal(usage.accounts[0].meters[0].percent, 40); return usage.accounts[0].spend.map((p) => [p.id, p.tokens]); };
  assert.deepEqual(await read(), []);
  models = () => { throw new Error("timed out"); };
  assert.deepEqual(await read(), []);
  models = (args) => (args.includes("7d") ? say('[{"id":"m","tally":{"output":5}}]') : say("", 20));
  assert.deepEqual(await read(), [["today", 0], ["7d", 5], ["30d", 0]]);
  models = () => say("not json");
  assert.deepEqual(await read(), [["today", 0], ["7d", 5], ["30d", 0]]);
  globalThis.answer = () => new Promise(() => {});
});
