// What the panel decides, apart from how it's drawn. It imports nothing, so Node can test it.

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
// own, so that the panel says what the menu bar says.
export function accountView(account, status, limits, now) {
  const read = Date.parse(status.fetchedAt ?? ""), stopped = read > 0 && now - read > OLD;
  const old = status.asOfCaption ?? (stopped ? `as of ${stamp(read, now)}` : null);
  const error = status.error ? { text: status.error.text, hint: status.error.hint ?? null } : null;
  return {
    id: account.id, label: account.label, agent: status.agentName, glyph: status.glyph, accent: status.accent, fill: status.systemAccent ?? status.accent,
    error, meters: (limits ?? []).map((m) => meterView(m, old, status.stale)),
  };
}

function meterView(m, old, stale) {
  const percent = m.percent ?? null, f = old ? null : m.forecast;
  // The cost of going over fits in the tooltip, not on the line.
  const runsOut = f?.caption?.split(" · ")[0] ?? null;
  const tip = [`${m.label}: ${percent === null ? "no reading" : `${percent}% used`}`];
  if (f?.overshoot && f.caption) tip.push(f.caption);
  else if (runsOut) tip.push(runsOut);
  else if (f?.projectedAtReset != null && percent !== null && percent < 100) tip.push(`about ${f.projectedAtReset}% by the reset at this pace`);
  return {
    tag: m.tag, label: m.label, percent, grey: Boolean(old || stale),
    risk: old ? null : m.risk ?? null, level: m.level,
    caption: [m.resetCaption, old].filter(Boolean).join(" · "), runsOut, tip: tip.join(" · "),
  };
}

// Why there is nothing to show, and the command that helps. `code` is the exit code, null when the program didn't start.
export function problemOf(code, stderr = "") {
  if (code === null) return { text: "Agent Usage isn't installed.", command: "brew install avihut/tap/agent-usage" };
  if (code === 13) return { text: "Agent Usage's engine isn't running.", command: "agent-usage daemon install" };
  const said = stderr.split("\n").find(Boolean)?.replace(/^\[[^\]]*\]\s*/, "");
  return { text: said ? `Agent Usage: ${said}` : `Agent Usage stopped with code ${code}.`, command: null };
}

const hex = (c, by = 1) => "#" + [c.red, c.green, c.blue].map((v) => Math.round(Math.max(0, Math.min(1, v * by)) * 255).toString(16).padStart(2, "0")).join("");
export const color = hex;
// The engine's risk colors are made for a dark background. As text on a light one they need to be darker.
export const textColor = (c, light) => hex(c, light ? 0.62 : 1);

// Heights in px, so the panel can ask for exactly the room it needs.
export const HEAD = 34, METER = 47, ACCOUNT = 24, PROBLEM = 58, LINE = 15, RAIL = 18, PAD = 6;
export function heightOf({ accounts, problem, folded, rail }) {
  if (rail) return PAD * 2 + RAIL * Math.max(1, (accounts ?? []).reduce((n, a) => n + Math.max(1, a.meters.length), 0));
  if (folded) return HEAD;
  if (problem || !accounts?.length) return HEAD + PROBLEM;
  return HEAD + PAD + accounts.reduce((n, a) => n + (accounts.length > 1 ? ACCOUNT : 0) + errorLines(a.error) * LINE + (a.meters.length || a.error ? a.meters.length * METER : LINE + 6), 0);
}
export const errorLines = (e) => (e ? (e.hint ? 2 : 1) + 0.4 : 0);

// The block that holds this mod, wherever a layout puts it and whatever its id is.
export function blockOf(node) {
  if (node?.content?.mod === "agent-usage") return node;
  for (const child of node?.children ?? []) {
    const found = blockOf(child);
    if (found) return found;
  }
  return null;
}
