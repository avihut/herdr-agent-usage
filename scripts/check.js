// Loads the mod in Herdr's checker, then draws every state there. The checker alone sees only the first frame, "loading".
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, cpSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { stage } from "./stage.js";

function check(folder, what) {
  const r = spawnSync("herdr-app", ["check", folder], { encoding: "utf8" });
  if (r.error || r.status !== 0) { console.error(`${what}: ${r.error?.message ?? (r.stderr || r.stdout).trim()}`); process.exitCode = 1; }
  else console.log(`${what}: ok`);
}
check(resolve(import.meta.dirname, "../mods/agent-usage"), "agent-usage");
const temp = mkdtempSync(join(tmpdir(), "herdr-agent-usage-"));
try {
  writeFileSync(join(temp, "package.json"), '{ "type": "module" }');
  for (const f of ["states.js"]) cpSync(join(import.meta.dirname, f), join(temp, f));
  cpSync(resolve(import.meta.dirname, "../mods/agent-usage/lib.js"), join(temp, "lib.js"));
  const { states } = await import(pathToFileURL(join(temp, "states.js")));
  for (const light of [false, true]) {
    const to = join(temp, light ? "light" : "dark");
    stage(to, Object.keys(states), { light });
    check(to, `${Object.keys(states).length} states, ${light ? "light" : "dark"}`);
  }
} finally { rmSync(temp, { recursive: true, force: true }); }
