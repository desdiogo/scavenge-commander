# Scavenge Commander

*[Leia em português](README.pt-BR.md)*

A mass-scavenging planner for **Tribal Wars**. It calculates the best way to split your troops across scavenging options for the time you choose and shows the full plan. **You then send each batch with one click.** Nothing is sent automatically.

> Inspired by *Mass Scavenging* by Sophie "Shinko to Kuma". Written from scratch.

## Features

- **One-click presets**: Short cycle (2h), Medium cycle (4h), Sleep (8h), or a custom `hh:mm` time.
- **Troop profiles**: Attack (axe, light cavalry, mounted archer), Defense (spear, sword, archer), All (everything except the paladin). Save your own named profiles, then load or delete them.
- **Safety reserve**: keep a minimum of each unit at home in every village, plus per-village rules by coordinate (`500|500 spear=1000 sword=200`). Option to never send the paladin. Nobles are never sent.
- **Unit priority** when you have more troops than needed: highest carry first, cheapest to replace first, or proportional.
- **Return timer and alerts**: countdown to the next returning scavenge, a list of upcoming returns, an optional sound (with a test button) and a notice in the browser tab title. Alerts only inform. They never act in the game.
- **Summary bar**: estimated wood, clay and iron for the round, the time the last scavenge returns, and the number of villages, squads and batches.
- **Preview table** (collapsible): troops per option, carry, loot and return time for each village.
- Works with several pages of villages and with village groups.
- Reads world speed, scavenging values and unit carry from the game, so it works on any world (including worlds with paladin skills).
- Interface in **Portuguese (Brazil)** and **English**, detected automatically and switchable in the panel.

## Installation

Add a new entry to your quick bar with this as the link:

```
javascript:$.getScript('https://cdn.jsdelivr.net/gh/desdiogo/scavenge-commander@main/script.js');
```

## Usage

1. Click the quick bar entry. If you are not on the mass scavenging screen, the script takes you there. Click it again to open the panel.
2. Pick a time preset (or type a custom time) and a troop profile.
3. Adjust the reserve, unit priority and the scavenging options you want to use.
4. Click **Calculate**. The plan, summary and preview appear. Nothing has been sent yet.
5. Click each **Send batch** button (up to 50 squads per batch) to send it.

## Fair-play guarantees

- Every send needs a click from you. No timer, loop or event sends, clicks or reloads anything.
- Requests to the game are spaced at least 200 ms apart (≤ 5 per second).
- No external libraries or files. It only uses the jQuery already loaded by the game.
- Settings are stored only in your browser (`localStorage`).

## Languages

| Language | Code |
|---|---|
| Português (Brasil) | `pt-BR` |
| English | `en` |

Want another language? Translations are a single dictionary in `script.js`. See `CLAUDE.md`, section 8.

## Development

See [`CLAUDE.md`](CLAUDE.md) for the full specification, rules, algorithm and testing checklist.

## Credits

Inspired by *Mass Scavenging v2.0* by Sophie "Shinko to Kuma". No code was copied from it.
