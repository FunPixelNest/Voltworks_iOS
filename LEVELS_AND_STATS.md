# More levels online, and player stats

## Built-in levels
- **1–25:** teaching levels, one new machine at a time. They are hand-made.
- **26–100, rebuilt in 1.0.4:** a steep ramp to extreme, built around robots.
  - **26–40:** 5 power jumps, 8–9 parts.
  - **41–60:** 6 jumps, 10–11 parts.
  - **61–100:** 7 jumps, 12–14 parts.
  - **Robots (from 1.0.4):** every level from 26 on needs robots to clear the way. Junk (a battery, food, a generator) sits in a power path. A Push Bot beside it has to push it out, a Puller Bot two squares away has to drag it out, or a Heli Bot above it has to lift it away. 26–40 need at least 1 robot, 41–100 need 2–4.
  - Built by `makecampaign.js` + `buildcampaign.js` (into `campaign.js`, which replaces those slots) and checked by `campaudit.js`. Level names are kept from the original campaign.
- **No spare parts (from 1.0.7):** every part in the tray is used. The builders set each tray to exactly the solution's parts.
- **One answer per part (from 1.0.7):** for every solution part, `unique.js` tries every other square and direction. Any other square that also wins is marked as a no-build square (`level.nb`), up to 3 rounds, so each part has one place. Results are cached in `tools/nb_*.json` (keyed by the level layout); `uniqall.js` fills the cache, the builders attach it, and `handnb.js` adds it to the hand-made levels. Turning a part on its own square can't be blocked, so the hint accepts any working direction.
- **Charged parts (from 1.0.7):** a Charging Fan, Charging Light or Battery charges on a powered wire, then a Carrier, Push, Puller or Heli Bot moves it off the wire, where it keeps working. Robots wait until the part is fully charged.
- **Cannon (from 1.0.7):** a fixed cannon fires once powered (or next to a hot heater). A robot moves junk into its line and the cannonball destroys it. Blocks, targets, power sources and springs stop the ball.
- **101–200, from version 1.0.2:** extreme levels in five chapters of 20: Meltdown, Blackout, Fusion Core, Storm Grid and Singularity.
  - Every level is built by `game-src/tools/makeextreme.js` + `buildextreme.js` and checked by `extremeaudit.js`: the solution wins (also on the padded board), every solution part is needed, no layout with fewer parts wins, and no layout duplicates another level or a daily.
  - Each has 6–7 power jumps and 11–14 parts, all of them used. From 1.0.4, every one needs 2–4 robots (rebuilt with the robot paths).

## Levels 401–1000 without an app update
The app has room for up to **1000** levels. New levels arrive as **level packs** in Firestore (`level_packs/{id}`). The game checks for packs on launch, at most every 6 hours. Each pack becomes a new chapter after the last built-in level (200), and the Levels screen ends with a "More levels coming soon" card.

Each pack has these fields:
- `start` (number): the first level number in the pack. The first pack is **401** from app version 1.0.5 (which has 400 built-in levels). A pack starting at 201 only reaches players still on 1.0.2–1.0.4. Each pack must follow on straight after the previous one: if 201 had 25 levels, the next starts at 226. Older app versions (1.0, 1.0.1) only have 100 built-in levels, so they ignore packs that start at 201.
- `title` (string): the chapter name, for example "Night Shift".
- `sub` (string): a one-line subtitle.
- `codes` (string): level codes, one per line. These are short codes `VW-XXXXXX` from the editor's Publish button, or full `VW1.` codes.

The game checks every level before showing it. It skips any level whose recorded solution doesn't win. Hints work automatically, with step-by-step placements taken from the solution.

Publishing (script, checks every level first):
```
cd game-src/tools/levels
npm install firebase-admin              # once; also needs ../daily/service-account.json
node push_pack.js --start 401 --title "Night Shift" --sub "Bigger chains" VW-AAAAAA VW-BBBBBB ...
node push_pack.js --start 401 --title "Night Shift" --gen ../daily_50.json   # straight from the level generator
```
Levels for packs can come from the in-game level editor (design → test-play to record the solution → Publish), or from the generator (`tools/makedaily.js`, all checked by `tools/dailyaudit.js`).

