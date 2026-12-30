// What the item paints itself: numbers in path coordinates are the window's own pixels, so they are multiplied by the zoom.
import { Background, div, PathBuilder } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { heightAt, readingAt, RING_SIZE, ringSizes, ticksOf, timeIn, workAt } from "./lib.js";

// One ring for each of `parts` ({ part, ink }), from the outside in. They fill clockwise from the top.
export function Rings(parts, ground, zoom) {
  const track = Background.solid(ground).opacity(0.24), size = RING_SIZE, { width, radii } = ringSizes(parts.length);
  const at = (r, turn) => [size / 2 + r * Math.sin(2 * Math.PI * turn), size / 2 - r * Math.cos(2 * Math.PI * turn)].map((v) => v * zoom);
  const arc = (r, part, ink) => {
    let path = PathBuilder.stroke(width * zoom).move_to(...at(r, 0));
    // An arc can't end where it starts, so more than half a turn is two of them.
    for (const turn of part > 0.5 ? [0.5, part] : [part]) path = path.arc_to(r * zoom, r * zoom, 0, false, true, ...at(r, turn));
    return window.paint_path(path.build(), ink).absolute().inset_0();
  };
  return div().relative().size(size).flex_none().children(parts.flatMap((p, i) => [
    arc(radii[i], 1, track), ...(p.part > 0 ? [arc(radii[i], Math.min(1, Math.max(0.03, p.part)), p.ink)] : [])]));
}

// The light on a pane of tinted glass, over its color and under what is on it: a sheen on the upper part, and an edge that is bright at
// the top and the bottom and fades between them. `size` is the pane's, inside its border.
export function Shine(t, { width, height }, radius, zoom) {
  const at = (x, y) => [x * zoom, y * zoom], r = radius - 1.5, [l, u, w, h] = [0.5, 0.5, width - 0.5, height - 0.5], half = height / 2;
  // Each half goes from one side around its two corners to the other.
  const edge = (path, y, turn, far) => path.move_to(...at(l, half)).line_to(...at(l, y + turn)).arc_to(r * zoom, r * zoom, 0, false, far, ...at(l + r, y))
    .line_to(...at(w - r, y)).arc_to(r * zoom, r * zoom, 0, false, far, ...at(w, y + turn)).line_to(...at(w, half));
  const layer = (path, ...light) => window.paint_path(path.build(), Background.linear_gradient(...light)).absolute().inset_0(), none = "#ffffff00";
  return [
    layer(edge(PathBuilder.fill(), u, r, true).close(), 180, t.sheen, none),
    layer(edge(PathBuilder.stroke(zoom), u, r, true), 180, t.edge[0], none),
    layer(edge(PathBuilder.stroke(zoom), h, -r, false), 0, t.edge[1], none),
  ];
}

// The arrow of something that opens: to the right, or down while it's open.
export function Arrow(open, ink, zoom) {
  const [from, ...rest] = (open ? [[1.5, 3], [4, 5.5], [6.5, 3]] : [[3, 1.5], [5.5, 4], [3, 6.5]]).map((p) => p.map((v) => v * zoom));
  const path = rest.reduce((path, p) => path.line_to(...p), PathBuilder.stroke(1.2 * zoom).move_to(...from));
  return div().relative().size(8).flex_none().child(window.paint_path(path.build(), ink).absolute().inset_0());
}

const PLOT = { width: 276, height: 118, axis: 36, strip: 4 };

const across = (chart, ms) => 100 * (ms - chart.start) / (chart.end - chart.start), down = (p) => 100 - Math.min(100, p);

// A chart's curves. Building them is most of the work and they stay the same until the next reading, so they are kept: the pointer
// redraws the chart at every step. The item asks for them ahead of the first draw, which Herdr stops when it takes long.
const kept = new WeakMap();
export function curvesOf(chart, zoom) {
  if (kept.get(chart)?.zoom === zoom) return kept.get(chart);
  const x = (ms) => `${across(chart, ms)}%`, { line, models, forecast, runsOut } = chart;
  // The whole curve in one call: a call for each point takes many times as long.
  const places = (points) => points.map(([ms, p]) => [x(ms), `${down(p)}%`]), trace = (path, points) => path.add_polygon(places(points), false);
  const curves = {
    zoom,
    grid: [0, 50, 100].reduce((path, p) => path.move_to("0%", `${down(p)}%`).line_to("100%", `${down(p)}%`), PathBuilder.stroke(zoom)).build(),
    area: PathBuilder.fill().add_polygon([...places(line), [x(line.at(-1)[0]), "100%"], [x(line[0][0]), "100%"]], true).build(),
    line: trace(PathBuilder.stroke(2 * zoom), line).build(),
    models: models.map((m) => trace(PathBuilder.stroke(1.25 * zoom), m.points).build()),
    forecast: forecast.length > 1 ? trace(PathBuilder.stroke(1.5 * zoom).dash_array([4 * zoom, 3 * zoom]), forecast).build() : null,
    beyond: runsOut === null ? null : PathBuilder.fill().add_polygon([[x(runsOut), "0%"], ["100%", "0%"], ["100%", "100%"], [x(runsOut), "100%"]], true).build(),
  };
  kept.set(chart, curves);
  return curves;
}

