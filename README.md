# Circuit Forge — Skillz app for iPhone and iPad (branch `skillz`)

This branch is the **Skillz-only** version of Circuit Forge: the same game as the Google Play build (1.0.11),
but the app has only:

1. **A short tutorial** the first time (levels 1–3 with the walkthrough and the helping hand).
2. **Skillz tournaments**: every match is 3 puzzles everyone gets in the same order: **Hard → Very hard → Expert**,
   5 minutes for the whole match, no hints.

There is no level list, no daily challenges, no editor, no shop, no ads and no sign-in. Skillz handles accounts,
entry fees, prizes and leaderboards. The App Store app on `main` is unchanged.

| | |
|---|---|
| Bundle ID | `com.funpixelnest.circuitforge.skillz.ios` |
| Display name | Circuit Forge |
| Version | 1.0.11 (build 1) |
| Match rules | `SKILLZ_CONFIG` in `game-src/skillz.js` |

Score = 1000 per solved puzzle + 10 per second left (only when all 3 are solved) − 50 for each power-on that
didn't solve the puzzle. Leaving a match early submits the score so far.

## Build it in Xcode (first time)

Needs a Mac with Xcode 16+, CocoaPods (`brew install cocoapods`) and the Skillz SDK download.

1. `git checkout skillz`
2. **Skillz Game ID:** in `ios/App/App/Info.plist` set `SkillzGameId` to the Game ID from developers.skillz.com.
   Keep `SkillzProduction` = NO (Sandbox) until Skillz approves the game.
3. **Skillz SDK:** `cd ios/App && pod install`. From now on open **`App.xcworkspace`**, not App.xcodeproj.
4. **GeoComply** (from the Skillz SDK download, Developer Console › Downloads): in the App target › General ›
   *Frameworks, Libraries, and Embedded Content* › **+** › Add Other › Add Files, pick the `GeocomplySDKs` folder.
   Set `GeoComplySDK.xcframework`, `GeoComplySDK280.xcframework` and `GCSDKDomain.xcframework` to **Embed & Sign**.
5. **Signing & Capabilities:** pick the FunPixelNest team. Register the bundle ID in the Apple Developer portal
   if Xcode asks.
6. Run on an iPhone. The **Skillz postprocess** build phase (already added, last in Build Phases) runs Skillz's
   `postprocess.sh`, which adds the Info.plist keys, URL schemes and entitlements Skillz needs.

Already set in the project: the `Skillz postprocess` run script, `ALWAYS_EMBED_SWIFT_STANDARD_LIBRARIES = YES`,
`ENABLE_USER_SCRIPT_SANDBOXING = NO`, the location permission text, and `SkillzBridgePlugin.swift`.

### If Xcode flags a Skillz call
`ios/App/App/SkillzBridgePlugin.swift` calls the Skillz SDK with names from Skillz's docs; they haven't been
compiled yet. If Xcode suggests a different label (for example on `initWithGameId`, `submitScore`,
`returnToSkillz`, `notifyPlayerAbort` or `matchInfo.isCash`), accept its fix-it or send me the error.

## Test a match
1. Launch: the tutorial starts. Finish the 3 levels and Skillz opens.
2. Join a Sandbox tournament. The match shows **CASH · 4:59 · 0 pts** at the top and the puzzle's difficulty.
3. Solve or leave the match: the score goes to Skillz and you're back in the Skillz screens.
4. Home (after closing Skillz) has **Play** (opens Skillz) and **How to play** (replays the tutorial).

## Update the game
The game is `game-src/` (same files as the Android repo). After a change:
```
python3 game-src/build_app.py     # builds the Skillz app into www/ and ios/App/App/public
```
Browser test with a fake Skillz: `CF_SKILLZ_ONLY=1 python3 game-src/build.py && node game-src/tests/skillzapp.js`

## App Store
The Skillz app is a separate App Store app from Circuit Forge: Power Puzzle. In App Store Connect create a new
app with bundle ID `com.funpixelnest.circuitforge.skillz.ios`. Skillz reviews the game (fairness, abort rate,
crashes) before switching on cash play; set `SkillzProduction` = YES only after their approval.
