# Agent usage

An item in the bottom bar with the plan limits of your coding agents, `S34 · W59 · F22` beside the provider's logo or the same as rings, a card that says when each one resets and when it will run out, and a chart of each. The card also has the tokens each account used and what they would cost. It repeats the menu bar item of [Agent Usage](https://github.com/avihut/agent-usage) and gets its numbers from that program's command.

![Agent usage](preview.png)

## What you see

1. **The item**, 20px high in a 28px bar, 11.8px type. For each account the provider's logo at 14px, from Herdr's program icons (Codex without the white tile it has there), then a letter for each limit in `muted` and its number in medium weight, with a `dim` dot between them. A number is in `foreground`, or in the color of its risk.
   - As rings, 18px instead of the letters and numbers: each limit is a ring that fills clockwise from the top, in the color its number has, over a track of 24% `foreground`. From the outside in: the weekly limit, the session, one model's. Three rings are 1.75px wide. A limit that isn't there leaves its room to the others, so two are 2.9px wide, and a lone one is the outer ring at 4px.
   - While something is wrong at the provider, a 7px dot at the top right of its logo, in the color of the worst: yellow for minor, orange for major, red for critical.
2. **The card**, 340px wide, over the item with its right edge on the item's. It's a pane of tinted glass, like macOS's own menu bar panels. For each account:
   - Before the first account, what is wrong at the providers now, the worst first and three at most. A rail 3px wide at the left in its color, "Claude: Slow answers from several models" in semibold, "Monitoring · minor · for 2h 06m" with the first word in the color, and the last message in `muted`, cut after 160 letters. Maintenance that has begun is there too, in grey.
   - A heading: the logo, the agent in semibold, the account's label in `muted`.
   - Each limit: its name at 12px and the percentage in semibold at the right, a round bar 5px high on `input`, and a 10.5px line in `muted`, "resets Sun 20:00", followed by "· runs out Sat 14:00" in the color of the risk. When it won't run out but gets close, "· about 90% by then".
   - On the bar a notch, 2 by 9px in `foreground`, where the time is between the last reset and the next: in the middle when half of the limit's time has passed. In `muted` on an old reading. None when the limit has no running window.
   - The bar has the accent color of the Mac. With a risk it has the risk's color, from yellow to red.
   - Over the limits the provider's offers that run now, "Up to 2x usage" at 12px with a small arrow and "ends Jan 4, 13:00" in `muted` at the right. Open, it has the announcement under it: its headline in semibold, its text in quotes in `muted`, and whose words they are in `dim`.
   - Under the limits the resets the account has saved, "2 saved Fable resets" and "until Feb 14, 10:30" in the same way, with what they refill in `muted` below.
   - Last the tokens and their cost, a table with 10px `dim` heads, "On this computer", "tokens" and "est. cost", and a line each for "Today", "7 days" and "30 days": "37.3M" and "$25.21" in semibold, right-aligned in columns of 64px.
   - **The glass**: `popover` with 13% of `foreground` in it (3% on light), 97% dense, 16px corners and the deepest shadow. A sheen of white on the upper half that fades down, 6% at the top, and a 1px edge of light inside the border, 45% white along the top and 22% along the bottom, that runs out around the corners, over a 1px line of 14% `foreground`. On dark, the colors on it go a quarter of the way to `foreground`, since the glass is lighter than `popover`. What lies on it is `foreground` thinned out: 68% for `muted` text, 50% for `dim`, 17% for the ground of a bar, 9% under a line that is open. Those have 8px corners, so that they run along the pane's, and the switch is a capsule.
