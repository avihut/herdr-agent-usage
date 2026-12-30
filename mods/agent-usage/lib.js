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

// One account ready to draw, from its `status --json` and `limits --json`, and what `models --json` counted in each of PERIODS. The
// words and the colors of a risk are the engine's own, so that the item says what the menu bar says.
export function accountView(account, status, limits, now, counted = []) {
  const read = Date.parse(status.fetchedAt ?? ""), stopped = read > 0 && now - read > OLD;
  const old = status.asOfCaption ?? (stopped ? `as of ${stamp(read, now)}` : null);
  const error = status.error ? { text: status.error.text, hint: status.error.hint ?? null } : null;
  return {
    id: account.id, label: account.label, agent: status.agentName, provider: status.providerID, glyph: status.glyph, accent: status.accent, fill: status.systemAccent ?? status.accent,
    offers: offersOf(status.promotions, now), resets: resetsOf(status.savedResets, now),
    updated: read > 0 ? stamp(read, now) : null, error, meters: (limits ?? []).map((m) => meterView(m, old, status.stale, now)),
    spend: spendOf(counted, Date.parse(status.generatedAt ?? ""), now),
  };
}

function meterView(m, old, stale, now) {
  const percent = m.percent ?? null, f = old ? null : m.forecast, risk = old ? null : m.risk ?? null;
  // Why a bar has a risk's color although it won't run out.
  const near = risk && f?.projectedAtReset != null && percent < 100 ? `about ${f.projectedAtReset}% by then` : null;
  return {
    id: m.id, rank: m.rank, tag: m.tag, label: m.label, percent, grey: Boolean(old || stale), risk, level: m.level,
    caption: [m.resetCaption, old].filter(Boolean).join(" · "), forecast: f?.caption ?? near,
    passed: passedOf(m, now), chart: chartOf(m, f),
  };
}

const HOUR = 3600000, DAY = 24 * HOUR;
const over = (end, now) => Date.parse(end ?? "") <= now;

// The provider's offers that run now, like "Up to 2x usage", each with its end and the provider's own sentence about it if it has
// one. An offer known only by its sentence has the headline as its name, so that isn't said twice.
function offersOf(promotions, now) {
  return (promotions ?? []).filter((p) => !over(p.endsAt, now)).map((p) => ({
    id: `${p.caption} ${p.startsAt}`, name: p.caption, value: p.endsCaption || null,
    words: p.words ? { headline: p.label ? p.words.headline : null, text: p.words.text ?? null, source: p.words.source } : null,
  }));
}

// What is wrong at the providers right now, from `agent-usage harnesses --json`, which has each one's public status page: the worst
// first, and maintenance that has begun last. `providers` are the ones whose accounts show.
const IMPACT = { critical: { red: 1, green: 0.27, blue: 0.23 }, major: { red: 1, green: 0.58, blue: 0 }, minor: { red: 1, green: 0.8, blue: 0 } }, WORST = Object.keys(IMPACT);
const words = (s) => s && `${s[0].toUpperCase()}${s.slice(1).replaceAll("_", " ")}`;
const lasting = (ms) => { const m = Math.max(1, Math.round(ms / 60000)), h = Math.floor(m / 60); return h >= 48 ? `${Math.floor(h / 24)} days` : h ? `${h}h ${two(m % 60)}m` : `${m}m`; };
const cut = (s, most) => (s.length <= most ? s : `${s.slice(0, most).replace(/\s+\S*$/, "")}…`);
export function issuesOf(harnesses, providers, now) {
  return (harnesses ?? []).filter((h) => h.serviceStatus && providers.includes(h.id)).flatMap(({ id, serviceStatus: page }) => {
    // The page is read every few minutes, so one from longer ago can be wrong by now.
    const read = Date.parse(page.okAt ?? page.checkedAt), old = page.stale || now - read > HOUR / 2 ? `as of ${stamp(read, now)}` : null;
    const issue = (i, more) => ({ provider: id, title: `${page.pageName}: ${i.name}`, old: Boolean(old), url: [i.url, page.pageURL].find((u) => u?.startsWith("https://")) ?? null, ...more });
    return [
      ...(page.incidents ?? []).map((i) => issue(i, {
        impact: IMPACT[i.impact] ?? null, phase: words(i.phase), rank: WORST.includes(i.impact) ? WORST.indexOf(i.impact) : WORST.length,
        text: [WORST.includes(i.impact) && i.impact, `for ${lasting(now - Date.parse(i.startedAt))}`, old].filter(Boolean).join(" · "), message: i.lastMessage ? cut(i.lastMessage.trim(), 160) : null,
      })),
      ...(page.maintenances ?? []).filter((m) => m.phase === "in_progress" || m.phase === "verifying").map((m) => issue(m, {
        impact: null, phase: "Maintenance", rank: WORST.length + 1, text: [m.windowEnd && !over(m.windowEnd, now) && `until ${stamp(Date.parse(m.windowEnd), now)}`, old].filter(Boolean).join(" · "), message: null,
      })),
    ];
  }).sort((a, b) => a.rank - b.rank);
}

