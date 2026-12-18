# CLAUDE.md — Scavenge Commander

Instructions for Claude (and any contributor) working on this repository. Read this file fully before writing code.

## 1. What this project is

**Scavenge Commander** is a user script for the browser game **Tribal Wars**. It runs on the mass scavenging screen. It calculates the best way to split troops across scavenging options and shows the plan. **The player then sends each batch with one click.** It is a new script with more features than *Mass Scavenging v2.0* by Sophie "Shinko to Kuma".

- Target: the Brazilian server (`tribalwars.com.br`). It must still work on any server/world.
- It will be submitted to the **official Script Library** for approval and tested on the beta world **ZZ1** (speed x8, several paladins with skills).
- Players will install it from the Script Library (hosted by the game). For testing on ZZ1 only, it is loaded from the quick bar:
  `javascript:$.getScript('https://cdn.jsdelivr.net/gh/desdiogo/scavenge-commander@main/script.js');`

### Fixed identifiers

| Item | Value |
|---|---|
| Script name | `Scavenge Commander` (file header, panel title, Script Library entry) |
| Panel element id / CSS prefix | `scavenge-commander` |
| `localStorage` key | `scavengeCommander_v1` |
| Header credit line | `Inspired by Mass Scavenging by Sophie "Shinko to Kuma"` |

## 2. Repository layout

```
script.js                 # THE deliverable — single file, no build step
README.md                 # English README
README.pt-BR.md           # Portuguese (Brazil) README
CLAUDE.md                 # this file
massScavenge_original.js  # reference only — NOT committed (see .gitignore)
```

- `script.js` is a single, self-contained, hand-written file. No bundler, no transpiler, no npm dependencies.
- Keep the README files in sync: any feature/usage change goes into **both** `README.md` and `README.pt-BR.md`.

## 3. Hard rules (approval requirements — never break these)

1. **Nothing automatic.** Every request that sends troops must come directly from a user click. No `setTimeout`/`setInterval`/event/observer may send, click, submit or reload anything.
2. **Alerts only alert.** The countdown, panel banner and tab-title notice only inform. **No sound** (removed: Script Library rules forbid features that react to account events; a silent visual notice is the safe minimum). They never trigger game actions.
3. **Rate limit.** At most ~5 requests per second. Put **at least 200 ms between any two requests** (page fetches included). All game requests must go through one shared request queue that enforces this gap.
4. **No external libraries or resources.** No React, Tailwind, CDNs, fonts, sound files or images from outside the game. `script.js` uses only plain DOM/Web APIs (`querySelector`, `fetch`, `DOMParser`, `addEventListener`), not jQuery. The only exceptions are the game's own objects (`TribalWars.post`, `UI`, `Timing`, `game_data`) and the quick-bar loader line (`$.getScript`), which runs before the script.
5. **No code copied from `massScavenge_original.js`.** That file has no license. Use it **only** to learn how the game works: page parsing, data format, duration formula, send call. Write every line from scratch with your own structure and names.
6. **Never send the noble (`snob`)**, whatever the settings. Never send the paladin (`knight`) when the "never send paladin" option is on (it is on by default).
7. **Never exceed the chosen time.** Always round troop counts **down**.

If a requested change conflicts with these rules, stop and tell the user. Do not implement it.

## 4. Language conventions

- **All code is in English**: identifiers, comments, commit messages, `console` messages, file names.
- **The UI is translated** through the i18n layer (section 8). There are no hard-coded user-facing strings in the logic. Every visible text goes through `t('key')`.
- Default UI language: **pt-BR**. Also shipped: **en**. Docs: English (`README.md`) and pt-BR (`README.pt-BR.md`).

## 5. How the game works (confirm everything against the reference file)

The reference file is only for understanding the game. Save it locally as `massScavenge_original.js` (git-ignored) from `https://dsbr.innogamescdn.com/api/script/1284/1864.js`. Before changing the parser, read it and confirm the exact names and positions below. If the reference and this section disagree, the reference (and the live page on ZZ1) wins: update this section.

### 5.1 Screen and data

- URL: `game.php?screen=place&mode=scavenge_mass` (keep the current `village` and any `group` param).
- If the script runs on any other screen, **redirect** to this URL and stop. On the next manual run, the panel opens.
- Village data is in an inline `<script>` containing `ScavengeMassScreen`. Find that script tag's text and parse the JSON arguments out of it. Do not `eval` page content.
- Per village you get: troops at home (`unit_counts_home` or equivalent), the scavenging options (locked / running / return timestamp), and whether the village has a rally point.
- Per option (global data): `loot_factor`, `duration_exponent`, `duration_initial_seconds`, `duration_factor`.
- **Pagination:** with many villages the data comes in several pages (`&page=N`, 0-based in the game). Read the page count from the `.paged-nav-item` links. Fetch the other pages through the request queue (≥ 200 ms apart) and merge the villages. Respect the active **group** filter (keep the `group` param on every page fetch).