3. At the bottom of the card "Updated 13:58", when all accounts were read at the same time, and a switch, Numbers or Rings.
4. **The chart**, a second card of the same width at the left of the first, its name level with the name of the limit it's about. It never ends below the first card, and one that is higher than the first card stands out at the top. The limit it's about has a `hover` ground in the card. In a window too narrow for both it's above.
   - Its name, and at the right "59% now".
   - A plot of 276 by 118px from the last reset to the next, with lines at 0, 50 and 100%. The limit in the accent color, 2px, over a faint area. Each model's part of it as a thinner line in the model's color. A line at now, then the forecast, dashed, in the color of the risk, with the percentage it ends at.
   - When it runs out before the reset: a red line there with its time in red below, and the rest hatched.
   - Under the plot a strip 4px high with the stretches of work, and the days, hours or dates.
   - The models in two columns, each with its part of the limit.
5. **A period's models**, a card in the chart's place. The period and at the right "37.3M tokens", then "≈ $25.21" at 18px in the middle over "at API list prices", and a table: the model with a dot in its color, input, cached, output and est. cost, 10.5px. Input is what was processed anew, cache writes included. Below, in `dim`, that this isn't what a plan costs.

## How it behaves

- Resting on the item for 0.12 s opens the card, and leaving both for 0.28 s closes it. A click keeps it open until the next one or a click elsewhere. **Agent usage** in the palette does the same.
- Resting on a limit in the card for 0.08 s opens its chart, and it stays while the pointer goes to it. With a chart open another limit takes 0.12 s, so one crossed on the way doesn't take over. A line of the tokens opens its models in the same way. On the chart a line follows the pointer, and the corner says "Tue 22:24 · 44%", "Fri 00:48 · about 77%" in the forecast, or on the strip "worked Tue 09:10–11:40 · 2h 30m". The models' parts are the ones at that time.
- A right-click on the item changes between numbers and rings. So do the switch and the palette. It's remembered.
- A click on something that is wrong opens its page. Only a status page read in the last half hour keeps its color. After that it's grey with "as of 11:10". Something without an impact, and maintenance, puts no dot in the bar. When everything is fine, nothing is said.
- A click on an offer shows its announcement, and the next one hides it. An offer and a reset go at the first reading after their end, also when the program itself hasn't noticed it.
- Saved resets that can't be listed say why: "Saved resets" in `muted` with "next check 20:55", or since when they can't be checked in `working` and "You may have one waiting." below. No line at all means that there are none, or that a person turned the question off.
- A reading that is stale is grey. One that is old also has its time, "as of Mon 13:58", and no forecast. No reading is a dash, never 0.
- "at API list prices" is followed by "· 1 unpriced" when a model has no list price. Its cost is a dash, and so is the total when no model has one. A day without tokens is 0 and $0.00. An account that has counted none in 30 days has no table. When the engine has stopped the lines are grey, and Today goes when its last count is from another day.
- Tokens that can't be read never hide the limits: the last ones stay.
- An account's error is in `blocked` over its limits, with the hint under it. In the item it's a `!`.
- Without the program the item is "Usage !" and the card shows the command that installs it, and without the engine the one that starts it. A click copies the command.
- The agents' statuses play no part. Nothing moves but the notch, a little at each reading.

## Built from

- `mods/agent-usage/item.js` is the item and its card, a plain class that any mod can hold. `lib.js` decides the words and colors and imports nothing, so Node can test it. `draw.js` paints the rings and the chart. `glass.js` has the glass, and other mods can use it as it is. `pointer.js` knows when the pointer has left. `main.js` makes the item a block of its own.
- `scripts/place.js` puts that block in a layout: in a row with the `status` block, or as a 28px bar at the end of the `work` column.
- From `herdr`: `exec`, `layout`, `nextCommand`, `run`, `settings`, `theme`, `window`. From `gpui-base`: `Popup`. From `gpui-kit`: `PathBuilder` and `window.paint_path`. `localStorage` for the look. Commands: `layout.resize`.
- Programs, every 30 seconds: `agent-usage accounts --raw`, `agent-usage harnesses --json`, and for each account that is on `agent-usage status --json --account <id>` and `agent-usage limits --json --account <id>`, and `agent-usage models --json --account <id>` without a range, with `--range 7d` and with `--range 30d`.

