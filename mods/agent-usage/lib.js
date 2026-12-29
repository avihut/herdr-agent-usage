// What the item decides, apart from how it's drawn. It imports nothing, so Node can test it.

// The accounts that are switched on, from `agent-usage accounts --raw`: tab-separated, with a header line. An agent that hasn't
// run for a long time ("dormant") is left out, as in the menu bar.
export function accountsOf(tsv) {
  const [head, ...rows] = tsv.split("\n").filter(Boolean).map((l) => l.split("\t"));
  if (!head) return [];
  const at = (row, name) => row[head.indexOf(name)] ?? "";
  return rows.map((r) => ({ id: at(r, "id"), label: at(r, "label"), state: at(r, "state") }))
    .filter((a) => a.id && a.state !== "disabled" && a.state !== "dormant");
}

// The engine reads the limits at least once an hour, so a reading older than this means that it stopped.
const OLD = 90 * 60000;
const two = (n) => String(n).padStart(2, "0");
const stamp = (ms, now) => {
  const d = new Date(ms), time = `${two(d.getHours())}:${two(d.getMinutes())}`;
  return d.toDateString() === new Date(now).toDateString() ? time : `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()]} ${time}`;
};

// One account ready to draw, from its `status --json` and `limits --json`. The words and the colors of a risk are the engine's
// own, so that the item says what the menu bar says.
export function accountView(account, status, limits, now) {
  const read = Date.parse(status.fetchedAt ?? ""), stopped = read > 0 && now - read > OLD;
  const old = status.asOfCaption ?? (stopped ? `as of ${stamp(read, now)}` : null);
  const error = status.error ? { text: status.error.text, hint: status.error.hint ?? null } : null;
  return {
    id: account.id, label: account.label, agent: status.agentName, glyph: status.glyph, accent: status.accent, fill: status.systemAccent ?? status.accent,
    updated: read > 0 ? stamp(read, now) : null, error, meters: (limits ?? []).map((m) => meterView(m, old, status.stale)),
  };
}

function meterView(m, old, stale) {
  const percent = m.percent ?? null, f = old ? null : m.forecast, risk = old ? null : m.risk ?? null;
  // Why a bar has a risk's color although it won't run out.
  const near = risk && f?.projectedAtReset != null && percent < 100 ? `about ${f.projectedAtReset}% by then` : null;
  return {
    tag: m.tag, label: m.label, percent, grey: Boolean(old || stale), risk, level: m.level,
    caption: [m.resetCaption, old].filter(Boolean).join(" · "), forecast: f?.caption ?? near,
  };
}

// Why there is nothing to show, and the command that helps. `code` is the exit code, null when the program didn't start.
export function problemOf(code, stderr = "") {
  if (code === null) return { text: "Agent Usage isn't installed.", command: "brew install avihut/tap/agent-usage" };
  if (code === 13) return { text: "Agent Usage's engine isn't running.", command: "agent-usage daemon install" };
  const said = stderr.split("\n").find(Boolean)?.replace(/^\[[^\]]*\]\s*/, "");
  return { text: said ? `Agent Usage: ${said}` : `Agent Usage stopped with code ${code}.`, command: null };
}

export const color = (c, by = 1) => "#" + [c.red, c.green, c.blue].map((v) => Math.round(Math.max(0, Math.min(1, v * by)) * 255).toString(16).padStart(2, "0")).join("");
// The engine's risk colors are made for a dark background. As text on a light one they need to be darker.
export const textColor = (c, light) => color(c, light ? 0.62 : 1);

// The block that holds this mod and what it is in, wherever a layout puts it and whatever its id is.
export function placeOf(node, parent = null) {
  if (node?.content?.mod === "agent-usage") return { block: node, parent };
  for (const child of node?.children ?? []) {
    const found = placeOf(child, node);
    if (found) return found;
  }
  return null;
}