### 5.2 Duration formula

Use the values from the page. **Never hard-code world speed.** ZZ1 is x8, normal worlds differ.

```
duration(carry) = ( (carry² · 100 · loot_factor²) ^ duration_exponent + duration_initial_seconds ) · duration_factor
```

Inverse, the max carry that fits a target time `T` (seconds):

```
maxCarry(T) = sqrt( ( (T / duration_factor − duration_initial_seconds) ^ (1 / duration_exponent) ) / 100 ) / loot_factor
```

- If `T / duration_factor ≤ duration_initial_seconds`, the option cannot fit in `T`: its max carry is 0.
- Expected loot per option ≈ `floor(carry · loot_factor)`, split between wood, clay and iron **per squad** (`Core.splitLoot`): wood and clay each get `round(loot / 3)` (nearest whole number) and iron gets the rest, so the three always add up to the loot. Seen in the game: 40 → 13/13/14, 9302 → 3101/3101/3100, 23255 → 7752/7752/7751 and 46510 → 15503/15503/15504. Show it as an estimate.
- Confirm the formula against the reference file, and confirm on ZZ1 that predicted return times match the game's.

### 5.3 Unit carry

- Read carry values from the page/game data whenever possible (`ScavengeMassScreen` data, or `game_data` if present). ZZ1 paladin skills can change carry. Never rely only on a hard-coded table.
- Always multiply by the village's **`unit_carry_factor`** (see 5.5).
- Fallback when the page has no carry data: `/interface.php?func=get_unit_info` (one request, through the queue, cached in `localStorage` per world for 24 h, failures included, so world data is never requested more than once per hour).
- Units that can scavenge: everything with carry > 0 except `snob`. `knight` is controlled by its option. Ignore `militia`, `spy`, rams, catapults, and any unit with carry 0.
- Read the unit list from `game_data.units` so archer-less worlds work.

### 5.4 Sending

```js
TribalWars.post('scavenge_api', { ajaxaction: 'send_squads' }, {
  squad_requests: [
    {
      village_id: 123,
      candidate_squad: { unit_counts: { spear: 100, light: 20 }, carry_max: 4100 },
      option_id: 4,
      use_premium: false
    }
    // ...
  ]
}, onSuccess, onError);
```

- **Batches of 50 squads.** The panel shows **one send button** that always targets the next pending batch ("Send batch 2 of 6"). One click sends one batch. A plain-text line (`role="status"`) shows "x of y batches sent". No coloured squares or icons: they do not scale to many batches and are not accessible.
- `use_premium` is always `false`.
- After a batch succeeds: mark it sent and move the button to the next batch. Do **not** auto-send the next batch. Keep the button disabled while sending and for `SEND_COOLDOWN_MS` (1 s) after, so a double click cannot send two batches. That timer only re-enables the button.
- After any send, the user must click **Calculate** again before more batches appear if the data may be stale. If a batch fails, mark the remaining batches blocked and remove the send button until the next Calculate.
- Confirm the exact payload shape (field names, `carry_max` semantics, `unit_counts` including zeros or not) against the reference file.

### 5.5 Confirmed in the reference file

The original is published at `https://dsbr.innogamescdn.com/api/script/1284/1864.js` (v2.0). Confirmed there:

- The `ScavengeMassScreen` script has three data objects, in this order: **options** (keys `1`–`4`, each with `name`, `duration_exponent`, `duration_initial_seconds`, `duration_factor` at the top level), a second object (not used), and the **villages**. Our parser classifies them **by shape**, not position. Options are the values with `duration_exponent`, and villages are the objects with `village_id`.
- The original does **not** read `loot_factor` from the page. It hard-codes 0.10 / 0.25 / 0.50 / 0.75. We use the page value when present and fall back to those numbers (`DEFAULT_LOOT_FACTORS`).
- Village fields: `village_id`, `has_rally_point`, `unit_counts_home`, `options[1..4].is_locked`, `options[n].scavenging_squad` (`null` when free).
- **`unit_carry_factor`** is per village. Real carry per unit = base carry × `unit_carry_factor` (paladin skills, haul flags, etc.). `Core.scaleCarry` applies it in `planVillage`.
  - **Confirmed on ZZ1:** a +2% haul flag sets the village's `unit_carry_factor` to `1.02` (villages without it stay at `1`). The flag is already inside this factor: never add the flag bonus again, or it would be counted twice.
