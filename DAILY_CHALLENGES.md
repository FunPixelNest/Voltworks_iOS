# Daily Challenges

Every day the game offers **5 hard levels**. A new set starts at **00:00 UTC** (5:30 AM in India).

| Day | Difficulty | Points multiplier |
|---|---|---|
| Monday | Easy | × 1.0 |
| Tuesday | Medium | × 1.2 |
| Wednesday | Tricky | × 1.4 |
| Thursday | Hard | × 1.6 |
| Friday | Very hard | × 1.8 |
| Saturday, Sunday | Extreme | × 2.2 |

Inside each day the 5 challenges go from fewest to most parts.

**What makes them hard (counts for the 400-level pool, 1.0.7, after every level was rebuilt so none can be won with fewer parts):**
- **Robots in every level:** junk blocks a power path, and a Push, Puller or Heli Bot has to clear it. Push and Puller Bots only move sideways, so they clear up-and-down paths; the Heli Bot lifts junk off sideways paths. Easy days need at least 1 robot, mid-week 2, weekends 3.
- **Spy Bot puzzles (95 levels):** the tray has no Push, Puller or Heli Bot, only a Spy Bot. A switched-off copy of the robot stands on the board; the Spy Bot has to go next to it to copy it.
- **Sound Bot puzzles (77 levels):** a Sound Bot above the junk only wakes up when the chime beside it plays, and the chime only plays when a fan blows on it.
- **Carrier Bot puzzles (293 levels):** a Carrier Bot carries a mirror, feeder, generator, solar panel, wireless receiver, food or a Push/Puller Bot to where it is needed.
- **Rotator puzzles (30 levels):** a powered Rotator flips a wrong-way mirror, or turns a fan that a Carrier Bot drops on it.
- **Teleporter puzzles (126 levels):** food or a wireless receiver has to be sent through the teleporter.
- **Fan on steam:** the steam sensor isn't straight above the kettle. A fan beside the steam has to blow it one square sideways onto the sensor.
- **Full-size boards (40 levels):** the hardest Thursday, Friday and weekend levels use the whole 10 × 19 board, with up to 9 power jumps.
- **Charged parts (from 1.0.7, 166 levels):** a fan, light or battery charges on the wire, then a robot carries, pushes, pulls or lifts it to where no power reaches, and it keeps working.
- **Cannon (from 1.0.7, 9 levels):** a robot moves junk in front of a fixed cannon, which blasts it out of the power path.
- **No spare parts (from 1.0.7):** every part in the tray is used. Spy Bot levels never hand out the real robot.
- **One answer:** each part has only one square that works. Other squares that would also win are marked as no-build squares.
- **Variety:** in the newer levels no jump type appears more than twice, and wireless at most once (twice on the longest chains).
- **Hints:** the first hint only gives the number of jumps; the second names the chain; after that come the step-by-step placements. From 1.0.7 a hint keeps any part the player put on another square that still works, instead of moving it.

- **Streak:** the number of days in a row with at least one daily solved. It shows on the Home card and on the Daily screen, with this week's progress from Monday to Sunday.
- **Rewards:** Daily Spark, Hot Streak (3 days), Week of Fire (7), Eternal Flame (30), Forge Legend (100), Perfect Day (all 5 in a day), Daily Master (10 perfect days), Weekend Warrior (10 extreme solves), Challenge Seeker (100 solves).
- **Points:** daily points count toward the trophy rank and the All time leaderboard.
- **Leaderboard:** the Ranking tab has **Today**, **This week** (Monday to Sunday, UTC) and **All time**. Today and This week count every point earned in that period, from levels and dailies.

## Unlocking
Daily challenges unlock once a player has finished levels 1–24, the last level that introduces a new machine. Until then the Home card shows a lock and their progress (for example "Unlocks after level 24 · 9/24 done"), and a message appears the moment it opens. Buying Unlock All Levels doesn't skip this, because the point is to know every machine first.

