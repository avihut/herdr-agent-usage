// Puts the panel at the bottom of a personal layout's sidebar: under its lists, above its last block (Settings).
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { blockOf } from "../mods/agent-usage/lib.js";

export function place(root) {
  if (blockOf(root)) return "it's there already";
  const find = (n) => (n.id === "sidebar" && n.type === "column" ? n : (n.children ?? []).map(find).find(Boolean));
  const sidebar = find(root);
  if (!sidebar?.children?.length) throw new Error('it has no column with the id "sidebar". Add the block by hand.');
  const last = sidebar.children.at(-1), foot = last.type === "block" && last.size?.px !== undefined;
  sidebar.children.splice(foot ? -1 : sidebar.children.length, 0, { id: "agent-usage", type: "block", content: { mod: "agent-usage" }, size: { px: 34 } });
  return null;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const name = process.argv[2];
  if (!name || !/^[\w-]+$/.test(name)) { console.error("Say which layout: mise run place <layout>"); process.exit(1); }
  const file = join(process.env.HERDR_APP_HOME ?? join(homedir(), ".config/herdr-app"), "layouts", `${name}.json`);
  try {
    const text = readFileSync(file, "utf8"), root = JSON.parse(text), already = place(root);
    if (already) console.log(`${name}: ${already}`);
    else {
      copyFileSync(file, `${file}.before-agent-usage`);
      writeFileSync(file, JSON.stringify(root, null, 2) + "\n");
      console.log(`${name}: done. The layout as it was is in ${file}.before-agent-usage`);
    }
  } catch (e) { console.error(`${name}: ${e.message}`); process.exit(1); }
}
