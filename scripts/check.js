// Loads the mod in Herdr's checker, then draws every state there. The checker alone sees only the first frame, "loading".
import { execFile } from "node:child_process";
import { mkdtempSync, rmSync, cpSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { stage } from "./stage.js";

// `alone` checks what is in the folder one by one, for a frame of several that Herdr stopped because the computer is busy.
const check = (folder, what, alone) => new Promise((done) => execFile("herdr-app", ["check", folder], (error, stdout, stderr) => {
  if (error && alone && /^interrupted$/m.test(stdout + stderr)) return done(alone());
  if (error) { console.error(`${what}: ${(stderr || stdout || error.message).trim()}`); process.exitCode = 1; } else console.log(`${what}: ok`);
  done();
}));
const temp = mkdtempSync(join(tmpdir(), "herdr-agent-usage-"));
try {
  writeFileSync(join(temp, "package.json"), '{ "type": "module" }');
  for (const f of ["states.js", "now.js"]) cpSync(join(import.meta.dirname, f), join(temp, f));
  cpSync(resolve(import.meta.dirname, "../mods/agent-usage/lib.js"), join(temp, "lib.js"));
  const { states } = await import(pathToFileURL(join(temp, "states.js"))), names = Object.keys(states), runs = [[resolve(import.meta.dirname, "../mods/agent-usage"), "agent-usage"]];
  // Herdr stops a frame that takes long, so a frame has only a few of them, and a single chart.
  const groups = names.filter((n) => states[n].shown).map((n) => [n]), rest = names.filter((n) => !states[n].shown);
  while (rest.length) groups.push(rest.splice(0, 5));
  for (const theme of ["dark", "light"]) for (const [i, some] of groups.entries()) {
    // On light only the colors differ, which a few of them show.
    if (theme === "light" && states[some[0]].shown && !["chart", "chartOld", "spendToday"].includes(some[0])) continue;
    const run = (to, some, alone) => { stage(to, some, { light: theme === "light" }); return [to, `${theme}: ${some.join(", ")}`, alone]; }, to = join(temp, `${theme}-${i}`);
    runs.push(run(to, some, some.length > 1 && (async () => { for (const n of some) await check(...run(`${to}-${n}`, [n])); })));
  }
  // Two at a time: more hold each other up.
  await Promise.all([1, 2].map(async () => { while (runs.length) await check(...runs.shift()); }));
} finally { rmSync(temp, { recursive: true, force: true }); }