- Page count: the last `.paged-nav-item` href has `page=N` (0-based). Pages are `0..N`.
- Payload: `{ village_id, candidate_squad: { unit_counts, carry_max }, option_id, use_premium }`, sent with `TribalWars.post('scavenge_api', { ajaxaction: 'send_squads' }, { squad_requests }, onSuccess, onError)`.
- The original keeps 200 ms between page requests.

### 5.6 Still to verify on ZZ1

- **`carry_max`**: the original sends `9999999999` (no cap). We send the squad's own total carry, rounded down. This is a safe cap that keeps the time limit. Confirm the game accepts it and that the loot is not reduced.
- Field names not used by the original: `village_name`, `scavenging_squad.return_time` (assumed Unix seconds), and `loot_factor` in the options.
- `send_squads` response: per-squad failures are read from `squad_responses[]` / `success` / `error`, if present.
- Coordinates come from the village name or from the table links (`a[href*="village="]`). Without them, the per-village reserve is skipped and a warning is shown.
- `Timing.getCurrentServerTime()` is treated as epoch ms. Display times use the shift read from `#serverDate` / `#serverTime`.

## 6. Features

### 6.1 Profiles and presets (fill settings only, never send)

- Time buttons: **Short cycle (2h)**, **Medium cycle (4h)**, **Sleep (8h)**, plus a custom `hh:mm` input.
- Troop profiles:
  - **Attack**: `axe`, `light`, `marcher`
  - **Defense**: `spear`, `sword`, `archer`
  - **All**: every scavenging unit except `knight`
- Save the current settings as a named profile. Load or delete saved profiles.

### 6.2 Safety reserve

- **Global reserve per unit**: applies to every village (e.g. keep 500 spear, 500 sword).
- **Per-village reserve by coordinate**, one rule per line, e.g. `500|500 spear=1000 sword=200`. A per-village rule **replaces** the global reserve for the units it names. Units it does not name keep the global reserve.
- Parse it permissively (extra spaces OK, also around `=`/`:`, case-insensitive unit names). An invalid line is skipped whole. Show each invalid line with its reason (no coordinate, bad `unit=amount` token, or a unit that does not exist on this world, listing the valid codes); never throw. Units the world does not have (e.g. `archer` on archer-less worlds) make the line invalid.
- **Never send paladin** checkbox (default on). `snob` is never sent, no option.

### 6.3 Unit priority

Applies when the available troops exceed what the time limit allows. It decides which units go and which stay home:

- **Highest carry first**: sort units by carry, descending (e.g. light 80 → spear 25 → …).
- **Cheapest to replace first**: sort by `(wood + stone + iron) / carry`, ascending. Read costs from game data or the unit-info fallback.
- **Proportional**: send the same fraction of every enabled unit type.

### 6.4 Timer and alert (inform only)

- Show the **next returning scavenge** (village + option) with a live countdown, plus a list of the next returns.
- On return, show a notice in the **tab title** (e.g. `(!) Coleta voltou — …`). Restore the original title when the panel is clicked or the alert is dismissed.
- A `setInterval` may **only** update the countdown, banner and title. It never touches game actions.
- Use server time (`Timing.getCurrentServerTime()` if available, else the local clock corrected by the offset from `#serverTime`/`#serverDate`). Return times in the page data are Unix timestamps.

### 6.5 Summary bar (top of panel, refreshed on every Calculate)

- Estimated total **wood, clay, iron** for the round.
- Return time of the **last** scavenge.
- Number of **villages**, **squads**, and **batches** (clicks needed) to be generated.

## 7. Distribution algorithm

For each village:

1. `available[u] = home[u] − reserve[u]` (min 0), only for enabled units. Exclude `snob` always, and `knight` if the option is on.
2. Candidate options: unlocked, not running, enabled by the user.
3. Pick the target time `t` from the **split mode** (setting `split`, default `together`):
   - `together`: `t = Core.sharedTime(...)`, the shortest time ≤ `T` at which `Σ maxCarry_o(t)` over the candidate options covers the total carry of `available`. Every option then gets `cap[o] = floor(maxCarry_o(t))`, so they all return at about the same time. When troops exceed the capacity at `T`, `t = T`.
   - `loot`: `t = T`, `cap[o] = floor(maxCarry_o(T))`.