// A limit's current window: how it filled, which models filled it, and where the forecast takes it by the reset. `inks` are its
// colors, `at` is where the pointer is ({ x: 0 to 1, strip }) or null, and `onPoint(at, cx)` hears it move.
export function Chart(t, chart, { inks, at, now, zoom, onPoint }) {
  const { start, end, line, models, forecast, runsOut, projected, worked } = chart, { width, height, axis, strip } = PLOT;
  const x = (ms) => across(chart, ms), y = down, curves = curvesOf(chart, zoom), last = line.at(-1)[0];
  const layer = (path, ink) => window.paint_path(path, ink).absolute().inset_0();
  const rule = (ms, ink) => div().absolute().top(0).bottom(0).left(`${x(ms)}%`).w(1).bg(ink);
  const time = at && start + at.x * (end - start), said = at && !at.strip ? readingAt(chart, time) : null;
  const plot = div().relative().w(width).h(height)
    .child(layer(curves.grid, t.border))
    .when(Boolean(curves.beyond), (el) => el.child(layer(curves.beyond, Background.pattern_slash(t.input, 1, 5))))
    .child(layer(curves.area, Background.solid(inks.line).opacity(0.18)))
    .children(models.map((m, i) => layer(curves.models[i], inks.model(m))))
    .child(layer(curves.line, inks.line))
    .when(Boolean(curves.forecast), (el) => el.child(layer(curves.forecast, inks.forecast)))
    .when(runsOut !== null, (el) => el.child(rule(runsOut, t.blocked)))
    .when(now < end, (el) => el.child(rule(now, t.muted)))
    .when(Boolean(said), (el) => el.child(rule(time, t.foreground)))
    .when(said?.percent != null, (el) => el.child(div().absolute().left(`${x(time)}%`).top(`${y(said.percent)}%`).ml(-3).mt(-3).size(7).rounded(4).border(1).border_color(t.popover).bg(time > last ? inks.forecast : inks.line)));

  // When you worked, under the chart.
  const stretches = div().relative().w(width).h(strip).rounded(2).overflow_hidden()
    .child(div().absolute().top(0).bottom(0).left(0).w(`${Math.min(100, x(now))}%`).bg(t.input))
    .children(worked.map(([a, b]) => div().absolute().top(0).bottom(0).left(`${x(a)}%`).w(`${x(b) - x(a)}%`).min_w(1).bg(inks.line)));

  // A label makes room for the one that says more: the forecast's end, and the time it runs out.
  const goal = runsOut === null && forecast.length > 1 ? projected : null, out = runsOut === null ? null : Math.max(12, Math.min(94, x(runsOut)));
  const percent = (p, ink) => div().absolute().left(6).top(`${y(p)}%`).mt(-7).text_color(ink).child(`${p}%`);
  const label = (left, text, ink) => div().absolute().left(`${left}%`).ml(-30).w(60).text_center().text_color(ink).child(text);
  return v_flex().gap(4).text_size(10).text_color(t.muted)
    .child(h_flex().items_start()
      .child(v_flex().id("agent-usage-plot").flex_none().gap(4)
        .on_mouse_move((e, cx) => onPoint({ x: Math.max(0, Math.min(1, Math.round(width / 2 * (e.position.x - e.bounds.x) / e.bounds.width) / (width / 2))), strip: e.position.y - e.bounds.y > e.bounds.height * (height + 1) / (height + 4 + strip) }, cx))
        .on_hover((on, cx) => { if (!on) onPoint(null, cx); })
        .child(plot).child(stretches))
      .child(div().relative().w(axis).h(height)
        .children([0, 50, 100].filter((p) => goal === null || Math.abs(p - goal) >= 12).map((p) => percent(p, t.muted)))
        .when(goal !== null, (el) => el.child(percent(goal, inks.said)))))
    .child(div().relative().w(width).h(13)
      .children(ticksOf(start, end).filter(([ms]) => x(ms) > 1.5 && x(ms) < 98 && (out === null || Math.abs(x(ms) - out) > 19)).map(([ms, text]) => label(x(ms), text, t.muted)))
      .when(out !== null, (el) => el.child(label(out, timeIn(chart, runsOut), t.blocked))));
}

// What the chart says next to its title: about the place under the pointer, or about now.
export const saying = (chart, at, now) => {
  const time = at && chart.start + at.x * (chart.end - chart.start);
  return !at ? now : at.strip ? workAt(chart, time) ?? now : readingAt(chart, time).text;
};

// Each model's part of the limit, now or under the pointer.
export function Models(t, chart, { inks, at }) {
  const time = at ? chart.start + at.x * (chart.end - chart.start) : chart.end;
  const part = (m) => { const p = heightAt(m.points, time) ?? 0; return p > 0 && p < 0.5 ? "<1%" : `${Math.round(p)}%`; };
  return h_flex().flex_wrap().gap_x(20).gap_y(3).text_size(10.5).text_color(t.muted).children(chart.models.slice(0, 6).map((m) => h_flex().w(144).gap(6).items_center()
    .child(div().size(6).rounded(3).flex_none().bg(inks.model(m))).child(div().flex_1().min_w(0).truncate().child(m.name)).child(div().flex_none().text_color(t.foreground).child(part(m)))));
}
