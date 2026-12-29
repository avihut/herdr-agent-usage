// Makes a copy of the mod that draws given states with made-up data, instead of asking the real command.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export function stage(to, names, { light = false } = {}) {
  const mod = join(import.meta.dirname, "../mods/agent-usage");
  mkdirSync(to, { recursive: true });
  cpSync(join(mod, "mod.json"), join(to, "mod.json"));
  for (const f of ["lib.js", "chevron-up.svg", "chevron-down.svg"]) cpSync(join(mod, f), join(to, f));
  cpSync(join(import.meta.dirname, "states.js"), join(to, "states.js"));
  writeFileSync(join(to, "panel.js"), readFileSync(join(mod, "main.js"), "utf8").replace('from "herdr"', 'from "./host.js"'));
  writeFileSync(join(to, "host.js"), `import { theme as real } from "herdr";
const LIGHT = { chrome: "#f4f4f5", border: "#dcdce0", dim: "#8b8b94", muted: "#62626b", foreground: "#1c1c21", hover: "#e6e6ea", input: "#d5d5db", blocked: "#c93a3a", working: "#a86a00" };
export const theme = () => (${light} ? LIGHT : real());
export const exec = () => new Promise(() => {}), nextCommand = () => new Promise(() => {});
export const layout = () => null, run = () => {}, window = () => null, settings = () => ({ dark: ${!light} });`);
  writeFileSync(join(to, "main.js"), `import { View, div } from "gpui-kit";
import { h_flex } from "gpui-base";
import Panel from "./panel.js";
import { heightOf } from "./lib.js";
import { states } from "./states.js";
export default class States extends Panel {
  render(cx) {
    return h_flex().items_start().flex_wrap().gap(12).p(12).children(${JSON.stringify(names)}.map((name) => {
      const s = { folded: false, width: 268, copied: false, ...states[name] };
      Object.assign(this, s);
      return div().id(name).w(s.width).h(heightOf(this)).child(super.render(cx));
    }));
  }
}`);
}
