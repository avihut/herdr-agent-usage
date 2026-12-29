// The plan limits of your coding agents as an item for a bar, like Agent Usage's own in the menu bar: ✳ S34 · W59 · F22. Its card
// is the menu bar panel's list of limits, with the chart of the one under the pointer beside it. It only runs the `agent-usage` command, which answers from a file its engine keeps, so
// nothing here signs in or uses the network.
//
// A bar of your own can hold it: `this.usage = new Usage(cx)` in init, and `this.usage.item()` in render.
import { div, image, svg } from "gpui-kit";
import { h_flex, v_flex, Popup } from "gpui-base";
import { exec, settings, theme, window } from "herdr";
import { Chart, Models, Rings, saying } from "./draw.js";
import { accountView, accountsOf, color, problemOf, ringsOf, textColor } from "./lib.js";
import { pointerGone, pointerMoved, within } from "./pointer.js";

const EVERY = 30000, WIDTH = 340, GAP = 6, LOOK = "agent-usage.look";
// The logos Herdr has among its program icons, by Agent Usage's name for the provider. One of a single color takes the provider's.
const LOGOS = { claude: image, codex: image, antigravity: image, gemini: svg };

export class Usage {
  constructor(cx) {
    this.accounts = null; // null until the first answer
    this.problem = null;
    this.open = false; // the card shows
    this.pinned = false; // a click (or the palette) keeps it until the next one
    this.shown = null; // the limit whose chart shows, as "account/limit"
    this.at = null; // where the pointer is in the chart
    this.boxes = {};
    this.look = localStorage.getItem(LOOK) === "rings" ? "rings" : "numbers";
    this.load(cx);
    cx.timer.every(EVERY, (cx) => { if (window()?.visible !== false) this.load(cx); });
  }

  load(cx) {
    if (this.loading) return;
    this.loading = true;
    cx.spawn(async (cx) => {
      try { await this.read(); } finally { this.loading = false; }
      cx.notify();
    });
  }

  async read() {
    const ask = async (...args) => {
      let r;
      try { r = await exec("agent-usage", args, { timeout: 10000 }); }
      catch (e) { throw /timed? ?out/i.test(String(e?.message ?? e)) ? new Error("slow") : problemOf(null); }
      if (r.code !== 0) throw problemOf(r.code, r.stderr);
      return r.stdout;
    };
    try {
      const list = accountsOf(await ask("accounts", "--raw"));
      this.accounts = await Promise.all(list.map(async (a) => {
        const [status, limits] = await Promise.all(["status", "limits"].map((noun) => ask(noun, "--json", "--account", a.id)));
        return accountView(a, JSON.parse(status), JSON.parse(limits), Date.now());
      }));
      this.problem = list.length ? null : { text: "No account is switched on in Agent Usage.", command: null };
    } catch (e) {
      // A slow or garbled answer keeps what was there. The next one is half a minute away.
      if (e instanceof Error) { if (!this.accounts) this.problem = { text: "Agent Usage isn't answering.", command: null }; } else this.problem = e;
    }
  }

  pin(on, cx) {
    this.watch?.cancel();
    this.watch = null;
    this.pinned = this.open = on;
    this.boxes.card = null;
    this.show(null, cx);
  }

  show(limit, cx) {
    this.shown = limit;
    this.at = this.boxes.chart = null;
    cx.notify();
  }

  // How the item looks in the bar: "numbers" or "rings". It's remembered.
  wear(look, cx) {
    this.look = look;
    localStorage.setItem(LOOK, look);
    cx.notify();
  }

  flip(cx) { this.wear(this.look === "rings" ? "numbers" : "rings", cx); }

  // The pointer is on the item, the card or the chart. Resting on the item opens the card, resting on a limit in the card opens its
  // chart, and leaving them all for a moment closes them: time enough to cross the gaps. A limit crossed on the way to the chart
  // doesn't take it over. A pinned card stays, without a chart.
  over(part, e, cx) {
    pointerMoved(e.position);
    this.boxes[part] = e.bounds;
    if (this.watch) return;
    let on = 0, away = 0, rest = 0, aim = null;
    this.watch = cx.timer.every(100, (cx) => {
      const { item, card, chart } = this.boxes;
      if (!pointerGone([item, this.open && card, this.shown && chart])) {
        away = 0;
        if (++on >= 2 && !this.open) { this.open = true; cx.notify(); }
        const limit = this.open && this.row && !pointerGone([this.row.box]) ? this.row.limit : null;
        rest = limit !== null && limit === aim ? rest + 1 : 0;
        aim = limit;
        if (rest >= 1 && limit !== this.shown) this.show(limit, cx);
      } else if (++away >= (this.open ? 3 : 1)) this.pin(this.pinned, cx);
    });
  }

