import Foundation
import UIKit
import AVFoundation
import Capacitor

/// The iOS half of window.SKILLZ (game-src/skillz.js). Same method names as the Android plugin
/// (android/app/src/skillz/java/.../SkillzBridgePlugin.java), so the game's JS is identical on both.
///
/// Registered by GameViewController (SceneDelegate.swift). The Skillz SDK itself is called through the
/// Objective-C wrapper CFSkillz (CFSkillz.h / .m, via App-Bridging-Header.h), so this file never imports Skillz:
/// the SDK's compiled Swift module only loads in the Xcode it was built with. Without the Skillz pod the app
/// still builds and the game hides its Skillz button.
///
/// Settings, in Info.plist: SkillzGameId (string, from developers.skillz.com) and
/// SkillzProduction (Boolean; NO = Sandbox with test money, YES = real cash, only after Skillz approval).
@objc(SkillzBridgePlugin)
public class SkillzBridgePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SkillzBridgePlugin"
    public let jsName = "SkillzBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "launch", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getMatchInfo", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "randomInt", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "updateScore", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "submitScore", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "returnToSkillz", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "displayResults", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "abortMatch", returnType: CAPPluginReturnPromise),
    ]

    private var match: [String: Any]? = nil

    private var isReady: Bool {
        CFSkillz.isAvailable() && !((Bundle.main.infoDictionary?["SkillzGameId"] as? String) ?? "").isEmpty
    }

    override public func load() {
        guard isReady else { return }
        let info = Bundle.main.infoDictionary ?? [:]
        let gameId = info["SkillzGameId"] as? String ?? ""
        let production = info["SkillzProduction"] as? Bool ?? false
        // allowExit: players can leave Skillz and go back to the full game
        CFSkillz.start(gameId: gameId, production: production, allowExit: true) { [weak self] info in
            self?.matchWillBegin(info)
        }
        // Skillz switches the app's audio session for its own screens, which made the game's sounds quiet and
        // choppy. Put the game's own setting back after Skillz starts and whenever the game is in front again.
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { SkillzBridgePlugin.restoreGameAudio() }
        NotificationCenter.default.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { _ in
            SkillzBridgePlugin.restoreGameAudio()
        }
        // back from the Skillz screens (Exit): restore the audio and let the game wake its Web Audio
        NotificationCenter.default.addObserver(forName: Notification.Name("CFSkillzWillExit"), object: nil, queue: .main) { [weak self] _ in
            SkillzBridgePlugin.restoreGameAudio()
            self?.notifyListeners("skillzDidExit", data: [:])
        }
    }

    /// The game's sounds: played even when the ring/silent switch is on silent (the Skillz screens play theirs
    /// that way too, so with .ambient the game was silent while Skillz wasn't), mixed with other apps' audio.
    /// The game's own sound button still mutes it.
    static func restoreGameAudio() {
        let s = AVAudioSession.sharedInstance()
        try? s.setCategory(.playback, mode: .default, options: [.mixWithOthers])
        try? s.setActive(true)
    }

    /// Skillz calls this when a match starts; the game picks it up through the matchWillBegin event.
    private func matchWillBegin(_ info: [String: Any]) {
        match = info
        SkillzBridgePlugin.restoreGameAudio()
        notifyListeners("matchWillBegin", data: info, retainUntilConsumed: true)
    }

    @objc func launch(_ call: CAPPluginCall) {
        guard isReady else { call.reject("Skillz is not set up in this build"); return }
        CFSkillz.launch()
        call.resolve()
    }

    @objc func getMatchInfo(_ call: CAPPluginCall) {
        if let m = match { var r = m; r["inMatch"] = true; r["enabled"] = isReady; call.resolve(r); return }
        call.resolve(["inMatch": false, "enabled": isReady])
    }

    @objc func randomInt(_ call: CAPPluginCall) {
        guard isReady else { call.reject("Skillz is not in this build"); return }
        let lo = max(0, call.getInt("min") ?? 0), hi = max(1, call.getInt("max") ?? 2147483646)
        call.resolve(["value": CFSkillz.randomInt(min: lo, max: hi)])
    }

    @objc func updateScore(_ call: CAPPluginCall) {
        if isReady { CFSkillz.updateScore(call.getInt("score") ?? 0) }
        call.resolve()
    }

    @objc func submitScore(_ call: CAPPluginCall) {
        guard isReady else { call.reject("Skillz is not in this build"); return }
        CFSkillz.submitScore(call.getInt("score") ?? 0, success: { call.resolve() }, failure: { err in call.reject(err) })
    }

    @objc func returnToSkillz(_ call: CAPPluginCall) {
        guard isReady else { call.resolve(["ok": false]); return }
        let ok = CFSkillz.returnToSkillz(done: { [weak self] in self?.match = nil })
        call.resolve(["ok": ok])
    }

    /// Fallback when submitScore fails: reports the score and opens the Skillz results screen.
    @objc func displayResults(_ call: CAPPluginCall) {
        guard isReady else { call.resolve(); return }
        CFSkillz.displayResults(score: call.getInt("score") ?? 0, done: { [weak self] in self?.match = nil; call.resolve() })
    }

    @objc func abortMatch(_ call: CAPPluginCall) {
        guard isReady else { call.resolve(); return }
        CFSkillz.abortMatch(done: { [weak self] in self?.match = nil; call.resolve() })
    }
}
