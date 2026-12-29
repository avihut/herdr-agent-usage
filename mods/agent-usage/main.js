// The plan limits of your coding agents, as Agent Usage's menu bar panel shows them. It only runs the `agent-usage` command,
// which answers from a file its engine keeps, so nothing here signs in or uses the network.
import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { exec, layout, nextCommand, run, settings, theme, window } from "herdr";
import { ACCOUNT, HEAD, LINE, METER, PAD, RAIL, accountView, accountsOf, blockOf, color, errorLines, heightOf, problemOf, textColor } from "./lib.js";

const EVERY = 30000;

export default class AgentUsage extends View {
  init(_props, cx) {
    this.accounts = null; // null until the first answer
    this.problem = null;
    this.folded = localStorage.getItem("folded") === "yes";
    this.width = Infinity;
    this.asked = null; // the height last asked for
    this.load(cx);
    cx.timer.every(EVERY, (cx) => { if (window()?.visible !== false) this.load(cx); });
    cx.spawn(async (cx) => {
      for (;;) if (await nextCommand() === "fold") this.fold(cx);
    });
  }

  fold(cx) {
    this.folded = !this.folded;
    localStorage.setItem("folded", this.folded ? "yes" : "no");
    this.fit(cx);
    cx.notify();
  }

  load(cx) {
    if (this.loading) return;
    this.loading = true;
    cx.spawn(async (cx) => {
      try { await this.read(); } finally { this.loading = false; }
      this.fit(cx);
      cx.notify();
    });
  }

  async read() {
    const ask = async (...args) => {
      let r;
      try { r = await exec("agent-usage", args, { timeout: 10000 }); }
      catch (e) { throw /time/i.test(String(e?.message ?? e)) ? new Error("slow") : problemOf(null); }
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

  get rail() { return this.width < 160; }

  // A block in a layout has a fixed height, so the panel sets it as limits and accounts come and go.
  fit() {
    if (!this.accounts && !this.problem) return;
    const px = Math.ceil(heightOf(this)), block = blockOf(layout());
    if (px === this.asked || !block?.id || block.size?.px === undefined) return;
    this.asked = px;
    if (block.size.px !== px) run("layout.resize", { id: block.id, px });
  }

  // The menu bar's own line: ✳ S34 · W59 · F22%
  strip(t, a) {
    return h_flex().gap(4).items_center().flex_none()
      .child(div().text_color(color(a.accent)).child(a.glyph))
      .when(Boolean(a.error), (el) => el.child(div().text_color(t.blocked).child("!")))
      .children(a.meters.map((m, i) => h_flex().items_center()
        .when(i > 0, (el) => el.child(div().mr(4).text_color(t.dim).child("·")))
        .child(div().text_color(t.dim).child(m.tag))
        .child(div().font_medium().text_color(this.ink(t, m)).child(m.percent === null ? "—" : `${m.percent}`))));
  }

  ink(t, m) {
    if (m.grey) return t.muted;
    if (m.risk) return textColor(m.risk, !settings().dark);
    return m.level === "critical" ? t.blocked : t.foreground;
  }

  meter(t, a, m) {
    const fill = m.grey ? t.dim : m.risk ? color(m.risk) : m.level === "critical" ? t.blocked : m.level === "warning" ? t.working : color(a.fill);
    return v_flex().id(`meter-${a.id}-${m.label}`).h(METER).px(8).pt(4).gap(4).rounded(6).flex_none()
      .hover((s) => s.bg(t.hover)).tooltip(m.tip)
      .child(h_flex().h(15).gap(8).items_center()
        .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.foreground).child(m.label))
        .child(div().flex_none().text_size(12).font_semibold().text_color(m.grey ? t.muted : t.foreground).child(m.percent === null ? "—" : `${m.percent}%`)))
      .child(h_flex().w_full().h(4).rounded(2).bg(t.input).overflow_hidden()
        .when(m.percent > 0, (el) => el.child(div().h(4).rounded(2).min_w(4).w(`${Math.min(100, m.percent)}%`).bg(fill))))
      .child(h_flex().h(12).gap(4).text_size(10.5).text_color(t.muted).overflow_hidden()
        .child(div().flex_none().child(m.caption))
        .when(Boolean(m.runsOut), (el) => el.child(div().flex_1().min_w(0).truncate().text_color(m.risk ? textColor(m.risk, !settings().dark) : t.working).child(`· ${m.runsOut}`))));
  }