  item() {
    const t = theme(), { accounts, problem } = this;
    const item = h_flex().id("agent-usage").h(20).px(8).gap(10).rounded(5).items_center().flex_none().text_size(11.8).text_color(t.muted).cursor_pointer()
      .when(this.open, (el) => el.bg(t.hover)).hover((s) => s.bg(t.hover))
      .on_mouse_move((e, cx) => this.over("item", e, cx))
      .on_click((_e, cx) => this.pin(!this.pinned, cx))
      .on_mouse_down("right", (_e, cx) => this.flip(cx))
      .children(problem ? [h_flex().gap(5).child("Usage").child(div().text_color(t.blocked).child("!"))]
        : accounts ? accounts.map((a) => this.short(t, a)) : ["Usage"]);
    return Popup.new("agent-usage-popup", item).anchor("bottom_right").when(this.open && Boolean(accounts || problem), (el) => el.content(this.cards(t)));
  }

  short(t, a) {
    const rings = this.look === "rings" ? ringsOf(a.meters) : [];
    return h_flex().gap(4).items_center().flex_none()
      .child(this.logo(a, 14))
      .when(Boolean(a.error), (el) => el.child(div().text_color(t.blocked).child("!")))
      .children(rings.some(Boolean) ? [Rings(rings.map((m) => m && { part: m.percent / 100, ink: this.ink(t, m) }), t.foreground, settings().zoom ?? 1)]
        : a.meters.map((m, i) => h_flex().items_center()
        .when(i > 0, (el) => el.child(div().mr(4).text_color(t.dim).child("·")))
        .child(m.tag)
        .child(div().font_medium().text_color(this.ink(t, m)).child(m.percent === null ? "—" : `${m.percent}`))));
  }

  // The provider's logo, or Agent Usage's sign for one that Herdr has no icon of.
  logo(a, size) {
    const draw = LOGOS[a.provider], ink = color(a.accent);
    return draw ? draw(`icons/${a.provider}.svg`).w(size).h(size).flex_none().when(draw === svg, (el) => el.text_color(ink)) : div().flex_none().text_color(ink).child(a.glyph);
  }

  ink(t, m) {
    if (m.grey) return t.muted;
    if (m.risk) return textColor(m.risk, !settings().dark);
    return m.level === "critical" ? t.blocked : t.foreground;
  }

  // The card, with the chart at its left. A window too narrow for both has the chart above.
  cards(t) {
    const [a, m] = (this.accounts ?? []).flatMap((a) => a.meters.map((m) => [a, m])).find(([a, m]) => this.shown === `${a.id}/${m.id}`) ?? [];
    if (!m) return this.card(t);
    const room = (globalThis.window.viewport_size?.().width ?? Infinity) / (settings().zoom ?? 1);
    return (room > 2 * WIDTH + GAP + 20 ? h_flex() : v_flex()).items_end().child(this.chart(t, a, m)).child(this.card(t));
  }

  chart(t, a, m) {
    const light = !settings().dark, line = m.grey ? t.dim : color(a.fill), { chart } = m;
    const inks = { line, forecast: m.risk ? color(m.risk) : line, said: m.risk ? textColor(m.risk, light) : t.foreground, model: (s) => textColor(s.color, light) };
    const point = (at, cx) => { if (at?.x !== this.at?.x || at?.strip !== this.at?.strip) { this.at = at; cx.notify(); } };
    return this.panel(t, "chart").mr(GAP).gap(10)
      .child(h_flex().gap(8).items_center().child(div().flex_1().min_w(0).truncate().font_semibold().child(m.label))
        .when(Boolean(chart), (el) => el.child(div().flex_none().text_size(10.5).text_color(this.at ? t.foreground : t.muted).child(saying(chart, this.at, m.percent === null ? "" : `${m.percent}% ${m.grey ? "at the last reading" : "now"}`)))))
      .children(chart ? [Chart(t, chart, { inks, at: this.at, now: Date.now(), zoom: settings().zoom ?? 1, onPoint: point })] : [div().text_size(11).text_color(t.muted).child("Not enough readings in this window yet.")])
      .when(Boolean(chart?.models.length), (el) => el.child(v_flex().gap(6).child(Models(t, chart, { inks, at: this.at }))
        .child(div().text_size(10).text_color(t.dim).child("Models: from this computer's sessions only."))));
  }