## Watch out

- A mod can't import from another mod's folder. A bar that wants the item needs its own copy of the six files, and `HERE` in `item.js` has to name their folder: a mod can't find out where it is, and a picture's path starts at Herdr's folder.
- A block in a row has a fixed width. Measure the item with `on_size_change`, find the block by its mod in `layout()`, since its id can be anything, and call `layout.resize`. Do it only when the width changes.
- Herdr reports no leave when the pointer goes straight out of the window, which is what happens at a bar on its bottom edge. `pointer.js` works it out from the last step.
- `limits --json` has all that the chart needs: `series`, `modelSeries`, `stretches` and `forecast.curve`. `history` is hundreds of kilobytes for each limit.
- The first reading in `series` is from before the reset, so it can be 92%. Leave out what is outside the window.
- The models' curves go on flat to the next reset. Cut them at the last reading. While the limit itself hasn't risen by 1% they are scaled to fill the chart and aren't percentages, so leave them out.
- Herdr stops a frame that takes long (50 to 100 ms by the clock, so sooner on a busy computer) and shows an error in place of the whole view: for a bar of your own, the whole bar. Timers and async steps are not stopped. So build a chart's curves in the timer that opens it and after a reading, give each curve to `add_polygon` in one call, and keep the built paths: every step of the pointer on the chart is a frame.
- A mod can't blur what is behind it in the window. `window_blur` in a layout is about the desktop behind the whole window. So the glass is dense: at 95% a terminal's letters still show through it, sharp.
- An element's `bg` takes no gradient, and a painted path with one needs the pane's size from `on_size_change`, so the first frame goes without it. The sheen is eight sheets of almost clear white instead, each longer than the one on it. An element with a border on one side only and rounded corners lets that border run out around them, which makes the edges.
- Numbers in path coordinates and line widths are window pixels: multiply them by `settings().zoom`. Percentages need nothing.
- An arc can't end where it starts, so a full ring is two.
- `toLocaleString` ignores its options in Herdr: 25.208 with two digits stays "25.208". Node does it right, so only a look shows it.
- `agent-usage models` without a range is today. With a range it stops with code 20 when nothing was counted in it, which is an answer and not an error. Add the total up from the models, since `activity` can be a moment newer.
- `agent-usage health` is only about the agent that has the focus in Agent Usage, whatever `--provider` says. `harnesses --json` has the `serviceStatus` of all of them. One without it has no status page, which isn't the same as being fine.
- A flex row that centers its children gives an empty one no height. Place a rail with `absolute()`.
- Offers and saved resets are in `status --json`, as `promotions` and `savedResets`. "None" is only `known` without groups and with an answer from the last day. Don't show the other states as nothing.
- An offer's sentence is the provider's text: show it as plain text in quotes.
- `image()` draws a faint square around a logo on light. `svg()` with a color doesn't, so it's the one for a logo of a single color.
- `accounts --json` is hundreds of kilobytes, with the whole activity. `--raw` is one line for each account. Find its columns by the names in the first line.
- `theme()` has no light or dark flag. `settings().dark` has it. The risk colors are made for dark, so as text on light they are multiplied by 0.62.
- The command can't tell that its engine died. A reading older than 90 minutes counts as old here.
- `toLocaleDateString` ignores its options in Herdr. Name the weekdays yourself.
- `herdr-app check` draws only the first frame, "loading", so `scripts/check.js` draws every state with made-up data, one chart to a frame.
- A screenshot of the window has the person's spaces and accounts in it. Make the preview from the made-up states.

## Done when

- `mise run test` and `mise run check` pass.
- The numbers are those of `agent-usage limits`.
- In a layout with a status bar, and in a copy of `main`, which has none, the item is at the bottom right and its card and a chart open over it without being cut off.
- With `agent-usage` out of the way, it says how to install it.