4. Fill options in **descending loot factor order (4 → 3 → 2 → 1)**. For each option, take units from the remaining `available` pool following the **priority** mode, up to `cap[o]`:
   - *Highest carry* / *Cheapest*: walk units in priority order and take `min(available[u], floor(remainingCap / carry[u]))` of each.
   - *Proportional*: find the largest fraction `f` of the remaining pool whose carry ≤ `remainingCap`, take `floor(f · available[u])` of each unit, then use any leftover capacity greedily (still rounding down).
   - In `together` mode, when `t < T`, units left over (whole units did not fit) go into each option's room up to `maxCarry_o(T)`, so the time limit still holds.
5. **Minimum population:** the game refuses a squad with less than **10 population** (`MIN_SQUAD_POP`; e.g. 10 spear, 3 light cavalry, 2 heavy cavalry, 1 paladin). Unit pop is read from the page / `interface.php`, falling back to `DEFAULT_UNIT_DATA`. While any squad is below it, drop the candidate option with the **lowest loot factor** and split again among the remaining options. If no option is left, skip the village (`tooFew`).
6. Skip any squad with carry 0. Skip villages with no rally point or no available troops.
7. Each squad's real carry = `Σ count[u] · carry[u]`. Compute its duration with the formula. Return time = now + duration.

Keep the algorithm in **pure functions** (no DOM, no globals), so they can be tested in the browser console with fake data.

## 8. Internationalisation

- One `I18N` object: `{ 'pt-BR': {...}, en: {...} }`, with the same keys in every language.
- `t(key, params)` with `{name}` placeholders. Fallback chain: selected language → `en` → the key itself.
- Language detection: a saved user choice first. Otherwise the hostname: `.com.br` → `pt-BR`, anything else → `en` (ZZ1 included). The game locale and the browser language are not used.
- The panel has a language selector. Changing it re-renders the panel only (no page reload).
- Unit names: prefer the game's own localized names when available on the page. Otherwise use the i18n dictionary.
- To add a language: add one dictionary with **all** keys and a detection rule. Nothing else changes.

## 9. UI

- Panel `<div id="scavenge-commander">` inserted at the **top of `#content_value`**.
- If the panel already exists, **remove it** (and clear its intervals and event handlers) before building a new one. Running the script twice must never duplicate timers.
- Use native game classes: `btn`, `btn-disabled`, `table.vis`, `th`, `vis_item`, so the panel matches the game.
- Own CSS goes in one `<style id="scavenge-commander-style">`, every selector scoped under `#scavenge-commander`.
- **Calculate** runs a simulation and shows the plan and summary **without sending**. The send button only appears after a calculation.
- A **collapsible preview table**: village, troops per option, carry, loot, return time. It sits in a scroll box (`max-height: 400px`, keyboard-focusable) with a sticky header, so many villages do not stretch the panel. A new Calculate hides the old plan (send button and preview) while the pages are read; an open preview stays open and shows the new plan.
- Settings persist in `localStorage` under `scavengeCommander_v1`. Wrap every read/write in `try/catch`. Store a `version` field so you can migrate the schema later.

## 10. Code style and structure

- Wrap everything in an IIFE with `'use strict'`. Expose nothing global except, optionally, a single `window.ScavengeCommander` for debugging.
- ES2017 is fine (`const`/`let`, arrow functions, `async/await`, template literals). Avoid syntax newer than what current Chrome/Firefox support natively.
- Suggested sections, in order: header → constants → i18n → storage → request queue → game-data parsing → calculation (pure) → alerts (timer/banner/title) → UI render → event wiring → init.
- Escape any page-derived text before putting it into HTML (village names!). Use `textContent`, or pass the text through `esc()` before building an HTML string.
- Handle errors visibly: show a message in the panel (`UI.ErrorMessage` if available) and log with a `[Scavenge Commander]` prefix. No uncaught errors in the console.
- File header (comment block at the top of `script.js`):

```js
/*
 * Scavenge Commander
 * Version: x.y.z
 * Author: desdiogo
 * Inspired by Mass Scavenging by Sophie "Shinko to Kuma"
 * Description: Calculates and shows an optimized mass-scavenging plan.
 *   Nothing is automatic: the player sends each batch with one click.
 */
```

- Bump the version in the header (and a `VERSION` constant) on every release.

## 11. Testing

There is no automated test runner. Test on **ZZ1** with the browser DevTools open:

