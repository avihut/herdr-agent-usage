// The plan limits of your coding agents as an item for a bar, like Agent Usage's own in the menu bar: ✳ S34 · W59 · F22. Its card
// is the menu bar panel's list of limits, with the chart of the one under the pointer beside it. It only runs the `agent-usage` command, which answers from a file its engine keeps, so
// nothing here signs in or uses the network.
//
// A bar of your own can hold it: `this.usage = new Usage(cx)` in init, and `this.usage.item()` in render.
import { div, image, svg } from "gpui-kit";
import { h_flex, v_flex, Popup } from "gpui-base";
import { exec, settings, theme, window } from "herdr";
import { Arrow, Chart, curvesOf, Models, Rings, saying } from "./draw.js";
import { glassOf, paneOf } from "./glass.js";
import { accountView, accountsOf, besideOf, color, issuesOf, money, PERIODS, problemOf, ringsOf, textColor, tokens } from "./lib.js";
import { pointerGone, pointerMoved, within } from "./pointer.js";

const EVERY = 30000, STEP = 40, WIDTH = 340, GAP = 6, BELOW = 7, COUNTS = [46, 46, 46, 56], LOOK = "agent-usage.look";
// The logos Herdr has among its program icons, by Agent Usage's name for the provider. One of a single color takes the provider's, as an
// image it has a faint square around it on light. Herdr's Codex sits on a white tile, so that one is the mod's own.
// A mod can't find out where it is, so HERE says it, and `mise run embed` changes it in a copy.
const HERE = "mods/agent-usage";
const LOGOS = { claude: [svg, "icons/claude.svg"], codex: [image, `${HERE}/codex.svg`], antigravity: [image, "icons/antigravity.svg"], gemini: [svg, "icons/gemini.svg"] };

export class Usage {
  constructor(cx) {
    this.accounts = null; // null until the first answer
    this.problem = null;
    this.issues = []; // what is wrong at the providers right now
    this.open = false; // the card shows
    this.pinned = false; // a click (or the palette) keeps it until the next one
    this.shown = null; // what the card beside it is about, as "account/limit" or "account/period"
    this.at = null; // where the pointer is in the chart
    this.told = null; // the offer whose sentence shows, as "account/offer"
    this.boxes = {};
    this.place = null; // how that stands beside the card, see besideOf
    this.counted = {}; // the last tokens of each account and period
    this.look = localStorage.getItem(LOOK) === "rings" ? "rings" : "numbers";
    this.load(cx);
    cx.timer.every(EVERY, (cx) => { if (window()?.visible !== false) this.load(cx); });
  }

  load(cx) {
    if (this.loading) return;
    this.loading = true;
    cx.spawn(async (cx) => {
      try { await this.read(); } finally { this.loading = false; }
      this.ready();
      cx.notify();
    });
  }

  // What the account used in one of PERIODS, by model. The limits don't depend on it: when it can't be read, the last answer stays,
  // and null means that there was none yet. The command stops with 20 when nothing was counted in that time.
  async count(id, period) {
    const key = `${id}/${period.id}`, r = await exec("agent-usage", ["models", "--json", ...period.range, "--account", id], { timeout: 10000 }).catch(() => null);
    try { if (r?.code === 0 || r?.code === 20) this.counted[key] = r.code ? [] : JSON.parse(r.stdout); } catch { /* garbled */ }
    return this.counted[key] ?? null;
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
      // An Agent Usage from before `harnesses` knows nothing about the providers, and the rest still shows.
      const [tsv, harnesses] = await Promise.all([ask("accounts", "--raw"), ask("harnesses", "--json").then(JSON.parse).catch(() => null)]), list = accountsOf(tsv);
      this.accounts = await Promise.all(list.map(async (a) => {
        const [counted, status, limits] = await Promise.all([Promise.all(PERIODS.map((p) => this.count(a.id, p))), ...["status", "limits"].map((noun) => ask(noun, "--json", "--account", a.id))]);
        return accountView(a, JSON.parse(status), JSON.parse(limits), Date.now(), counted);
      }));
      this.issues = issuesOf(harnesses, this.accounts.map((a) => a.provider), Date.now());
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
    this.boxes.card = this.told = null;
    this.show(null, cx);
  }

