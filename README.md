# Scavenge Commander

*[Leia em português](README.pt-BR.md)*

A mass-scavenging planner for **Tribal Wars**. You choose how long to scavenge and which troops to use. The script works out how to split the troops of all your villages across the scavenging options and shows the full plan. **You then send each batch with one click.** Nothing is sent automatically.

> Inspired by *Mass Scavenging* by Sophie "Shinko to Kuma". Written from scratch.

## Contents

- [What it does and what it doesn't](#what-it-does-and-what-it-doesnt)
- [Installation](#installation)
- [Quick start](#quick-start)
- [The panel, part by part](#the-panel-part-by-part)
  - [Summary bar](#summary-bar)
  - [Scavenging time](#scavenging-time)
  - [Troops and global reserve](#troops-and-global-reserve)
  - [Scavenging options](#scavenging-options)
  - [Priority (when there are spare troops)](#priority-when-there-are-spare-troops)
  - [Per-village reserve](#per-village-reserve)
  - [Saved profiles](#saved-profiles)
  - [Upcoming returns and alerts](#upcoming-returns-and-alerts)
  - [Calculate, batches and preview](#calculate-batches-and-preview)
- [How the calculation works](#how-the-calculation-works)
- [Differences from Mass Scavenging](#differences-from-mass-scavenging)
- [Fair play](#fair-play)
- [Languages](#languages)
- [Troubleshooting](#troubleshooting)
- [Development](#development)
- [Credits](#credits)

## What it does and what it doesn't

**It does:**
- Read the troops at home and the scavenging options of **all your villages**, even when they span several pages, respecting the selected group.
- Work out how many troops to send to each option so that no scavenge lasts longer than the chosen time.
- Show a summary and a preview, and split the squads into batches of up to 50, sent with one button.
- Tell you when a scavenge returns, with a countdown, a notice in the panel and in the tab title.

**It doesn't:**
- Send anything by itself. Every batch needs a click from you.
- Click, reload the page or repeat actions on its own.
- Use Premium Points for scavenging.
- Send noblemen, ever.
- Play sounds.

**Requirements:** a **Premium Account**. The mass scavenging screen, where the script runs, is a Premium feature.

## Installation

**On normal worlds:** install it from the in-game **Script Library** once it is approved. Scripts in the library are hosted by the game itself, and externally hosted scripts are not allowed there.

**Testing on the beta world (ZZ1, `zz1.tribalwars.works`):** until approval, you can load it from the CDN through the quick bar:

1. In the game, open the **quick bar** settings and add an entry.
2. Fill in the fields:
   - **Name:** `Scavenge Commander`, or any name you like.
   - **Target URL:**
     ```
     javascript:$.getScript('https://cdn.jsdelivr.net/gh/desdiogo/scavenge-commander@main/script.js');
     ```
   - **Image:** can be left empty.
   - **Open in new tab/window:** leave it **unchecked**.
3. Save.

**Pinned version (no cache):** `@main` can stay cached for up to 12 hours. To always load an exact version, replace `@main` with a commit hash (`@d332b81...`) or a version tag (`@v1.0.0`). Those links never change content.

**Game warning:** when you add the entry, Tribal Wars shows a standard warning. It reminds you that a script has access to your account and that external scripts can change without you noticing. Only use scripts from authors you trust. With the link pinned to a commit or a tag, the code you run never changes.

**Game rules:** on normal worlds, only use scripts approved in the Script Library. The CDN link above is only for testing on the beta server.

## Quick start

1. Click the quick bar entry. If you are not on the mass scavenging screen, the script takes you there. Click it again to open the panel.
2. Pick the time: **Short cycle (2h)**, **Medium cycle (4h)**, **Sleep (8h)** or a custom time.
3. Pick the troops, for example with the **Attack**, **Defense** or **All** buttons, and adjust the reserve.
4. Click **Calculate**. The summary, the send button and the preview appear. Nothing has been sent yet.
5. Click **Send batch 1 of N**. The button moves on to the next batch: click it again until every batch is sent.

Settings are saved in your browser and come back the next time you open the panel.

## The panel, part by part

### Summary bar

At the top of the panel, refreshed on every **Calculate**. It shows:

| Item | Meaning |
|---|---|
| Wood / Clay / Iron | Estimated total the round will bring, split between the three resources. |
| All back at | Server time when the last scavenge of the plan returns, i.e. when every squad is back home. |
| Villages | How many villages send at least one squad. |
| Squads | Total squads (one per village and option). |
| Batches | How many batches the squads are split into (up to 50 squads each), i.e. how many clicks it takes to send everything. |

### Scavenging time

Sets the **maximum duration** of each scavenge. No scavenge in the plan lasts longer than this.

| Button | Time | When to use it |
|---|---|---|
| Short cycle | 2h | You'll be online and want to scavenge several times. |
| Medium cycle | 4h | General use during the day. |
| Sleep | 8h | To keep scavenging while you are away or asleep. |
| Custom | `hh:mm` | Any time, e.g. `03:30`. Minutes from 00 to 59. |

The button for the time in use is highlighted. Typing a time in the custom field works the same as clicking a button.

**Invalid time:** if the format is wrong (e.g. `3h`, `02:75` or `00:00`), "Invalid time" appears under the field. The script keeps the last valid time and **Calculate** doesn't run.

**Minimum time:** every scavenge has a minimum duration that depends on the world speed. It comes from the page parameters `duration_initial_seconds` (30 minutes) × `duration_factor`. On a speed-1 world it is about 30 minutes. On ZZ1 (x8) it is about 9min30s. The panel shows this minimum under the field, counting only the ticked options. If the chosen time is shorter, **Calculate** says "Time too short" and doesn't build a plan.

**Short or long time?** Short runs bring **more resources per hour**, but you have to send more often. Long runs bring less per hour, but cover the time you are not playing.

### Troops and global reserve

The table lists every unit that can scavenge on the current world.

- **Use:** tick the units that may be sent. Unticked units always stay home.
- **Reserve** (the global reserve): how many of that unit stay home **in every village**. Hover the column header to see this explanation in the panel. Example: with a reserve of 500 spear fighters, a village with 2,000 spear fighters can send at most 1,500.

The profile buttons tick units in one go:

| Profile | Units | Purpose |
|---|---|---|
| **Attack** | Axeman, Light cavalry, Mounted archer | Uses offensive troops only and keeps the defense home. |
| **Defense** | Spear fighter, Swordsman, Archer | Uses defensive troops only and keeps the offense ready. |
| **All** | Every unit that scavenges, except the paladin | Brings the most resources. |

These buttons only tick the boxes. The reserve doesn't change and nothing is sent.

- **Never send the paladin:** ticked by default. With this option on, the paladin never leaves, even if its "Use" box is ticked.
- **Noblemen** are never sent. There is no option to change that.
- Militia, scouts, rams and catapults don't scavenge, so they are not listed.

### Scavenging options

These are the game's 4 scavenging levels, the same as on the mass scavenging screen: **Lackadaisical Looters**, **Humble Haulers**, **Clever Collectors** and **Great Gatherers** (in Portuguese: Pequena Coleta, Média Coleta, Grande Coleta, Extrema Coleta).

| Option | Loot factor | Difference |
|---|---|---|
| 1 – Lackadaisical Looters | 10% of carry | Accepts the most troops for the same time, but brings the least per troop. |
| 2 – Humble Haulers | 25% of carry | |
| 3 – Clever Collectors | 50% of carry | |
| 4 – Great Gatherers | 75% of carry | Brings the most per troop, but accepts less carry for the same time. |

The factors shown are the game's defaults. The script uses whatever values the page provides.

- Tick the options the script may use. Unticking one means the script never sends troops to it.
- Even when ticked, an option is skipped in a village when it is **locked** (not unlocked yet) or **running** (a scavenge is already out).
- This is checked village by village. A village with all 4 options unlocked gets up to 4 squads, and one with only 2 unlocked gets up to 2.

### Split between options

Decides how a village's troops are split between its free options.

| Mode | What it does | When to use it |
|---|---|---|
| **All return together** (default) | Gives each option the carry that makes them all last the same time, so they come back at about the same moment. If the troops don't fill the chosen time, everything comes back **earlier**. If there are spare troops, each option is filled up to the chosen time. | You want to send everything again in one go. The round is shorter, so you can send more often. |
| **Most loot (fill the highest first)** | Fills Great, then Clever, Humble and Lackadaisical, each up to the chosen time. | You can't come back soon (e.g. overnight) and want the most from a single round. The options return at different times. |

Example (speed x8 world, 2 h, 1,000 spear fighters, 500 swordsmen and 200 light cavalry, all 4 options free): *All return together* brings everything back in about **1h03**. *Most loot* brings more in this one round, but three options take the full **2h** and the fourth only 16 minutes.

Whole units and rounding down can leave a gap of a few seconds between the options. The chosen time is never exceeded.

### Priority (when there are spare troops)

For the chosen time, each option only accepts a maximum carry. When a village has **more troops than that carry**, the priority decides which troops go and which stay home.

| Mode | How it picks | Advantage | When to use it |
|---|---|---|---|
| **Highest carry first** | Starts with the units that carry the most (light cavalry 80, mounted archer and heavy cavalry 50, spear fighter 25...). | Sends **fewer units** for the same carry, so more troops stay home. | Default. Good for keeping as many troops available as possible. |
| **Cheapest to replace first** | Starts with the units with the lowest cost (wood + clay + iron) per point of carry. Spear fighters are usually the cheapest. | Risks the cheaper troops. The expensive ones stay home. | When you want to protect expensive troops such as cavalry. |
| **Proportional** | Sends the **same fraction** of every ticked unit (e.g. 40% of each) and fills the leftover space with the highest-carry units. | The troops at home stay balanced. | When you want every village to keep a bit of everything. |

**Example:** an option accepts 4,000 carry and the village has 1,000 spear fighters (25,000 carry) and 100 light cavalry (8,000).
- *Highest carry first:* sends 50 light cavalry (4,000). 50 light cavalry and all 1,000 spear fighters stay home.
- *Cheapest to replace first:* sends 160 spear fighters (4,000). 840 spear fighters and all 100 light cavalry stay home.
- *Proportional:* sends about 12% of each: 121 spear fighters and 12 light cavalry (3,985). The space left over is too small for one more unit.

When troops **run short**, every available troop goes anyway, and the priority makes little difference.

### Per-village reserve

Keeps a **different** amount at home in specific villages. Write one village per line, with the coordinate followed by the units:

```
500|500 spear=1000 sword=200
501|498 light=300
# lines starting with # are ignored
```

More examples:

| Line | What it does |
|---|---|
| `500\|500 spear=1000 sword=200` | In village 500\|500, keeps 1,000 spear and 200 sword. |
| `501\|498 light=300` | In 501\|498, keeps 300 light cavalry. Other units follow the global reserve. |
| `502\|497 spear=0` | In 502\|497, all spear may go, even with a global spear reserve. |
| `503\|500 spear:500, axe:2000; light:100` | `:` instead of `=`, and commas or semicolons as separators, also work. |
| `504\|501 Spear = 800` | Spaces around `=` and upper case also work. |
| `505\|502 archer=300 marcher=50` | Archers and mounted archers: **only on worlds with archers**. |

- For the units on the line, this reserve **replaces** the global reserve. Units not on the line keep the global reserve.
  - Example: with a global reserve of 500 spear and 500 sword and the line `500|500 spear=1000`, village 500|500 keeps 1,000 spear and 500 sword.
- Accepts `=` or `:` (`spear:1000`) and separates units with spaces, commas or semicolons. Upper or lower case doesn't matter.
- A line with an error is ignored **whole**, and the panel shows the line number and the reason below the box:

  | Message | What to fix |
  |---|---|
  | "Line 2 ignored: start with the village coordinate." | The line must start with `xxx\|yyy`. E.g. `spear=500` alone is not valid. |
  | "Line 2 ignored: "spear1000" is not in the unit=amount format." | The `=` or `:` is missing. Write `spear=1000`. |
  | "Line 2 ignored: the unit "archer" does not exist in this world. Use: …" | The code is wrong or the unit does not exist on this world. The message lists the valid codes. |

- **Worlds without archers:** `archer` and `marcher` only work on worlds with archers. On other worlds the whole line is ignored, other units included. If you copy your rules from one world to another, remove them.
- If the script can't find a village's coordinate, the per-village reserve doesn't apply to it. A warning then shows how many villages are affected.

Unit codes:

| Code | Unit | Default carry |
|---|---|---|
| `spear` | Spear fighter | 25 |
| `sword` | Swordsman | 15 |
| `axe` | Axeman | 10 |
| `archer` | Archer | 10 |
| `light` | Light cavalry | 80 |
| `marcher` | Mounted archer | 50 |
| `heavy` | Heavy cavalry | 50 |
| `knight` | Paladin | 100 |

The panel's table shows only the units that exist on the world. Use only the codes listed there.

### Saved profiles

Store **all sending settings** under a name: time, ticked units, global reserve, per-village reserve, paladin option, scavenging options, split between options and priority.

- **Save:** type a name and click. An existing name is overwritten.
- **Load:** pick the profile in the list and click. The settings are filled into the panel.
- **Delete:** removes the selected profile.

Profiles only fill in settings. To send, you still click **Calculate** and then the batches. Language is not part of profiles.

**Troop profiles vs. saved profiles:** the Attack/Defense/All buttons only tick units. A saved profile stores everything, e.g. "Night", with 8h, a bigger reserve and defensive troops only.

### Upcoming returns and alerts

- **Next return:** village and option of the next scavenge to return, with a countdown and the time.
- **List:** the next 10 scavenges to return.
- When it opens, the panel only knows the scavenges on the page you are viewing. After **Calculate**, it knows those of every page, and squads sent from the panel are added too.
- **Notice in the panel:** when a scavenge returns, a yellow bar says how many returned, with an **OK** button to close it.
- **Tab title notice:** when a scavenge returns, the tab title gets `(!) Scavenge returned`. It goes back to normal when you click the panel or **OK** on the notice.
- Alerts **only inform**. They never send, click or reload anything.
- The tab must stay open for the alerts to work.

### Calculate, batches and preview

- **Calculate** reads every village page again and builds the plan. **It sends nothing.**
- After calculating, the squads are split into batches of up to 50, and **one button** appears: **Send batch 1 of N (X squads)**. One click sends one batch.
- After each batch the button moves on to the next one (**Send batch 2 of N**…). It waits for your next click: nothing is sent by itself.
- The button stays locked while a batch is being sent and for about 1 second after it, so a double click does not send two batches.
- Above the button, a line shows the progress: *X of N batches sent*. It is plain text, so screen readers announce it too.
- When everything is sent, the button is replaced by *All batches have been sent*. If the game refused some squads, the panel says how many.
- If a batch fails, the rest are **blocked** and the button disappears. Click **Calculate** again to build a new plan from fresh data.
- If you change **any setting** after calculating, the button disappears until you calculate again. That way an old plan is never sent.
- If the selected group has no villages, it says so and asks you to pick another group on the mass scavenging screen. The "Plan ready" notice only appears when there is something to send.
- It also shows how many villages were skipped and why: no available troops, less than 10 population to send, no rally point, or no free option.
- **Show preview** opens a table with, per village: the troops for each option, total carry, estimated loot and return time. Locked and running options are marked. With many villages, the table scrolls inside a box (about 400 px tall) and its header stays visible. If the preview is open when you click **Calculate** again, it stays open and shows the new plan.

## How the calculation works

For each village:

1. **Available troops** = troops at home − reserve (the per-village reserve replaces the global one for the units it names). Only ticked units count. The paladin only counts if "Never send the paladin" is off, and the nobleman never does.
2. **Possible options:** unlocked, free and ticked.
3. **Maximum carry of each option** for the chosen time, using the game's formula and the values from the page itself. World speed is never hard-coded, so it works on any world.
   ```
   duration = ((carry² × 100 × loot_factor²) ^ exponent + initial_seconds) × duration_factor
   ```
4. **Filling:** options are filled from the one that brings the most to the one that brings the least (4 → 3 → 2 → 1), in the chosen priority order.
   - *All return together:* the script finds the shortest time (never more than the chosen one) at which the free options together can carry all available troops, and each option gets its maximum carry for that time. Units that didn't fit (whole units only) go into any room left up to the chosen time.
   - *Most loot:* each option gets troops up to its maximum carry for the chosen time.
5. **At least 10 population per squad:** the game refuses smaller squads (e.g. 10 spear fighters, 3 light cavalry, 2 heavy cavalry or 1 paladin). If a squad would be smaller, the script stops using the option that brings the least and splits the troops again between the better ones. A village with less than 10 population to send is skipped.
6. **Always rounded down:** no scavenge exceeds the time.
7. **Unit carry:** comes from the game and is multiplied by the **village carry factor** (`unit_carry_factor`), which changes with paladin skills and haul flags, for example.
8. **Estimated loot** = carry × the option's loot factor, split into three equal parts for each squad, like the game does. Wood and clay get a third rounded to the nearest whole number, and iron gets the rest. For example, 40 → 13 wood, 13 clay, 14 iron; 9,302 → 3,101 wood, 3,101 clay, 3,100 iron. It is an estimate.

## Differences from Mass Scavenging

| | Mass Scavenging v2.0 | Scavenge Commander |
|---|---|---|
| Time | Two times, one for offense and one for defense, picked by the troop type each village has most of. | One time for every village, with ready buttons (2h/4h/8h) and a custom time. |
| Troop selection | A box per unit. | A box per unit plus 1-click profiles (Attack, Defense, All). |
| Reserve | One global reserve per unit. | Global reserve plus a **per-village reserve** (by coordinate). |
| Paladin | Can be ticked like any unit. | **Never send** option, on by default. Noblemen never. |
| Spare troops | Fixed send order chosen by the user. | **3 priority modes:** highest carry, cheapest to replace, proportional. |
| Too few troops | By default spreads troops across the options so they return together, with an option to prioritise the best ones. | Same choice: **All return together** (default) or **Most loot**. |
| Unit carry | Default values × village carry factor. | Read from the game when possible × village carry factor. |
| Loot factor | Hard-coded. | Read from the page, with the defaults as fallback. |
| Carry limit when sending | None (very high `carry_max`). | The squad's exact carry, an extra guarantee that the time is never exceeded. |
| Premium Points | Optional button that sends with the Premium version of scavenging, which raises the haul but spends Premium Points on every send. | Never spends Premium Points: every send is a normal scavenge. It only needs the Premium Account to open the mass scavenging screen. |
| Summary before sending | — | Bar with estimated resources, when everything is back, villages, squads and batches. |
| Preview | Shows the squads of a batch. | Collapsible table with troops, carry, loot and return per village. |
| Timer and alerts | — | Upcoming returns, countdown, panel and tab title notice (no sound). |
| Saved profiles | Saves one configuration. | Several named profiles (save, load, delete). |
| Languages | Several UI languages. | Portuguese (Brazil) and English, auto-detected with a selector. |

## Fair play

- Every send needs a click from you. No timer, loop or event sends, clicks or reloads anything.
- Requests to the game, both page reads and sends, are at least **200 ms** apart (at most 5 per second).
- No external libraries or files. The script is plain JavaScript and uses only the game's own functions to send.
- Settings are stored only in your browser (`localStorage`, key `scavengeCommander_v1`).

## Languages

| Language | Code |
|---|---|
| English | `en` |
| Português (Brasil) | `pt-BR` |

The language is picked like this:
1. your choice in the panel's **Language** selector, if you made one;
2. otherwise, Portuguese if the site ends in `.com.br` (the Brazilian server);
3. otherwise, English (the beta world ZZ1 included).

The choice in the selector is saved, so you only pick it once.

Scavenging option names follow the panel language, even on a server in another language (such as ZZ1, in English).

Want another language? Translations are a single dictionary inside `script.js`. See section 8 of [`CLAUDE.md`](CLAUDE.md).

## Troubleshooting

| Symptom | What to do |
|---|---|
| Options show as "Option 1, 2, 3, 4" and/or "Could not read the data" appears | The script could not read the page data. Run `ScavengeCommander.debug()` in the Console (F12) and open an issue with the result. It only shows field names and counts, not your account data. |
| "The game is asking for the bot check" | Solve the check in the game and click **Calculate** again. |
| "Time too short" | The chosen time is shorter than the shortest possible scavenge on the world. Use a time equal to or longer than the minimum shown under the time field. |
| "No squad can be sent with these settings" | Check that units are ticked, the reserve isn't too high, and options are ticked and unlocked. |
| The send button disappeared | A setting changed after calculating, or a batch failed. Click **Calculate** again. |
| "Unknown coordinates..." | The script couldn't find the coordinates of some villages, so the per-village reserve doesn't apply to them. The global reserve still does. |
| The old link keeps loading the previous version | `@main` is cached. Use the link with the commit hash or the version tag. |

## Development

See [`CLAUDE.md`](CLAUDE.md) for the full specification, rules, algorithm and testing checklist.

**Testing with few villages:** to see several batches with only a few villages, run `ScavengeCommander.setBatchSize(1)` in the Console (F12), then click **Calculate**. Each batch then has a single squad, and the panel shows a "test mode" notice. The value is not saved: reload the page to go back to 50.

## Credits

Inspired by *Mass Scavenging v2.0* by Sophie "Shinko to Kuma". No code was copied from it.
