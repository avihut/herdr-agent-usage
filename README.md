# Agent usage for Herdr

![The item with its card and a chart, and as rings with several accounts](preview.png)

The plan limits of your coding agents in [Herdr](https://herdr.dev)'s bottom bar: `S34 · W59 · F22` beside the provider's logo, or the same as rings. It's [Agent Usage](https://github.com/avihut/agent-usage)'s menu bar item, inside Herdr.

- **Point at it** for a card with each limit: how much is used, when it resets, and when it will run out at your current pace. The notch on a bar is how much of the limit's time has passed, so a bar that is past its notch fills faster than the time goes by. A click keeps the card open, and so does **Agent usage** in the command palette.
- **Point at a limit in the card** for its chart: how it filled since the last reset, which models filled it, when you worked, and the forecast up to the next reset. Point at the chart for the time and the percentage there.
- **What is wrong at the provider right now**, from its status page: a colored dot on its logo in the bar, and in the card what it is, how bad, for how long, and the last thing they said. A click opens the page.
- **Offers and saved resets**, for each account that has them: an offer like "Up to 2x usage" with its end, over the limits, and the limit resets you have saved, with what each one refills and until when, under them. A click on an offer shows the announcement.
- **Tokens and what they would cost**, under each account's limits: today, 7 days and 30 days. Point at one for its models, with input, cached and output tokens and the estimated cost of each. The cost is an estimate at the API's list prices, not what your plan costs, and a model without a list price has a dash.
- **Numbers or rings.** Right-click the item to change it, or use the switch in the card, or **Agent usage: numbers or rings** in the command palette. The outer ring is the weekly limit, then the session, and one model's limit in the middle. The fewer there are, the wider they get.
- **Cards of tinted glass**, like macOS's own menu bar panels, in the colors of your Herdr theme, dark or light.
- **The same colors as the menu bar.** A bar has your Mac's accent color while the forecast is fine, and goes from yellow to red as running out gets likelier.
- **All the accounts you switched on** in Agent Usage: Claude Code, Codex and the others.
- **Says when a number is old.** An old reading turns grey with the time it was taken, and an account that is signed out says so.

## Install

You need Agent Usage's command line tools:

```sh
brew install avihut/tap/agent-usage
agent-usage daemon install
```

If you have its menu bar app, the engine already runs, and only the first line is needed.

Then copy the mod. `mod.json` goes first on purpose: without it Herdr would dock the mod into your layout.

```sh
git clone https://github.com/avihut/herdr-agent-usage && cd herdr-agent-usage
to=~/.config/herdr-app/mods/agent-usage
mkdir -p $to && cp mods/agent-usage/mod.json $to/ && cp -R mods/agent-usage/. $to/
```

Last, give it a place in your layout. Herdr's own layouts can't be changed, so duplicate yours first (**Duplicate layout** in the command palette). Then, with [Node](https://nodejs.org):

```sh
node scripts/place.js <layout>
```

It goes at the right end of the status bar. A layout without a status bar gets a 28px bar at the bottom for it. The layout as it was is kept beside it. To do it by hand, add this block to a bar's row:

```json
{ "id": "agent-usage", "type": "block", "content": { "mod": "agent-usage" }, "size": { "px": 160 } }
```

To remove it, take the block out of the layout and delete the `mods/agent-usage` folder.

### In a bar of your own

If you have a mod that draws your bar, it can hold the item anywhere among its own. `mise run embed <mod>` copies what it needs into an `agent-usage` folder inside that mod. By hand that's `item.js`, `lib.js`, `draw.js`, `glass.js`, `pointer.js` and `codex.svg`, and `HERE` at the top of `item.js` has to name the new folder. Then:

```js
import { Usage } from "./agent-usage/item.js";
// in init(_props, cx)
this.usage = new Usage(cx);
// in render(), among the bar's items
.child(this.usage.item())
```

The mod and its block aren't needed then.

## What it runs

Every 30 seconds while the window shows, on this computer: `agent-usage accounts --raw` and `agent-usage harnesses --json`, then `agent-usage status --json`, `agent-usage limits --json` and `agent-usage models --json` (for today, 7 days and 30 days) for each account. They answer from a file that Agent Usage's engine keeps. The mod itself never signs in, reads a credential or uses the network. It stores one thing, in Herdr: numbers or rings.

Offers and saved resets are what Agent Usage found out about the account. The mod only shows them, it can't use a reset. The models in a chart, the tokens and their cost come from the sessions on this computer. The limits are the ones this computer's Agent Usage knows, also while you work in a space on another machine.

## Work on it

```sh
daft clone https://github.com/avihut/herdr-agent-usage && cd herdr-agent-usage/master
mise run test      # what it decides: words, colors and chart data, what hovering opens, and where it goes in a layout
mise run check     # loads it in Herdr and draws each of its states, in dark and light
mise run install   # copies it into ~/.config/herdr-app/mods
mise run place <layout>
mise run embed <mod>
```

[RECIPE.md](RECIPE.md) describes it well enough to build again from scratch. MIT licensed. The logos belong to their companies. They are Herdr's own program icons and not in this repo, except for Codex: `codex.svg` is [LobeHub's icon](https://lobehub.com/icons) (MIT, the notice is in the file) without its white tile.