  show(limit, cx) {
    this.shown = limit;
    this.at = this.boxes.chart = null;
    this.place = limit === null ? null : besideOf(this.row?.limit === limit && this.row.box, this.boxes.card, settings().zoom ?? 1);
    this.ready();
    cx.notify();
  }

  // Builds the curves of the chart that shows, from a timer or after a reading. In a draw they could take so long that Herdr stops it,
  // and then it shows an error in place of the whole bar.
  ready() {
    const [m] = (this.accounts ?? []).flatMap((a) => a.meters.filter((m) => `${a.id}/${m.id}` === this.shown));
    if (m?.chart) curvesOf(m.chart, settings().zoom ?? 1);
  }

  // How the item looks in the bar: "numbers" or "rings". It's remembered.
  wear(look, cx) {
    this.look = look;
    localStorage.setItem(LOOK, look);
    cx.notify();
  }

  flip(cx) { this.wear(this.look === "rings" ? "numbers" : "rings", cx); }

  // The pointer is on the item, the card or the chart. Resting on the item opens the card, resting on a limit in the card opens its
  // chart, and leaving them all for a moment closes them: time enough to cross the gaps. Another chart takes a little longer, so that a
  // limit crossed on the way to the one that shows doesn't take it over. A pinned card stays, without a chart.
  over(part, e, cx) {
    pointerMoved(e.position);
    this.boxes[part] = e.bounds;
    if (this.watch) return;
    let on = 0, away = 0, rest = 0, aim = null;
    this.watch = cx.timer.every(STEP, (cx) => {
      const { item, card, chart } = this.boxes;
      if (!pointerGone([item, this.open && card, this.shown && chart])) {
        away = 0;
        if (++on >= 3 && !this.open) { this.open = true; cx.notify(); }
        const limit = this.open && this.row && !pointerGone([this.row.box]) ? this.row.limit : null;
        rest = limit !== null && limit === aim ? rest + 1 : 0;
        aim = limit;
        if (rest >= (this.shown ? 2 : 1) && limit !== this.shown) this.show(limit, cx);
      } else if (++away >= (this.open ? 7 : 2)) this.pin(this.pinned, cx);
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
    const issue = this.issues.find((i) => i.provider === a.provider && i.impact);
    return h_flex().gap(4).items_center().flex_none()
      .child(div().relative().flex_none().child(this.logo(a, 14))
        .when(Boolean(issue), (el) => el.child(div().absolute().top(-2).right(-3).size(7).rounded(4).border(1).border_color(t.chrome).bg(this.alarm(t, issue)))))
      .when(Boolean(a.error), (el) => el.child(div().text_color(t.blocked).child("!")))
      .children(rings.length ? [Rings(rings.map((m) => ({ part: m.percent / 100, ink: this.ink(t, m) })), t.foreground, settings().zoom ?? 1)]
        : a.meters.map((m, i) => h_flex().items_center()
        .when(i > 0, (el) => el.child(div().mr(4).text_color(t.dim).child("·")))
        .child(m.tag)
        .child(div().font_medium().text_color(this.ink(t, m)).child(m.percent === null ? "—" : `${m.percent}`))));
  }

  // The provider's logo, or Agent Usage's sign for one that Herdr has no icon of.
  logo(a, size) {
    const [draw, path] = LOGOS[a.provider] ?? [], ink = color(a.accent);
    return draw ? draw(path).w(size).h(size).flex_none().when(draw === svg, (el) => el.text_color(ink)) : div().flex_none().text_color(ink).child(a.glyph);
  }

  alarm(t, issue) {
    return issue.old || !issue.impact ? t.dim : color(issue.impact);
  }

  ink(t, m) {
    if (m.grey) return t.muted;
    if (m.risk) return textColor(m.risk, !settings().dark);
    return m.level === "critical" ? t.blocked : t.foreground;
  }

  // The card, with what it's about at its left: a limit's chart, or a period's models. A window too narrow for both has that above.
  cards(theme) {
    const t = glassOf(theme, !settings().dark);
    const all = (this.accounts ?? []).flatMap((a) => [...a.meters.map((m) => [`${a.id}/${m.id}`, () => this.chart(t, a, m)]), ...a.spend.map((p) => [`${a.id}/${p.id}`, () => this.models(t, p)])]);
    const [, beside] = all.find(([key]) => this.shown === key) ?? [];
    if (!beside) return this.card(t);
    const room = (globalThis.window.viewport_size?.().width ?? Infinity) / (settings().zoom ?? 1);
    if (room <= 2 * WIDTH + GAP + 20) return v_flex().items_end().child(beside()).child(this.card(t));
    return h_flex().items_end().child(this.placed(beside())).child(this.card(t));
  }

  // Level with the line it's about. The room over it gives way when it would end below the card, and one higher than the card stands
  // out at the top.
  placed(panel) {
    if (!this.place) return panel;
    const { top, height } = this.place;
    return v_flex().flex_none().h(height + BELOW).justify_end().child(div().flex_basis(top).flex_shrink(1).min_h(0)).child(panel).child(div().flex_basis(0).flex_grow(1).min_h(0));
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

  // A period's tokens and estimated cost by model, in the columns of Agent Usage's own table.
  models(t, p) {
    const row = (name, values) => h_flex().gap(8).items_center().child(h_flex().flex_1().min_w(0).gap(6).items_center().children(name))
      .children(values.map((v, i) => div().flex_none().w(COUNTS[i]).text_right().child(v)));
    return this.panel(t, "chart").mr(GAP).gap(10)
      .child(h_flex().gap(8).items_center().child(div().flex_1().font_semibold().child(p.name)).child(div().flex_none().text_size(10.5).text_color(t.muted).child(`${tokens(p.tokens)} tokens`)))
      .children(p.models.length ? [
        v_flex().items_center().child(div().text_size(18).font_semibold().child(p.cost === null ? "—" : `≈ ${money(p.cost)}`))
          .child(div().text_size(10.5).text_color(t.muted).child(["at API list prices", p.unpriced && `${p.unpriced} unpriced`].filter(Boolean).join(" · "))),
        v_flex().gap(4).text_size(10.5).child(row(["model"], ["input", "cached", "output", "est. cost"]).text_size(10).text_color(t.dim))
          .children(p.models.map((m) => row([div().size(6).rounded(3).flex_none().bg(textColor(m.color, !settings().dark)), div().flex_1().min_w(0).truncate().text_color(t.muted).child(m.name)],
            [tokens(m.fresh), tokens(m.cached), tokens(m.output), money(m.cost)]))),
      ] : [div().text_size(11).text_color(t.muted).child("Nothing used yet.")])
      .child(div().text_size(10).text_color(t.dim).child("What the tokens would cost through the API, not what your plan costs. From this computer's sessions only."));
  }

  panel(t, part) {
    return paneOf(v_flex(), div, t).id(`agent-usage-${part}`).w(WIDTH).flex_none().mb(BELOW).px(14).py(13).text_size(12)
      .on_mouse_move((e, cx) => this.over(part, e, cx));
  }

  card(t) {
    const { accounts, problem } = this, times = [...new Set((accounts ?? []).map((a) => a.updated).filter(Boolean))];
    return this.panel(t, "card").gap(14)
      .on_mouse_down_out((e, cx) => { if (![this.boxes.item, this.shown && this.boxes.chart].some((b) => within(b, e.position))) this.pin(false, cx); })
      .children(problem ? [this.trouble(t, problem)] : [...this.issues.slice(0, 3).map((i, k) => this.issue(t, i, k)), ...accounts.map((a) => this.account(t, a))])
      .when(!problem, (el) => el.child(h_flex().items_center().text_size(10.5).text_color(t.muted)
        .child(div().flex_1().child(times.length === 1 ? `Updated ${times[0]}` : "")).child(this.looks(t))));
  }

  looks(t) {
    return h_flex().flex_none().p(2).gap(2).rounded(12).bg(t.hover).children(["numbers", "rings"].map((look) => {
      const on = look === this.look;
      return div().id(`agent-usage-${look}`).px(8).py(1).rounded(10).cursor_pointer().when(on, (el) => el.bg(t.input).text_color(t.foreground))
        .when(!on, (el) => el.hover((s) => s.text_color(t.foreground))).on_click((_e, cx) => this.wear(look, cx)).child(look === "rings" ? "Rings" : "Numbers");
    }));
  }

  trouble(t, { text, command }) {
    return v_flex().gap(6).child(text)
      .when(Boolean(command), (el) => el.child(div().id("agent-usage-command").text_color(t.muted).cursor_pointer().hover((s) => s.text_color(t.foreground)).tooltip("Copy")
        .on_click((_e, cx) => { cx.write_to_clipboard(command); this.copied = true; cx.notify(); cx.timer.after(1500, (cx) => { this.copied = false; cx.notify(); }); })
        .child(this.copied ? "Copied" : command)));
  }

  // Something wrong at a provider, as its status page tells it. A click opens the page.
  issue(t, i, k) {
    const more = this.issues.length - 3, ink = i.old || !i.impact ? t.muted : textColor(i.impact, !settings().dark);
    return div().id(`agent-usage-issue-${k}`).relative().mx(-6).pl(18).pr(6).py(4).rounded(8)
      .when(Boolean(i.url), (el) => el.cursor_pointer().hover((s) => s.bg(t.hover)).tooltip("Open the status page").on_click((_e, cx) => cx.open_url(i.url)))
      .child(div().absolute().left(6).top(6).bottom(6).w(3).rounded(2).bg(this.alarm(t, i)))
      .child(v_flex().w_full().gap(2)
        .child(div().w_full().font_semibold().child(i.title))
        .child(h_flex().gap(4).text_size(10.5).child(div().flex_none().text_color(ink).child(i.phase)).child(div().flex_1().min_w(0).truncate().text_color(t.muted).child(i.text && `· ${i.text}`)))
        .when(Boolean(i.message), (el) => el.child(this.small(t, i.message)))
        .when(k === 2 && more > 0, (el) => el.child(this.small(t, `And ${more} more on the status page.`))));
  }

  account(t, a) {
    return v_flex().gap(2)
      .child(h_flex().pb(4).gap(6).items_center()
        .child(this.logo(a, 15))
        .child(div().flex_none().font_semibold().child(a.agent))
        .when(a.label !== a.agent, (el) => el.child(div().flex_1().min_w(0).truncate().text_color(t.muted).child(a.label))))
      .when(Boolean(a.error), (el) => el.child(v_flex().gap(2).text_size(11).child(div().text_color(t.blocked).child(a.error.text))
        .when(Boolean(a.error.hint), (el) => el.child(div().text_color(t.muted).child(a.error.hint)))))
      .children(a.offers.map((o) => this.offer(t, a, o)))
      .children(a.meters.map((m) => this.meter(t, a, m)))
      .when(!a.meters.length && !a.error, (el) => el.child(div().text_size(11).text_color(t.muted).child("No limits reported yet.")))
      .children(a.resets.map((r) => this.line(t, r.name, r.value, { quiet: r.unsure, warn: r.warn }).when(Boolean(r.detail), (el) => el.child(this.small(t, r.detail)))))
      .when(a.spend.length > 0, (el) => el.child(this.spend(t, a)));
  }

  // What the account used, and what that would cost. Resting on a line opens its models.
  spend(t, a) {
    const row = (...texts) => h_flex().mx(-6).px(6).py(2).gap(8).rounded(8).children(texts.map((text, i) => (i ? div().flex_none().w(64).text_right() : div().flex_1().min_w(0)).child(text)));
    return v_flex().mt(4)
      .child(row("On this computer", "tokens", "est. cost").text_size(10).text_color(t.dim))
      .children(a.spend.map((p) => {
        const key = `${a.id}/${p.id}`;
        return row(p.name, tokens(p.tokens), div().font_semibold().child(money(p.cost))).id(`agent-usage-${key}`).when(p.grey, (el) => el.text_color(t.muted)).when(this.shown === key, (el) => el.bg(t.hover))
          .on_mouse_move((e) => { this.row = { limit: key, box: e.bounds }; });
      }));
  }

  // Something about an account that isn't a limit: what it is, and until when.
  line(t, name, value, { quiet, warn, more } = {}) {
    return v_flex().mx(-6).px(6).py(4).gap(3).rounded(8)
      .child(h_flex().gap(8).items_center()
        .child(h_flex().flex_1().min_w(0).gap(4).items_center().child(div().min_w(0).truncate().text_color(quiet ? t.muted : t.foreground).child(name)).children(more ?? []))
        .when(Boolean(value), (el) => el.child(div().flex_none().text_size(10.5).text_color(warn ? t.working : t.muted).child(value))));
  }

  small(t, text) {
    return div().w_full().text_size(10.5).text_color(t.muted).child(text);
  }

  // An offer of the provider's. A click opens the sentence it was announced with, in quotes, and the next one closes it.
  offer(t, a, o) {
    if (!o.words) return this.line(t, o.name, o.value);
    const key = `${a.id}/${o.id}`, open = this.told === key;
    return this.line(t, o.name, o.value, { more: [Arrow(open, t.muted, settings().zoom ?? 1)] }).id(`agent-usage-offer-${key}`).cursor_pointer().hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => { this.told = open ? null : key; cx.notify(); })
      .when(open, (el) => el
        .when(Boolean(o.words.headline), (el) => el.child(div().text_size(10.5).font_semibold().child(o.words.headline)))
        .when(Boolean(o.words.text), (el) => el.child(this.small(t, `“${o.words.text}”`)))
        .child(div().text_size(10).text_color(t.dim).child(o.words.source)));
  }

  meter(t, a, m) {
    const fill = m.grey ? t.dim : m.risk ? color(m.risk) : m.level === "critical" ? t.blocked : m.level === "warning" ? t.working : color(a.fill);
    const lines = m.caption || m.forecast, limit = `${a.id}/${m.id}`;
    return v_flex().id(`agent-usage-${limit}`).mx(-6).px(6).py(4).gap(4).rounded(8).when(this.shown === limit, (el) => el.bg(t.hover))
      .on_mouse_move((e) => { this.row = { limit, box: e.bounds }; })
      .child(h_flex().gap(8).items_center()
        .child(div().flex_1().min_w(0).truncate().child(m.label))
        .child(div().flex_none().font_semibold().text_color(m.grey ? t.muted : t.foreground).child(m.percent === null ? "—" : `${m.percent}%`)))
      .child(div().relative().w_full()
        .child(h_flex().w_full().h(5).rounded(3).bg(t.input).overflow_hidden()
          .when(m.percent > 0, (el) => el.child(div().h(5).rounded(3).min_w(5).w(`${Math.min(100, m.percent)}%`).bg(fill))))
        // How much of the limit's time has passed. A bar that is past the notch fills faster than the time goes by.
        .when(m.passed !== null, (el) => el.child(div().absolute().top(-2).left(`${100 * m.passed}%`).ml(-1).w(2).h(9).rounded(1).bg(m.grey ? t.muted : t.foreground))))
      .when(Boolean(lines), (el) => el.child(h_flex().gap(4).text_size(10.5).text_color(t.muted).overflow_hidden()
        .child(div().flex_none().child(m.caption))
        .when(Boolean(m.forecast), (el) => el.child(div().flex_1().min_w(0).truncate().text_color(m.risk ? textColor(m.risk, !settings().dark) : t.working)
          .child(`${m.caption ? "· " : ""}${m.forecast}`)))));
  }
}
