# Agent usage for Herdr

![The item and its card, with several accounts and with one](preview.png)

The plan limits of your coding agents in [Herdr](https://herdr.dev)'s bottom bar: `✳ S34 · W59 · F22`. It's [Agent Usage](https://github.com/avihut/agent-usage)'s menu bar item, inside Herdr.

- **Point at it** for a card with each limit: how much is used, when it resets, and when it will run out at your current pace. A click keeps the card open, and so does **Agent usage** in the command palette.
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

If you have a mod that draws your bar, it can hold the item anywhere among its own. Copy `item.js`, `lib.js` and `pointer.js` into an `agent-usage` folder inside that mod (`mise run embed <mod>` does it), then:

```js
import { Usage } from "./agent-usage/item.js";
// in init(_props, cx)
this.usage = new Usage(cx);
// in render(), among the bar's items
.child(this.usage.item())
```

The mod and its block aren't needed then.

## What it runs

Every 30 seconds while the window shows, on this computer: `agent-usage accounts --raw`, then `agent-usage status --json` and `agent-usage limits --json` for each account. They answer from a file that Agent Usage's engine keeps. The mod itself never signs in, reads a credential, uses the network or stores anything.

The limits are the ones this computer's Agent Usage knows, also while you work in a space on another machine.

## Work on it

```sh
daft clone https://github.com/avihut/herdr-agent-usage && cd herdr-agent-usage/master
mise run test      # what it decides: words and colors, and where it goes in a layout
mise run check     # loads it in Herdr and draws each of its states, in dark and light
mise run install   # copies it into ~/.config/herdr-app/mods
mise run place <layout>
mise run embed <mod>
```

[RECIPE.md](RECIPE.md) describes it well enough to build again from scratch. MIT licensed.
