# Agent usage

A panel at the bottom of the sidebar with the plan limits of your coding agents: how much of each is used, when it resets and when it will run out. It repeats the look of the menu bar panel of [Agent Usage](https://github.com/avihut/agent-usage) and gets its numbers from that program's command.

![Agent usage](preview.png)

## What you see

It's made for a 268px sidebar, on `chrome` with a 1px `border` line on top.

1. **Header, 34px.** "Usage" at 11.5px in `dim`, like the names of Herdr's own lists. At the right the agent's sign in its own color and its name in `muted`, while there is one account, then a 12px chevron.
2. **A limit, 47px.** Its name at 12px and the percentage in semibold at the right. Under them a bar, 4px high and round, on `input`. Then a 10.5px line in `muted`: "resets Sun 20:00", followed by "· runs out Sat 14:00" in the color of the risk.
   - The bar has the accent color of the Mac. With a risk it has the risk's color, from yellow to red.
3. **Several accounts.** Each has a 24px line of its own: sign, agent, and the account's label in `muted`.
4. **Folded, 34px.** The menu bar's line: the sign, then `S34 · W59 · F22` with the letters in `dim` and the numbers in `foreground` or the risk's color. With several accounts "Usage" gives up its place.
5. **A narrow sidebar**, under 160px: an 18px row for each limit, the letter in the agent's color and the number.

## How it behaves

- A click on the header folds and unfolds it, and so does **Fold or unfold agent usage** in the palette. It's remembered.
- Pointing at a limit says where it will be at the reset, or when it runs out and what going over would cost.
- A reading that is stale is grey. One that is old also has its time, "as of Mon 13:58", and no forecast. No reading is a dash, never 0%.
- An account's error is in `blocked` above its limits, with the hint under it. Folded, it's a `!`.
- Without the program it shows the command that installs it, and without the engine the one that starts it. A click copies the command.
- The agents' statuses play no part. Nothing moves.

## Built from

- One block, `{ "mod": "agent-usage" }` with a `px` size, in a column. `scripts/place.js` adds it to a layout.
- `mods/agent-usage/lib.js` decides the words, colors and heights and imports nothing, so Node can test it. `main.js` draws. Two chevrons are its only art.
- From `herdr`: `exec`, `layout`, `nextCommand`, `run`, `settings`, `theme`, `window`. Commands: `layout.resize`.
- Programs, every 30 seconds: `agent-usage accounts --raw`, and for each account that is on `agent-usage status --json --account <id>` and `agent-usage limits --json --account <id>`.

## Watch out

- A block has a fixed height. Work out the height from what is shown, find the block by its mod in `layout()`, since its id can be anything, and call `layout.resize`. Do it only when the wanted height changes, or it fights a person dragging the edge.
- `accounts --json` is hundreds of kilobytes, with the whole activity. `--raw` is one line for each account. Find its columns by the names in the first line.
- `theme()` has no light or dark flag. `settings().dark` has it. The risk colors are made for dark, so as text on light they are multiplied by 0.62.
- The words come from the command (`resetCaption`, `forecast.caption`). The caption also has the cost of going over, which doesn't fit: cut it at the first " · " and put all of it in the tooltip.
- The command can't tell that its engine died. A reading older than 90 minutes counts as old here.
- `toLocaleDateString` ignores its options in Herdr. Name the weekdays yourself.
- `herdr-app check` draws only the first frame, "loading", so `scripts/check.js` draws every state with made-up data.
- A screenshot of the window has the person's spaces and accounts in it. Make the preview from the made-up states.

## Done when

- `mise run test` and `mise run check` pass.
- The numbers are those of `agent-usage limits`.
- Folding leaves a 34px line, and unfolding gives back all the rows with none cut off.
- At a sidebar width of 76px each limit is a letter and a number, and at 268px it's as it was.
- With `agent-usage` out of the way, it says how to install it.