- [ ] Predicted return time matches what the game shows after sending.
- [ ] The reserve really stays home (global and per-coordinate).
- [ ] Villages without troops, locked options and running options are skipped.
- [ ] Works with multiple village pages and with groups.
- [ ] Paladin is never sent when the option is on. Noble is never sent.
- [ ] No errors in the console (F12).
- [ ] Network tab: requests are ≥ 200 ms apart. No request happens without a click (except page reads on Calculate).
- [ ] Running the script twice leaves only one panel and one timer.
- [ ] Running it off the mass scavenging screen redirects there.
- [ ] Both languages render with no missing keys.

Pure calculation functions can be checked in the console with hand-made data before testing on the live page.

`ScavengeCommander.setBatchSize(n)` (console only, 1–50, not saved) makes batches smaller so the batch flow can be tested with few villages. The panel shows a test-mode notice while it is active.

## 12. Commits

- Author / GitHub user / in-game nickname: **desdiogo**. Repository: `desdiogo/scavenge-commander`.
- Use **Conventional Commits**: `type(scope): summary`, in English, imperative, lower case, no final period, ≤ 72 chars.
  - Types: `feat`, `fix`, `refactor`, `perf`, `style`, `docs`, `test`, `chore`, `build`, `ci`.
  - Suggested scopes: `core` (calculation), `parser`, `ui`, `i18n`, `alerts`, `storage`, `queue`, `send`, `readme`.
  - Breaking changes: `feat(storage)!: ...` plus a `BREAKING CHANGE:` footer.
- **Small, focused commits.** One logical change per commit. Never mix unrelated changes (e.g. a bug fix + a new feature + a README edit go in three commits). Stage only the hunks that belong together (`git add -p`) when a file has several changes.
- Docs follow the code: when a commit changes behaviour, update both READMEs in the same commit or in a `docs` commit right after it.
- Bumping the version (header comment + `VERSION` constant) is its own commit: `chore(release): v1.1.0`.
- Never commit `massScavenge_original.js` (it is in `.gitignore`).
- Only commit or push when the user asks.

## 13. Release notes

- **Hosting:** the Script Library only accepts scripts hosted in its own environment. Submit the code of `script.js` there; never point the entry to jsDelivr or GitHub.
- jsDelivr is for testing on the beta world (ZZ1) only. It caches `@main`: load a commit hash (`@<sha>`) or purge `https://purge.jsdelivr.net/gh/desdiogo/scavenge-commander@main/script.js`.
- The mass scavenging screen needs a **Premium Account**. The description must say so.
- Script Library description (pt-BR) must say clearly: **the script calculates and shows the plan, and the player sends each batch with one click.**

### 13.1 Test-only code

- `main` keeps helpers that exist only for testing on ZZ1, currently `ScavengeCommander.setBatchSize(n)` (smaller batches to test with few villages).
- Every piece of test-only code is marked, so it can be removed mechanically:
  - a block between `// test-only: begin` and `// test-only: end`, or
  - a single line ending with `// test-only`.
- New test-only code must use the same markers. Code outside the markers must keep working when they are removed (no references to removed names).

### 13.2 Submitting a version (branch `release`)

`main` is the development branch (loaded through jsDelivr on ZZ1). The code sent to the Script Library comes from the `release` branch, which is `main` without the test-only code.

First submission:

1. Finish the ZZ1 checklist (section 11) on `main`.
2. Bump the version on `main`: `chore(release): vX.Y.Z` (header + `VERSION`).
3. Create the branch: `git switch -c release`.
4. Remove the test-only code:
   ```sh
   sed -i -e '/\/\/ test-only: begin/,/\/\/ test-only: end/d' -e '/\/\/ test-only$/d' script.js
   ```
5. Check it:
   - `grep -n "test-only\|setBatchSize\|testBatchSize" script.js` finds nothing.
   - `node --check script.js` passes.
   - Load it once on ZZ1 (jsDelivr `@<release commit sha>`): panel opens, Calculate and one send work, no console errors.
6. Commit: `chore(release): remove test-only code`.
7. Tag it: `git tag vX.Y.Z` (on `release`).
8. Paste the contents of `script.js` from `release` into the Script Library submission, with the pt-BR description (section 13).
9. Push `main`, `release` and the tag only when the user asks.

Later versions:

1. Work and test on `main`, then bump the version there.
2. `git switch release && git merge main`. The earlier removal stays applied. A conflict only happens if test-only code changed on `main`: keep the `main` side.
3. Always run step 4 again (new test-only code may have come in with the merge) and commit if anything changed.
4. Run step 5, tag, and submit the update.
