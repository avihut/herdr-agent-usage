// The plan limits of your coding agents as an item for a bar, like Agent Usage's own in the menu bar: ✳ S34 · W59 · F22. Its card
// is the menu bar panel's list of limits. It only runs the `agent-usage` command, which answers from a file its engine keeps, so
// nothing here signs in or uses the network.
//
// A bar of your own can hold it: `this.usage = new Usage(cx)` in init, and `this.usage.item()` in render.
import { div } from "gpui-kit";
import { h_flex, v_flex, Popup } from "gpui-base";
import { exec, settings, theme, window } from "herdr";
import { accountView, accountsOf, color, problemOf, textColor } from "./lib.js";
import { pointerGone, pointerMoved, within } from "./pointer.js";

const EVERY = 30000, WIDTH = 340;

export class Usage {
  constructor(cx) {
    this.accounts = null; // null until the first answer
    this.problem = null;
    this.open = false; // the card shows
    this.pinned = false; // a click (or the palette) keeps it until the next one
    this.boxes = {};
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
    cx.notify();
  }

  // The pointer is on the item or on the card. Resting there opens the card, and leaving both for a moment closes it: time
  // enough to cross the gap between them.
  over(part, e, cx) {
    pointerMoved(e.position);
    this.boxes[part] = e.bounds;
    if (this.pinned || this.watch) return;
    let on = 0, away = 0;
    this.watch = cx.timer.every(100, (cx) => {
      if (!pointerGone([this.boxes.item, this.open && this.boxes.card])) {
        away = 0;
        if (++on >= 2 && !this.open) { this.open = true; cx.notify(); }
      } else if (++away >= (this.open ? 3 : 1)) this.pin(false, cx);
    });
  }

  item() {
    const t = theme(), { accounts, problem } = this;
    const item = h_flex().id("agent-usage").h(20).px(8).gap(10).rounded(5).items_center().flex_none().text_size(11.8).text_color(t.muted).cursor_pointer()
      .when(this.open, (el) => el.bg(t.hover)).hover((s) => s.bg(t.hover))
      .on_mouse_move((e, cx) => this.over("item", e, cx))
      .on_click((_e, cx) => this.pin(!this.pinned, cx))
      .children(problem ? [h_flex().gap(5).child("Usage").child(div().text_color(t.blocked).child("!"))]
        : accounts ? accounts.map((a) => this.short(t, a)) : ["Usage"]);
    return Popup.new("agent-usage-popup", item).anchor("bottom_right").when(this.open && Boolean(accounts || problem), (el) => el.content(this.card(t)));
  }

  short(t, a) {
    return h_flex().gap(4).items_center().flex_none()
      .child(div().text_color(color(a.accent)).child(a.glyph))
      .when(Boolean(a.error), (el) => el.child(div().text_color(t.blocked).child("!")))
      .children(a.meters.map((m, i) => h_flex().items_center()
        .when(i > 0, (el) => el.child(div().mr(4).text_color(t.dim).child("·")))
        .child(m.tag)
        .child(div().font_medium().text_color(this.ink(t, m)).child(m.percent === null ? "—" : `${m.percent}`))));
  }

  ink(t, m) {
    if (m.grey) return t.muted;
    if (m.risk) return textColor(m.risk, !settings().dark);
    return m.level === "critical" ? t.blocked : t.foreground;
  }

  card(t) {
    const { accounts, problem } = this, times = [...new Set((accounts ?? []).map((a) => a.updated).filter(Boolean))];
    return v_flex().id("agent-usage-card").w(WIDTH).mb(7).px(14).py(12).gap(14).rounded(8).border(1).border_color(t.border).bg(t.popover).shadow_lg().text_size(12).text_color(t.foreground)
      .on_mouse_move((e, cx) => this.over("card", e, cx))
      .on_mouse_down_out((e, cx) => { if (!within(this.boxes.item, e.position)) this.pin(false, cx); })
      .children(problem ? [this.trouble(t, problem)] : accounts.map((a) => this.account(t, a)))
      .when(!problem && times.length === 1, (el) => el.child(div().text_size(10.5).text_color(t.muted).child(`Updated ${times[0]}`)));
  }

  trouble(t, { text, command }) {
    return v_flex().gap(6).child(text)
      .when(Boolean(command), (el) => el.child(div().id("agent-usage-command").text_color(t.muted).cursor_pointer().hover((s) => s.text_color(t.foreground)).tooltip("Copy")
        .on_click((_e, cx) => { cx.write_to_clipboard(command); this.copied = true; cx.notify(); cx.timer.after(1500, (cx) => { this.copied = false; cx.notify(); }); })
        .child(this.copied ? "Copied" : command)));
  }

  account(t, a) {
    return v_flex().gap(10)
      .child(h_flex().gap(6).items_center()
        .child(div().flex_none().text_color(color(a.accent)).child(a.glyph))
        .child(div().flex_none().font_semibold().child(a.agent))
        .when(a.label !== a.agent, (el) => el.child(div().flex_1().min_w(0).truncate().text_color(t.muted).child(a.label))))
      .when(Boolean(a.error), (el) => el.child(v_flex().gap(2).text_size(11).child(div().text_color(t.blocked).child(a.error.text))
        .when(Boolean(a.error.hint), (el) => el.child(div().text_color(t.muted).child(a.error.hint)))))
      .children(a.meters.map((m) => this.meter(t, a, m)))
      .when(!a.meters.length && !a.error, (el) => el.child(div().text_size(11).text_color(t.muted).child("No limits reported yet.")));
  }

  meter(t, a, m) {
    const fill = m.grey ? t.dim : m.risk ? color(m.risk) : m.level === "critical" ? t.blocked : m.level === "warning" ? t.working : color(a.fill);
    const lines = m.caption || m.forecast;
    return v_flex().gap(4)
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