// The resets the account has saved, or why nobody can say. No line at all only for a clear "none", and when a person turned the
// question off: a blank reads as "none".
function resetsOf(saved, now) {
  if (!saved) return [];
  const line = (value, more) => [{ name: "Saved resets", value, detail: null, unsure: true, warn: false, ...more }];
  if (saved.offBecause === "notShown") return line(saved.offCaption ?? "not asked yet");
  const groups = (saved.groups ?? []).filter((g) => !over(g.endsAt, now)), sentence = (s) => s && `${s[0].toUpperCase()}${s.slice(1)}.`;
  if (saved.state === "waiting") return line(over(saved.nextCheckAt, now) ? "not checked yet" : saved.waitCaption ?? "not checked yet");
  if (saved.state === "cantCheck") {
    const { caption, detail, cause, lastKnown } = saved.problem ?? {}, none = cause === "notListed";
    return line(caption ?? "can't check", { warn: !none, detail: [detail, groups.length ? lastKnown : none ? null : "You may have one waiting."].filter(Boolean).join(" ") || null });
  }
  if (saved.state !== "known") return [];
  if (!groups.length) return Math.abs(now - Date.parse(saved.checkedAt ?? "")) < DAY ? [] : line("not checked yet");
  return groups.map((g) => ({ name: g.caption, value: g.endsCaption ?? null, detail: [g.detail, sentence(saved.asOfCaption)].filter(Boolean).join(" ") || null, unsure: false, warn: false }));
}

// A number of tokens and an amount, written as Agent Usage writes them.
export function tokens(n) {
  const [by, unit] = n < 1e3 ? [1, ""] : n < 1e6 ? [1e3, "K"] : n < 1e9 ? [1e6, "M"] : [1e9, "B"], v = n / by;
  return `${unit ? v.toFixed(v >= 100 ? 0 : 1).replace(/\.0$/, "") : n}${unit}`;
}
export function money(n) {
  if (n === null) return "—";
  if (n > 0 && n < 0.01) return "<$0.01";
  // By hand, since `toLocaleString` ignores the number of digits in Herdr.
  return `$${n >= 100 ? n.toFixed(0).replace(/\B(?=(\d{3})+$)/g, ",") : n.toFixed(2)}`;
}

