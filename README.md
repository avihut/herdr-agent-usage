# Agent usage for Herdr

![The panel with one account, with several, and folded](preview.png)

A small panel at the bottom of [Herdr](https://herdr.dev)'s sidebar with the plan limits of your coding agents. It's the menu bar panel of [Agent Usage](https://github.com/avihut/agent-usage), made small: how much of each limit is used, when it resets, and when it will run out at your current pace.

- **The same colors as the menu bar.** A bar has your Mac's accent color while the forecast is fine, and goes from yellow to red as running out gets likelier.
- **Folds to one line**, `✳ S34 · W59 · F22`, with a click on its header or **Fold or unfold agent usage** in the command palette. It remembers which you chose.
- **All the accounts you switched on** in Agent Usage: Claude Code, Codex and the others, each under its own name.
- **Takes only the room it needs**, and follows as limits come and go. In a narrow sidebar it shows a letter and a number for each limit.
- **Says when a number is old.** An old reading turns grey with the time it was taken, and an account that is signed out says so.
- Point at a limit to see where it will be at the reset, or what going over would cost.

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

It adds one block above the sidebar's last one, and leaves a copy of the layout as it was beside it. To do it by hand, add this to the `children` of the column you want it in:

```json
{ "id": "agent-usage", "type": "block", "content": { "mod": "agent-usage" }, "size": { "px": 34 } }
```

To remove it, delete that block and the `mods/agent-usage` folder.

## What it runs

Every 30 seconds while the window shows, on this computer: `agent-usage accounts --raw`, then `agent-usage status --json` and `agent-usage limits --json` for each account. They answer from a file that Agent Usage's engine keeps. The mod itself never signs in, reads a credential or uses the network, and it stores only whether it's folded.

The limits are the ones this computer's Agent Usage knows, also while you work in a space on another machine.

## Work on it

```sh
daft clone https://github.com/avihut/herdr-agent-usage && cd herdr-agent-usage/master
mise run test      # what it decides: words, colors, heights
mise run check     # loads it in Herdr and draws each of its states, in dark and light
mise run install   # copies it into ~/.config/herdr-app/mods
mise run place <layout>
```

[RECIPE.md](RECIPE.md) describes it well enough to build again from scratch. MIT licensed.
