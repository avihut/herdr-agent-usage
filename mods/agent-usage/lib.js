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
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const clock = (ms) => { const d = new Date(ms); return `${two(d.getHours())}:${two(d.getMinutes())}`; };
const stamp = (ms, now) => (new Date(ms).toDateString() === new Date(now).toDateString() ? clock(ms) : `${DAYS[new Date(ms).getDay()]} ${clock(ms)}`);

// One account ready to draw, from its `status --json` and `limits --json`. The words and the colors of a risk are the engine's
// own, so that the item says what the menu bar says.
export function accountView(account, status, limits, now) {
  const read = Date.parse(status.fetchedAt ?? ""), stopped = read > 0 && now - read > OLD;
  const old = status.asOfCaption ?? (stopped ? `as of ${stamp(read, now)}` : null);
  const error = status.error ? { text: status.error.text, hint: status.error.hint ?? null } : null;
  return {
    id: account.id, label: account.label, agent: status.agentName, provider: status.providerID, glyph: status.glyph, accent: status.accent, fill: status.systemAccent ?? status.accent,
    updated: read > 0 ? stamp(read, now) : null, error, meters: (limits ?? []).map((m) => meterView(m, old, status.stale)),
  };
}

function meterView(m, old, stale) {
  const percent = m.percent ?? null, f = old ? null : m.forecast, risk = old ? null : m.risk ?? null;
  // Why a bar has a risk's color although it won't run out.
  const near = risk && f?.projectedAtReset != null && percent < 100 ? `about ${f.projectedAtReset}% by then` : null;
  return {
    id: m.id, rank: m.rank, tag: m.tag, label: m.label, percent, grey: Boolean(old || stale), risk, level: m.level,
    caption: [m.resetCaption, old].filter(Boolean).join(" · "), forecast: f?.caption ?? near,
    chart: chartOf(m, f),
  };
}

const HOUR = 3600000, DAY = 24 * HOUR;
const pointsOf = (list) => (list ?? []).map((p) => [Date.parse(p.t), p.percent]);

// The limit's current window as a chart, in milliseconds and percent, or null when there is too little to draw. `f` is the
// forecast, null for an old reading.
function chartOf(m, f) {
  const end = Date.parse(m.resetsAt ?? ""), start = end - (m.limitWindow ?? 0) * 1000;
  if (!(end > start)) return null;
  const line = pointsOf(m.series).filter(([t]) => t >= start && t <= end);
  // The reading that lands on the reset can still be the last window's.
  if (line.length > 1 && line[0][0] - start < 10 * 60000 && line[0][1] > line[1][1]) line.shift();
  if (line.length < 2) return null;
  const last = line.at(-1)[0], rise = line.reduce((sum, [, p], i) => sum + Math.max(0, p - (i ? line[i - 1][1] : 0)), 0);
  // The models' curves go on flat to the reset, so they are cut at the last reading. While the limit itself hasn't moved they are
  // scaled to fill the chart and say nothing about percent, so they are left out.
  const models = rise < 1 ? [] : (m.modelSeries ?? []).filter((s) => s.points?.length).map((s) => {
    const points = pointsOf(s.points), tip = points.at(-1)[1];
    return { name: s.displayName ?? s.model, color: s.color, tip, points: [...points.filter(([t]) => t < last), [last, tip]] };
  }).sort((a, b) => b.tip - a.tip);
  return {
    start, end, line, models, forecast: pointsOf(f?.curve).filter(([t]) => t <= end), runsOut: Date.parse(f?.exhaustsAt ?? "") || null, projected: f?.projectedAtReset ?? null,
    worked: (m.stretches ?? []).filter((s) => !s.exhausted).map((s) => [Math.max(start, Date.parse(s.start)), Math.min(end, Date.parse(s.end))]).filter(([a, b]) => b > a),
  };
}

// The height of a line at a time: null before it begins, and its last height after it ends.
export function heightAt(points, t) {
  if (!points.length || t < points[0][0]) return null;
  const i = points.findIndex(([at]) => at > t);
  if (i < 0) return points.at(-1)[1];
  const [[t0, p0], [t1, p1]] = [points[i - 1], points[i]];
  return p0 + (p1 - p0) * (t - t0) / (t1 - t0);
}

// A time in the chart, in words, with its day when the chart has several.
export const timeIn = (chart, t) => (chart.end - chart.start > DAY ? `${DAYS[new Date(t).getDay()]} ` : "") + clock(t);

// What the chart says about a time in it.
export function readingAt(chart, t) {
  const when = timeIn(chart, t), ahead = t > chart.line.at(-1)[0];
  const percent = heightAt(ahead ? chart.forecast : chart.line, t);
  return { percent, text: percent === null ? when : `${when} · ${ahead ? "about " : ""}${Math.round(percent)}%` };
}

// And about a stretch of work, under the chart.
export function workAt(chart, t) {
  const slack = (chart.end - chart.start) / 150, s = chart.worked.find(([a, b]) => t >= a - slack && t <= b + slack);
  if (!s) return null;
  const minutes = Math.max(1, Math.round((s[1] - s[0]) / 60000)), hours = Math.floor(minutes / 60);
  return `worked ${timeIn(chart, s[0])}–${clock(s[1])} · ${hours ? `${hours}h ${two(minutes % 60)}m` : `${minutes}m`}`;
}

// The times to name under the chart: hours, days, or dates.
export function ticksOf(start, end) {
  const span = end - start, out = [], d = new Date(start);
  if (span < 2 * DAY) {
    const step = [1, 2, 3, 6, 12].find((h) => span / (h * HOUR) <= 6) ?? 12;
    d.setMinutes(0, 0, 0);
    for (d.setHours(Math.ceil(d.getHours() / step) * step); d.getTime() < end; d.setHours(d.getHours() + step)) if (d.getTime() > start) out.push([d.getTime(), clock(d)]);
    return out;
  }
  const step = span <= 8 * DAY ? 1 : Math.ceil(span / DAY / 6);
  d.setHours(0, 0, 0, 0);
  for (d.setDate(d.getDate() + 1); d.getTime() < end; d.setDate(d.getDate() + step)) out.push([d.getTime(), step === 1 ? DAYS[d.getDay()] : `${MONTHS[d.getMonth()]} ${d.getDate()}`]);
  return out;
}

// The limits as rings, from the outside in: the one on everything, the session's, and one model's. Each has its own place, so a
// limit that isn't there leaves its place empty. A lone limit is the outer ring.
export function ringsOf(meters) {
  const known = meters.filter((m) => m.percent !== null);
  if (meters.length === 1) return known;
  return [1, 0, 2].map((rank) => known.filter((m) => m.rank === rank).sort((a, b) => b.percent - a.percent)[0] ?? null);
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