Unlock All Levels covers online levels too.

## Player stats (anonymous)
Every install sends one small record to `players/{installId}`:
- the highest level finished
- levels done
- dailies solved
- daily streak
- total points
- whether daily challenges are unlocked
- platform and app version
- first and last time played

No names, emails or account IDs are sent.

**Studio Stats screen:** go to Settings, then tap the line **"Circuit Forge 1.0 · FunPixelNest"** at the bottom **7 times**. It shows:
- players: all time, and active in the last 24 hours, 7 days and 30 days
- Android, iOS and web
- how many reached level 1, 10, 25 (dailies open), 50, 75, 100, and the last level
- daily challenge players, and players with a 7+ day streak

When 5% or more of players have reached the last level, it says it's time to publish more levels.

You can also browse the `players` collection in the Firebase console.

**Privacy policy:** mention that anonymous gameplay statistics (level progress, platform, app version) are stored in Google Firebase. In Play's Data safety form, list them under "App activity: other actions", used for analytics, not linked to the user.

## Gifting perks to a player (from 1.0.9)
In the Firebase console, add a document `perks/{email}`. The id is the player's sign-in email in lower case. Give it any of these boolean fields:
- `unlimitedHints`: hints never run out.
- `allLevels`: every level is open. This is saved to the player's progress, like buying Unlock All Levels.
- `dailies`: Daily Challenges open straight away, without finishing the teaching levels.

The game reads the document when the player signs in and on each sync, and shows a "🎁 Unlocked for your account" message. Only that player can read the document, and nobody can write it from the app. `allLevels` and `dailies` need app version 1.0.9 or later.

## Firestore rules
Publish the latest `firestore.rules`. It adds `level_packs` (read only) and `players` (each install writes its own row, with checked fields). It also raises the leaderboard limits to 1000 levels.

## Regenerating the extreme levels
Run these in a folder that has `engine.js`, `levels.js`, `dailies.js`, `gen.js`, `shortcut.js` and the tool scripts (the same setup as the daily tools). The generated raw levels are kept in `game-src/tools/extreme/ext_*.json`.
```
node makeextreme.js 0 99             # index 0 = level 101; skips levels already in ext_<from>.json
SEEDOFF=31337 node makeextreme.js 17 17   # new seed for one level
node buildextreme.js                 # writes extreme.js (copy it to game-src/)
node extremeaudit.js 0 49            # solution, every part needed, no shortcut, no duplicate layout
```

## Community levels (from 1.0.2)
Players build a level in the editor and test-play it until they win. When they tap **Save**, the level is published to **Community levels** and they get a short code (`VW-XXXXXX`) to share. Sharing uses the phone's share sheet when it's available. Players need to be signed in to publish. Guests get the long code instead.

- **Where:** Levels › My Levels › 🌍 **Community**. There are three tabs:
  - **Newest**
  - **Most played**, counted once per device
  - **Mine**: the player's own published levels and their codes
- **Codes:** friends can also type a code in **Play a code**.
- **Names:** level and author names are cleaned up: 28 characters max, no symbols, and a basic bad-word filter in English and Hindi slang.
- **Reports:** the ⚑ button on a level hides it for that player and adds a document to `reports/` in Firestore.
  - **Moderation:** check `reports` in the Firebase console now and then. To take a level down for everyone, open `levels/{code}` and add the field `hidden` (boolean) = `true`.
- **Firestore rules:** publish the latest `firestore.rules`. It adds the play counter (anyone may only add 1 to `plays`) and `reports` (create-only). Without it, Most played stays at 0 and reports fail silently. Everything else works.
- **Google Play:**
  - Levels are now user-generated content that everyone can see. In **App content › Content rating**, answer **Yes** to users sharing content with each other.
  - Google requires in-app reporting (done) and that you act on reports.