  account(t, a, several) {
    const lines = errorLines(a.error);
    return v_flex().flex_none()
      .when(several, (el) => el.child(h_flex().h(ACCOUNT).px(8).gap(6).items_center().text_size(11.5)
        .child(div().flex_none().text_color(color(a.accent)).child(a.glyph))
        .child(div().flex_none().font_medium().text_color(t.foreground).child(a.agent))
        .when(a.label !== a.agent, (el) => el.child(div().flex_1().min_w(0).truncate().text_color(t.muted).child(a.label)))))
      .when(lines > 0, (el) => el.child(v_flex().id(`error-${a.id}`).h(lines * LINE).px(8).text_size(11).tooltip([a.error.text, a.error.hint].filter(Boolean).join("\n"))
        .child(div().h(LINE).truncate().text_color(t.blocked).child(a.error.text))
        .when(Boolean(a.error.hint), (el) => el.child(div().h(LINE).truncate().text_color(t.muted).child(a.error.hint)))))
      .children(a.meters.map((m) => this.meter(t, a, m)))
      .when(!a.meters.length && !a.error, (el) => el.child(div().h(LINE + 6).px(8).text_size(11).text_color(t.muted).child("No limits reported yet.")));
  }

  render() {
    const t = theme(), list = this.accounts ?? [];
    const root = v_flex().id("agent-usage").size_full().overflow_hidden().bg(t.chrome).border_t(1).border_color(t.border).text_size(12)
      .on_size_change((size, cx) => {
        const was = this.rail;
        this.width = size.width;
        if (was !== this.rail) { this.fit(cx); cx.notify(); }
      });
    if (this.rail) {
      const cell = (id, tip, a, text, ink) => h_flex().id(id).h(RAIL).w_full().justify_center().items_center().gap(3).text_size(11).tooltip(tip)
        .child(div().text_color(a ? color(a.accent) : t.dim).child(text)).when(Boolean(ink), (el) => el.child(ink));
      return root.py(PAD).children(this.problem ? [cell("problem", this.problem.text, null, "!")]
        : list.flatMap((a) => (a.meters.length ? a.meters.map((m) => cell(`rail-${a.id}-${m.label}`, `${a.agent} · ${m.tip}`, a, m.tag,
          div().text_color(this.ink(t, m)).child(m.percent === null ? "—" : `${m.percent}`))) : [cell(`rail-${a.id}`, `${a.agent}: ${a.error?.text ?? "no limits"}`, a, a.glyph)])));
    }
    const { problem, folded } = this;
    return root
      .child(h_flex().id("head").h(HEAD - 1).px(16).gap(8).items_center().flex_none().cursor_pointer().text_color(t.dim).hover((s) => s.text_color(t.foreground))
        .tooltip(folded ? "Show the limits" : "Fold to one line").on_click((_e, cx) => this.fold(cx))
        // Several accounts need the whole line.
        .when(!(folded && list.length > 1), (el) => el.child(div().flex_none().text_size(11.5).font_medium().child("Usage")))
        .child(h_flex().flex_1().min_w(0).when(!(folded && list.length > 1), (el) => el.justify_end()).gap(10).overflow_hidden().text_size(11.5)
          .children(folded && !problem ? list.map((a) => this.strip(t, a)) : [])
          .when(folded && Boolean(problem), (el) => el.child(div().text_color(t.blocked).child("!")))
          .when(!folded && !problem && list.length === 1, (el) => el.child(h_flex().gap(5).items_center().text_color(t.muted)
            .child(div().text_color(color(list[0].accent)).child(list[0].glyph)).child(list[0].agent))))
        .child(svg(`mods/agent-usage/chevron-${folded ? "up" : "down"}.svg`).size(12).flex_none()))
      .when(!folded && Boolean(problem), (el) => el.child(v_flex().px(16).gap(4).text_size(11.5)
        .child(div().text_color(t.muted).child(problem.text))
        .when(Boolean(problem.command), (el) => el.child(div().id("command").truncate().text_size(11).text_color(t.foreground).cursor_pointer()
          .tooltip(`Copy, then run it in a terminal: ${problem.command}`)
          .on_click((_e, cx) => { cx.write_to_clipboard(problem.command); this.copied = true; cx.notify(); cx.timer.after(1500, (cx) => { this.copied = false; cx.notify(); }); })
          .child(this.copied ? "Copied" : problem.command)))))
      .when(!folded && !problem, (el) => el.child(v_flex().px(8).children(list.map((a) => this.account(t, a, list.length > 1)))));
  }
}