  panel(t, part) {
    return v_flex().id(`agent-usage-${part}`).w(WIDTH).flex_none().mb(7).px(14).py(12).rounded(8).border(1).border_color(t.border).bg(t.popover).shadow_lg().text_size(12).text_color(t.foreground)
      .on_mouse_move((e, cx) => this.over(part, e, cx));
  }

  card(t) {
    const { accounts, problem } = this, times = [...new Set((accounts ?? []).map((a) => a.updated).filter(Boolean))];
    return this.panel(t, "card").gap(14)
      .on_mouse_down_out((e, cx) => { if (![this.boxes.item, this.shown && this.boxes.chart].some((b) => within(b, e.position))) this.pin(false, cx); })
      .children(problem ? [this.trouble(t, problem)] : accounts.map((a) => this.account(t, a)))
      .when(!problem, (el) => el.child(h_flex().items_center().text_size(10.5).text_color(t.muted)
        .child(div().flex_1().child(times.length === 1 ? `Updated ${times[0]}` : "")).child(this.looks(t))));
  }

  looks(t) {
    return h_flex().flex_none().p(2).gap(2).rounded(6).bg(t.hover).children(["numbers", "rings"].map((look) => {
      const on = look === this.look;
      return div().id(`agent-usage-${look}`).px(7).py(1).rounded(4).cursor_pointer().when(on, (el) => el.bg(t.input).text_color(t.foreground))
        .when(!on, (el) => el.hover((s) => s.text_color(t.foreground))).on_click((_e, cx) => this.wear(look, cx)).child(look === "rings" ? "Rings" : "Numbers");
    }));
  }

  trouble(t, { text, command }) {
    return v_flex().gap(6).child(text)
      .when(Boolean(command), (el) => el.child(div().id("agent-usage-command").text_color(t.muted).cursor_pointer().hover((s) => s.text_color(t.foreground)).tooltip("Copy")
        .on_click((_e, cx) => { cx.write_to_clipboard(command); this.copied = true; cx.notify(); cx.timer.after(1500, (cx) => { this.copied = false; cx.notify(); }); })
        .child(this.copied ? "Copied" : command)));
  }

  account(t, a) {
    return v_flex().gap(2)
      .child(h_flex().pb(4).gap(6).items_center()
        .child(this.logo(a, 15))
        .child(div().flex_none().font_semibold().child(a.agent))
        .when(a.label !== a.agent, (el) => el.child(div().flex_1().min_w(0).truncate().text_color(t.muted).child(a.label))))
      .when(Boolean(a.error), (el) => el.child(v_flex().gap(2).text_size(11).child(div().text_color(t.blocked).child(a.error.text))
        .when(Boolean(a.error.hint), (el) => el.child(div().text_color(t.muted).child(a.error.hint)))))
      .children(a.meters.map((m) => this.meter(t, a, m)))
      .when(!a.meters.length && !a.error, (el) => el.child(div().text_size(11).text_color(t.muted).child("No limits reported yet.")));
  }

  meter(t, a, m) {
    const fill = m.grey ? t.dim : m.risk ? color(m.risk) : m.level === "critical" ? t.blocked : m.level === "warning" ? t.working : color(a.fill);
    const lines = m.caption || m.forecast, limit = `${a.id}/${m.id}`;
    return v_flex().id(`agent-usage-${limit}`).mx(-6).px(6).py(4).gap(4).rounded(5).when(this.shown === limit, (el) => el.bg(t.hover))
      .on_mouse_move((e) => { this.row = { limit, box: e.bounds }; })
      .child(h_flex().gap(8).items_center()
        .child(div().flex_1().min_w(0).truncate().child(m.label))
        .child(div().flex_none().font_semibold().text_color(m.grey ? t.muted : t.foreground).child(m.percent === null ? "—" : `${m.percent}%`)))
      .child(h_flex().w_full().h(5).rounded(3).bg(t.input).overflow_hidden()
        .when(m.percent > 0, (el) => el.child(div().h(5).rounded(3).min_w(5).w(`${Math.min(100, m.percent)}%`).bg(fill))))
      .when(Boolean(lines), (el) => el.child(h_flex().gap(4).text_size(10.5).text_color(t.muted).overflow_hidden()
        .child(div().flex_none().child(m.caption))
        .when(Boolean(m.forecast), (el) => el.child(div().flex_1().min_w(0).truncate().text_color(m.risk ? textColor(m.risk, !settings().dark) : t.working)
          .child(`${m.caption ? "· " : ""}${m.forecast}`)))));
  }
}