## Where the levels come from

1. **Your own set for a date (no app update needed).** The game reads the Firestore document `daily/{YYYY-MM-DD}`. If it exists, its levels are used for that day.
2. **The built-in pool.** If there's no document for the day, the game picks 5 levels from the **400** built-in daily levels, using that weekday's difficulty. The pool is **mixed** every week: each weekday group (Monday 40 levels, Tuesday 40, Wednesday 65, Thursday 70, Friday 75, weekend 110) hands out new combinations. A level never comes back the following week, and every level comes back within about 8–10 weeks. Inside a day the 5 still go from fewest to most parts. Every player gets the same set, with no server needed.

A built-in set is checked again every 30 minutes. So a set you publish later in the day still reaches every player who hasn't solved one of that day's challenges yet.

## Publishing a day's levels

### Step 1: make the levels in the game
1. Open **Create your own level**, build the level, then **test-play** it until you solve it. Solving it records the solution, which hints use.
2. Sign in, then **Share › Publish** to get a short code like `VW-7KQ2XM`.
3. Make up to 5 of these.

### Step 2a: Firebase console (easiest)
1. Go to Firestore Database › **Start collection** `daily`. The first time only; after that open the existing `daily` collection.
2. **Add document**, with Document ID = the date, for example `2026-11-07`.
3. Add these fields:
   - `codes` (string): `VW-AAAAAA VW-BBBBBB VW-CCCCCC VW-DDDDDD VW-EEEEEE`
   - `tier` (number, optional): 0 = Easy … 5 = Extreme. This sets the points multiplier. Leave it out to use the weekday's tier.
   - `title` (string, optional)

The console doesn't check your levels. The game quietly skips any code that doesn't decode or whose solution doesn't win, and fills that slot from the pool.

### Step 2b: script (checks every level first)
```
cd game-src/tools/daily
npm install firebase-admin
# Firebase console › Project settings › Service accounts › Generate new private key › save as service-account.json
node push_daily.js 2026-11-07 VW-AAAAAA VW-BBBBBB VW-CCCCCC VW-DDDDDD VW-EEEEEE --tier 5 --title "Halloween special"
```
The script stops if a code is missing or its solution doesn't win in the real game engine.

You can publish days in advance.

## Firestore rules
Publish the updated `firestore.rules`, which covers `daily` (read only) and `lb_day` / `lb_week` (each player writes only their own row).

## Making more built-in levels
`game-src/tools/makedaily.js <from> <to> [step]` generates pool levels. Every one is checked: it's solvable, every part is needed, and no layout with fewer parts wins. `builddaily.js` then turns them into `dailies.js`. `dailyaudit.js [from to]` re-checks the built pool.

Pool slots by weekday:

| Tier | Original 100 | Added in 1.0.5 (200) | Extreme levels, from 1.0.7 (100) |
|---|---|---|---|
| Monday | 0–11 | 100–127 | — |
| Tuesday | 12–23 | 128–155 | — |
| Wednesday | 24–37 | 156–186 | 20 |
| Thursday | 38–51 | 187–217 | 25 |
| Friday | 52–67 | 218–251 | 25 |
| Weekend | 68–99 | 252–299 | 30 |

The 200 added levels are also the main game's levels 201–400 (`DAILY_MAIN_IDX` in `dailies.js`): normal boards first, easiest tier first, then the 40 full-size boards.

From 1.0.7 the pool also holds the 100 extreme levels (main levels 101–200) as entries 300–399. `builddaily.js` reads them from `tools/extreme/ext_*.json`, sorts them by parts and hands the fewest-part 20 to Wednesday, then 25 to Thursday, 25 to Friday and the 30 hardest to the weekend. They use the daily hints (jump count first, then the full chain). Adding them changes which levels each week hands out from the day 1.0.7 is installed; players on older versions keep the 300-level mix.
