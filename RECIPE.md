# Agent usage

An item in the bottom bar with the plan limits of your coding agents, `✳ S34 · W59 · F22`, and a card that says when each one resets and when it will run out. It repeats the menu bar item of [Agent Usage](https://github.com/avihut/agent-usage) and gets its numbers from that program's command.

![Agent usage](preview.png)

## What you see

1. **The item**, 20px high in a 28px bar, 11.8px type. For each account the agent's sign in its own color, then a letter for each limit in `muted` and its number in medium weight, with a `dim` dot between them. A number is in `foreground`, or in the color of its risk.
2. **The card**, 340px wide, over the item with its right edge on the item's. On `popover` with a 1px `border`, 8px corners and a shadow. For each account:
   - A heading: the sign, the agent in semibold, the account's label in `muted`.
   - Each limit: its name at 12px and the percentage in semibold at the right, a round bar 5px high on `input`, and a 10.5px line in `muted`, "resets Sun 20:00", followed by "· runs out Sat 14:00" in the color of the risk. When it won't run out but gets close, "· about 90% by then".
   - The bar has the accent color of the Mac. With a risk it has the risk's color, from yellow to red.
3. At the bottom "Updated 13:58", when all accounts were read at the same time.

## How it behaves

- Resting on the item for 0.2 s opens the card, and leaving both for 0.3 s closes it. A click keeps it open until the next one or a click elsewhere. **Agent usage** in the palette does the same.
- A reading that is stale is grey. One that is old also has its time, "as of Mon 13:58", and no forecast. No reading is a dash, never 0.
- An account's error is in `blocked` over its limits, with the hint under it. In the item it's a `!`.
- Without the program the item is "Usage !" and the card shows the command that installs it, and without the engine the one that starts it. A click copies the command.
- The agents' statuses play no part. Nothing moves.

## Built from

- `mods/agent-usage/item.js` is the item and its card, a plain class that any mod can hold. `lib.js` decides the words and colors and imports nothing, so Node can test it. `pointer.js` knows when the pointer has left. `main.js` makes the item a block of its own.
- `scripts/place.js` puts that block in a layout: in a row with the `status` block, or as a 28px bar at the end of the `work` column.
- From `herdr`: `exec`, `layout`, `nextCommand`, `run`, `settings`, `theme`, `window`. From `gpui-base`: `Popup`. Commands: `layout.resize`.
- Programs, every 30 seconds: `agent-usage accounts --raw`, and for each account that is on `agent-usage status --json --account <id>` and `agent-usage limits --json --account <id>`.

## Watch out

- A mod can't import from another mod's folder. A bar that wants the item needs its own copy of the three files.
- A block in a row has a fixed width. Measure the item with `on_size_change`, find the block by its mod in `layout()`, since its id can be anything, and call `layout.resize`. Do it only when the width changes.
- Herdr reports no leave when the pointer goes straight out of the window, which is what happens at a bar on its bottom edge. `pointer.js` works it out from the last step.
- `accounts --json` is hundreds of kilobytes, with the whole activity. `--raw` is one line for each account. Find its columns by the names in the first line.
- `theme()` has no light or dark flag. `settings().dark` has it. The risk colors are made for dark, so as text on light they are multiplied by 0.62.
- The command can't tell that its engine died. A reading older than 90 minutes counts as old here.
- `toLocaleDateString` ignores its options in Herdr. Name the weekdays yourself.
- `herdr-app check` draws only the first frame, "loading", so `scripts/check.js` draws every state with made-up data.
- A screenshot of the window has the person's spaces and accounts in it. Make the preview from the made-up states.

## Done when

- `mise run test` and `mise run check` pass.
- The numbers are those of `agent-usage limits`.
- In a layout with a status bar, and in a copy of `main`, which has none, the item is at the bottom right and its card opens over it without being cut off.
- With `agent-usage` out of the way, it says how to install it.
