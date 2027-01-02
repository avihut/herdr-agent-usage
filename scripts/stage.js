// Makes a copy of the mod that draws given states with made-up data, instead of asking the real command. The card is drawn under
// its item, since an open one would cover the others. `at` is where the copy will be in Herdr's folder, for its own picture.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { now } from "./now.js";

export function stage(to, names, { light = false, at = "mods/agent-usage" } = {}) {
  const mod = join(import.meta.dirname, "../mods/agent-usage");
  mkdirSync(to, { recursive: true });
  for (const f of ["mod.json", "lib.js", "draw.js", "glass.js", "pointer.js", "codex.svg"]) cpSync(join(mod, f), join(to, f));
  for (const f of ["states.js", "now.js"]) cpSync(join(import.meta.dirname, f), join(to, f));
  writeFileSync(join(to, "item.js"), readFileSync(join(mod, "item.js"), "utf8").replace('from "herdr"', 'from "./host.js"').replace("now: Date.now()", `now: ${now}`).replace(/^const HERE = .*$/m, `const HERE = ${JSON.stringify(at)};`));
  writeFileSync(join(to, "host.js"), `import { theme as real, settings as real2 } from "herdr";
const LIGHT = { chrome: "#f4f4f5", popover: "#ffffff", border: "#dcdce0", dim: "#8b8b94", muted: "#62626b", foreground: "#1c1c21", hover: "#e6e6ea", input: "#d5d5db", blocked: "#c93a3a", working: "#a86a00" };
export const theme = () => (${light} ? LIGHT : real());
export const exec = () => new Promise(() => {}), window = () => null, settings = () => ({ dark: ${!light}, zoom: real2().zoom });`);
  writeFileSync(join(to, "main.js"), `import { View, div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { Usage } from "./item.js";
import { theme } from "./host.js";
import { states } from "./states.js";
export default class States extends View {
  init(_props, cx) { this.all = ${JSON.stringify(names)}.map((name) => Object.assign(new Usage(cx), { look: "numbers" }, states[name], { name }));
    for (const u of this.all) u.ready();
  }
  render() {
    const t = theme();
    return h_flex().size_full().bg(t.chrome).items_start().flex_wrap().gap(14).p(14).children(this.all.map((u) => {
      const open = u.open, card = open && (u.accounts || u.problem) ? u.cards(t) : null;
      u.open = false;
      const item = u.item();
      u.open = open;
      return v_flex().id(u.name).gap(6).items_end().w(u.shown ? 686 : 340).when(Boolean(card), (el) => el.child(card)).child(item);
    }));
  }
}`);
}