// What an account used in tokens on this computer, and what that would cost at the API's list prices, by period and model. A period
// that couldn't be read (null) is left out, and an account that never counted a token has none. A model without a list price has no
// cost, which isn't zero. `written` is when the engine last counted: its today is over when that was yesterday.
export const PERIODS = [{ id: "today", name: "Today", range: [] }, { id: "7d", name: "7 days", range: ["--range", "7d"] }, { id: "30d", name: "30 days", range: ["--range", "30d"] }];
function spendOf(counted, written, now) {
  const sum = (list) => list.reduce((a, b) => a + b, 0);
  const periods = PERIODS.map(({ id, name }, i) => counted[i] && {
    id, name, models: counted[i].map((m) => {
      const { input = 0, cacheCreation = 0, cacheRead = 0, output = 0 } = m.tally ?? {};
      return { name: m.displayName ?? m.id, color: m.color, fresh: input + cacheCreation, cached: cacheRead, output, cost: m.cost ?? null };
    }),
  }).filter(Boolean).map((p) => {
    const costs = p.models.map((m) => m.cost).filter((c) => c !== null);
    return { ...p, grey: now - written > OLD, tokens: sum(p.models.flatMap((m) => [m.fresh, m.cached, m.output])), cost: costs.length || !p.models.length ? sum(costs) : null, unpriced: p.models.length - costs.length };
  });
  if (!periods.some((p) => p.tokens)) return [];
  return periods.filter((p) => p.id !== "today" || !(written > 0) || new Date(written).toDateString() === new Date(now).toDateString());
}
const pointsOf = (list) => (list ?? []).map((p) => [Date.parse(p.t), p.percent]);

// When the limit's current window began and when it resets, or null when there is none, as before a session's first message.
function windowOf(m) {
  const end = Date.parse(m.resetsAt ?? ""), start = end - (m.limitWindow ?? 0) * 1000;
  return end > start ? [start, end] : null;
}

// How much of that time has passed, from 0 to 1.
function passedOf(m, now) {
  const [start, end] = windowOf(m) ?? [];
  return now >= start && now < end ? (now - start) / (end - start) : null;
}

// The limit's current window as a chart, in milliseconds and percent, or null when there is too little to draw. `f` is the
// forecast, null for an old reading.
function chartOf(m, f) {
  const [start, end] = windowOf(m) ?? [];
  if (!end) return null;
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

// The limits as rings, from the outside in: the one on everything, the session's, and one model's. A limit that isn't there, or has
// no reading, leaves its room to the others.
export function ringsOf(meters) {
  const known = meters.filter((m) => m.percent !== null);
  if (meters.length === 1) return known;
  return [1, 0, 2].flatMap((rank) => known.filter((m) => m.rank === rank).sort((a, b) => b.percent - a.percent).slice(0, 1));
}

// How wide `count` rings are and how far out each one runs, in an 18px square. They share the room between its edge and a small
// hole, so the fewer there are the wider they get, up to a lone one that would look like a disc.
export const RING_SIZE = 18;
export function ringSizes(count) {
  const edge = 8.975, hole = 2.225, gap = count > 2 ? 0.75 : 1;
  const width = Math.min(4, (edge - hole - gap * (count - 1)) / count);
  return { width, radii: Array.from({ length: count }, (_, i) => edge - width / 2 - i * (width + gap)) };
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

// A theme's colors on tinted glass. The glass is the popover's color with some of the text's in it, dense enough to read on without
// a blur, which a mod can't have. What lies on it is the text's color, thinner or denser, so it takes on what is below.
const parts = (hex) => (/^#[0-9a-f]{6}/i.test(hex) ? [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) : null);
const hexOf = (rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
export const thin = (hex, by) => (parts(hex) ? `${hex.slice(0, 7)}${Math.round(by * 255).toString(16).padStart(2, "0")}` : hex);
export function mixed(a, b, by) {
  const [from, to] = [parts(a), parts(b)];
  return from && to ? hexOf(from.map((v, i) => v + (to[i] - v) * by)) : a;
}
export function glassOf(t, light) {
  const ink = t.foreground;
  return {
    ...t, popover: thin(mixed(t.popover, ink, light ? 0.03 : 0.13), 0.97), border: thin(ink, light ? 0.12 : 0.14), hover: thin(ink, light ? 0.07 : 0.09), input: thin(ink, light ? 0.14 : 0.17),
    muted: thin(ink, 0.68), dim: thin(ink, 0.5), blocked: light ? t.blocked : mixed(t.blocked, ink, 0.25),
    // Light falls on it from above: on the edge at the top, less at the bottom, and a little on the upper part of the face.
    edge: light ? ["#ffffffff", "#ffffff66"] : ["#ffffff73", "#ffffff38"], sheen: light ? "#ffffff80" : "#ffffff12",
  };
}