## Robot and moving-part puzzles (1.0.6)
- **Push and Puller Bots move sideways only** (left or right; tap to flip). They only clear junk from up-and-down power paths, so the Heli Bot and ball dropper keep their jobs. No level needs a Push or Puller Bot to move up or down.
- **Carrier Bot carries anything** (`tryLink` types in `tools/gen.js`):
  - `carry`: a mirror into a fixed laser's beam.
  - `carryrecv`: a feeder, generator or solar panel onto the next circuit's wire, in front of a fixed sideways emitter.
  - `carrywifi`: a wireless receiver. It keeps its signal after it is moved and powers a far circuit.
  - `carryfood`: food in front of a hamster on the next circuit.
  - Carried robot (`carrybot` spec option): a Push or Puller Bot rides the carrier onto its wire, wakes up and clears the junk.
- **Rotator:** `rotmirror`, a wrong-way mirror next to a powered Rotator gets flipped into the laser's path; `rotcarry`, a Carrier Bot drops a fan backwards under a Rotator, which turns it to spin a generator. A powered Rotator also turns anything that arrives later. (Turning a robot was tried and dropped: those puzzles failed the checks.)
- **Teleporter (`tele`):** food or a wireless receiver is sent from the sender pad to the receiver pad.
- **Fan on steam:** a fan beside rising steam blows it one square sideways onto a sensor that isn't straight above the kettle.
- **Spy Bot:** the tray holds a Spy Bot instead of the real robot. A fixed copy of that robot stands off the wires (so it never gets power) in one of the 8 squares around the spot; the Spy Bot scans it and turns into it.
- **Sound Bot:** junk on a sideways path, a Sound Bot right above it, a fixed chime beside the bot and a fan in the tray. The fan rings the chime, the music wakes the Sound Bot, and it pushes the junk down out of the path.
- Spare wire stubs are trimmed to at most 1 square (`tools/trimwire.js`).
- **Variety rule (`variety` in the generator spec):** no jump type more than twice in a level (three times on 8+ jumps), wireless at most once (twice on 7+ jumps).
- `tools/redo.js` rebuilds single levels (`MODE=auto` keeps a Spy/Sound level's trick, `MODE=rot` builds around the Rotator). It keeps the old level if every seed fails. Campaign keys are generator indices 25–99.

Levels that use each robot or trick (the per-level list is in the "Circuit Forge Level Parts" spreadsheet):

| Levels | Spy Bot | Sound Bot | Carrier Bot | Push | Puller | Heli | Rotator | Teleporter | Charged part | Cannon |
|---|---|---|---|---|---|---|---|---|---|---|
| 26–100 (75) | 12 | 4 | 49 | 13 | 24 | 17 | 5 | 30 | 30 | 2 |
| 101–200 (100) | 11 | 7 | 92 | 19 | 34 | 28 | 5 | 33 | 42 | 0 |
| 201–400 (200) | 84 | 70 | 124 | 26 | 54 | 34 | 10 | 66 | 82 | 5 |
| Daily pool (400) | 95 | 77 | 293 | 75 | 137 | 98 | 30 | 126 | 166 | 9 |

(Counts as of 1.0.7.)

A level's solution uses 10.1 parts on average (daily pool 10.3).

Every level from 26 on needs at least one robot, and every tray part is used.

## Levels 201–400 (1.0.5)
- The 200 levels added to the daily pool in 1.0.5 are also main-game levels 201–400, in ten chapters of 20: Robot Academy, Copycat Lab, Chime Works, Moving Parts, Scrapyard, Assembly Line, Night Shift, Robot Uprising, Giant Factory, Master Forge.
- Order: normal boards first (201–360), easiest daily tier first and fewest parts first (6 parts at 201, 14 by 360). The 40 **full-size boards (10 × 19, up to 9 jumps, up to 19 parts)** are 361–400.
- In 26–200, the 57 levels with the most wireless jumps were rebuilt around a Spy Bot or Sound Bot (`tools/redo.js`), plus 2 more (173, 199) where the audit found a shortcut.

## One answer, no spare parts (1.0.7)
- **No decoys:** every tray holds exactly the solution's parts.
- **One square per part:** 381 of the 400 main levels have no-build squares (2,739 in all, as of 1.0.8) where another placement would also have won. No-build squares keep their wire, so the board looks the same.
- **Hints** accept a part on another square that still wins, and never drag it back.
- **New tricks:** charged parts moved off the wire by a Carrier, Push, Puller or Heli Bot (`carrycharge`, `botcharge` in `tools/gen.js`), and a fixed cannon that blasts junk a robot moves in front of it (`cannon` obstacle). `tools/redo.js` takes `MODE=charge` and `MODE=cannon`.
- **Checks:** `campaudit.js`, `extremeaudit.js` and `dailyaudit.js` were run over every level twice; the shortcut search is random, so each level that it flagged was rebuilt until it passed three runs in a row.
- **Few-part check (`tools/circuitcheck.js`):** the one-fewer-part search can't see a level that wins with far fewer parts, such as one laser and one mirror firing past the whole chain. `circuitcheck.js` searches by which circuits are powered. It tries each part where it touches a live wire, a beam or a moved object, and keeps the cheapest layout for each new set of powered circuits. It stops at the first win with fewer parts than the solution, and every result is a real engine run. It found 45 such levels. `tools/blocknb.js` fixed 42 of them by marking the shortcut's squares as no-build (stored in `nb_9.json` / `nb_10.json`; later `nb_*` files win). The other 3 were rebuilt. The makers and all three audits now run this check too.

## Full redesign (1.0.7)
- Every generated level (main levels 26–400 and the daily pool) was rebuilt from scratch with `tools/redoall.js`, so the few-part check runs inside the level makers instead of being patched on afterwards. Each level keeps its trick (charged part, cannon, Rotator, Spy/Sound Bot) where the maker can build one; `tools/retrykept.js` retried the 28 that it couldn't, first with new seeds and then with any trick. One daily (pool 92) keeps its old design, which already passes every check.
- The level json is now one file per level (`tools/campaign/camp_<i>.json`, `tools/extreme/ext_<i>.json`, `tools/daily_<i>.json`), so several rebuilds can run at once.
- After the rebuild, `uniqall.js` added the one-answer squares (`nb_20.json`, `nb_21.json`). The audits then flagged 26 levels: `blocknb.js` fixed 18 by blocking the shortcut's squares (`nb_22.json`), and 8 were rebuilt until they passed three audits in a row (`nb_23`–`nb_30`). Final audit: every level passes.
- The level files read by the game are the built `campaign.js`, `extreme.js` and `dailies.js`. Hand-made levels 1–25 are unchanged.

## Shortest wires, two-part check (1.0.8)
- **Shortest wires (`tools/minwire.js`):** players found second answers that used spare wire, including closed wire loops. Each wire circuit is now rerouted as the shortest tree joining what it must reach: the solution's parts, fixed parts, and the squares next to power sources and targets. New wire only goes on empty squares. A reroute is kept only if the solution still wins and every part is still needed. Then any wire square that can go without breaking that is removed. `trimwire.js` runs this in every builder (`FULLWIRE=1` turns it off). 278 levels changed, and total wire went from 19,688 to 19,077 squares. The one-answer squares were redone for those levels (`nb_31.json`, `nb_32.json`).
- **Two-part check (`tools/pairnb.js`):** the one-answer check moves one part at a time, so it missed answers where two parts move together, such as Lunar Turbine with both mirrors shifted. `pairnb.js` takes every pair of solution parts within 3 squares of each other and moves both by every offset up to 3 squares, in every direction. When another layout wins, it blocks one of the new squares (a mirror's square first) and checks again, up to 8 rounds. It fixed 174 levels (`nb_33`–`nb_36`).
- **Win rule unchanged:** a target only needs power for 4 ticks in a row, so a robot cutting the current after that still counts as a win.
- **Checks:** all three audits ran on every level. `blocknb.js` fixed 11 flagged levels (`nb_37`). Quantum Fortress (extreme 42) and Savage Armature (daily 293) were rebuilt and re-checked (`nb_38`–`nb_41`). Final audit: every level passes.

## Laser bypasses, no spare wire squares (1.0.9)
- **What players found:** a Laser placed on the square meant for another part (the Drill, a robot or a heater), with the Mirror moved, reached the Feeder or Solar panel directly and skipped the rest of the chain. Daily Crimson Switch (pool 89) won without the Drill, and Deep Furnace (pool 92) won without the Push Bot, Puller Bot, Carrier Bot and one Fan. The older checks missed this: `unique.js` moves one part, `pairnb.js` slides two parts by the same offset, and `shortcut.js` tries random moves.
- **No-build connector squares:** every wire square that no solution part or fixed object sits on is now no-build. The wire stays (it carries the power) but no part can go there, so wire parts can only go on the solution's own squares. The builders add these automatically (`connectorNb` in `tools/beamcheck.js`). **Removed in 1.0.10**, see below.
- **Laser bypass check (`tools/beamcheck.js`):** an exhaustive search for every level with a laser. It tries every laser on every buildable wire square and direction, with the level's mirrors on any free square along the beam, wherever the beam ends on a Feeder (from the side) or a Solar panel. Each set of beams is tried with the other parts kept, all removed, the robots removed, and each part removed in turn. Any win other than the solution is a bypass, and a non-solution square it uses (a mirror square first) becomes no-build. This repeats until none are left.
- **Results on the 500 distinct levels:** 74 levels had bypasses that are now blocked with no-build squares (`nb_50`–`nb_52`). 4 needed a fixed Block in the bypass beam (daily 54, 62 and 291, extreme 77). 6 had bypasses using only solution squares and were rebuilt with their trick kept (campaign 84 Power Station and 88 Singularity; daily 49, 239, 282 and 288). The rebuilt levels then went through `uniqall.js` (`nb_53`), `pairnb.js` (`nb_54`) and `beamcheck.js` (`nb_55`, `nb_56`).
- **Makers:** `makedaily.js`, `makecampaign.js` and `makeextreme.js` now reject a level whose laser bypass can't be blocked, and `dailyaudit.js` and `fullaudit.js` report any bypass. `tools/beamblock.js` adds the beam Block for stuck levels.
- **Final check:** all 400 pool levels and 75 campaign levels pass. The solution wins, the empty board loses, every part is needed, no solution square is no-build, and there is no laser bypass. `tests/test.js` also passes.

## Spare wire squares back (1.0.10)
- **What players found:** with the 1.0.9 connector rule, 73% of wire squares were red and the only open wire squares were exactly the answer squares, so the board gave the solution away.
- **Fix:** the builders and `handnb.js` no longer add `connectorNb`; `beamcheck.js` only adds it with `CONNECTORS=1`. The connector-based caches `nb_50`, `nb_51`, `nb_52`, `nb_55` and `nb_56` were removed. `beamcheck.js` was run again on every level with the spare wire open (`nb_60`–`nb_62`), so only the exact bypass squares (mostly mirror squares) are red. Crimson Switch and Deep Furnace stay blocked.
- **Rebuilt:** daily 158 Scarlet Junction (no clean block), campaign 88 Singularity and daily 239 Wild Assembly (blocks left 2 or fewer spare squares), and extreme 48 / daily 348 Plasma Throne (a shortcut that used only solution squares). Each went through `uniqall.js`, `pairnb.js` and `beamcheck.js` (`nb_63`–`nb_69`, `nb_75`, `nb_77`).
- **Other fixes from the audit:** `blocknb.js` and the new `scfix.js` / `scfixb.js` blocked shortcut squares in Burning Garage, Magnetic Junction, Shadow Crucible and Apex Labyrinth (`nb_70`–`nb_73`). `dailyaudit.js` now gives the laser bypass check 180 s (`BEAMMS`), as Omega Spiral needs about 2 minutes and is clean.
- **Result:** red is back to 18% of wire squares (17-19% in each range), with about 20 open spare wire squares per level and no level with 2 or fewer. All audits pass on the 400 pool levels, 75 campaign levels and 100 extreme levels.

