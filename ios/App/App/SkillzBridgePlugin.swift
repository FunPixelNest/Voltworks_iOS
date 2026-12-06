import Foundation
import UIKit
import Capacitor
#if canImport(Skillz)
import Skillz
#endif

/// The iOS half of window.SKILLZ (game-src/skillz.js). Same method names as the Android plugin
/// (android/app/src/skillz/java/.../SkillzBridgePlugin.java), so the game's JS is identical on both.
///
/// Registered by GameViewController (SceneDelegate.swift). Everything Skillz-specific is inside
/// `#if canImport(Skillz)`: until the Skillz pod is installed the app still builds, and Play shows a message
/// instead of opening Skillz.
///
/// Settings, in Info.plist: SkillzGameId (string, from developers.skillz.com) and
/// SkillzProduction (Boolean; NO = Sandbox with test money, YES = real cash, only after Skillz approval).
///
/// VERIFY on the first build with the framework: init, launch, tournamentWillBegin and getRandomNumber
/// are taken from docs.skillz.com's Swift samples. submitScore, returnToSkillz,
/// displayTournamentResults, notifyPlayerAbort, updatePlayersCurrentScore and SKZMatchInfo.id
/// come from the Objective-C selectors in the docs, so Xcode may suggest slightly
/// different Swift labels. They are all in the SDK section at the bottom of this file.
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

    #if canImport(Skillz)
    private var match: [String: Any]? = nil
    private lazy var skillzDelegate = Delegate(owner: self)

    override public func load() {
        let info = Bundle.main.infoDictionary ?? [:]
        let gameId = info["SkillzGameId"] as? String ?? ""
        let production = info["SkillzProduction"] as? Bool ?? false
        guard !gameId.isEmpty else { return }
        DispatchQueue.main.async {
            Skillz.skillzInstance().initWithGameId(gameId, for: self.skillzDelegate,
                                                   with: production ? SkillzEnvironment.production : SkillzEnvironment.sandbox,
                                                   allowExit: false)   // the app is Skillz-only: no exit back to a home screen
        }
    }

    /// Skillz calls this when a match starts; the game picks it up through the matchWillBegin event.
    fileprivate func matchWillBegin(_ info: [String: Any]) {
        match = info
        notifyListeners("matchWillBegin", data: info, retainUntilConsumed: true)
    }
    #endif

    private var isReady: Bool {
        #if canImport(Skillz)
        return !((Bundle.main.infoDictionary?["SkillzGameId"] as? String) ?? "").isEmpty
        #else
        return false
        #endif
    }

    @objc func launch(_ call: CAPPluginCall) {
        #if canImport(Skillz)
        guard isReady else { call.reject("Skillz is not set up: add SkillzGameId to Info.plist"); return }
        DispatchQueue.main.async { Skillz.skillzInstance().launch(); call.resolve() }
        #else
        call.reject("Skillz is not in this build")
        #endif
    }

    @objc func getMatchInfo(_ call: CAPPluginCall) {
        #if canImport(Skillz)
        if let m = match { var r = m; r["inMatch"] = true; r["enabled"] = isReady; call.resolve(r); return }
        #endif
        call.resolve(["inMatch": false, "enabled": isReady])
    }

    @objc func randomInt(_ call: CAPPluginCall) {
        #if canImport(Skillz)
        let lo = UInt(max(0, call.getInt("min") ?? 0)), hi = UInt(max(1, call.getInt("max") ?? 2147483646))
        call.resolve(["value": Int(Skillz.getRandomNumber(withMin: lo, andMax: hi))])
        #else
        call.reject("Skillz is not in this build")
        #endif
    }

    @objc func updateScore(_ call: CAPPluginCall) {
        #if canImport(Skillz)
        let s = NSNumber(value: call.getInt("score") ?? 0)
        DispatchQueue.main.async { Skillz.skillzInstance().updatePlayersCurrentScore(s) }
        #endif
        call.resolve()
    }

    @objc func submitScore(_ call: CAPPluginCall) {
        #if canImport(Skillz)
        let s = NSNumber(value: call.getInt("score") ?? 0)
        DispatchQueue.main.async {
            Skillz.skillzInstance().submitScore(s, withSuccess: { call.resolve() }, withFailure: { err in call.reject(err) })
        }
        #else
        call.reject("Skillz is not in this build")
        #endif
    }

    @objc func returnToSkillz(_ call: CAPPluginCall) {
        #if canImport(Skillz)
        DispatchQueue.main.async {
            Skillz.skillzInstance().returnToSkillz(completion: { self.match = nil; call.resolve(["ok": true]) })
        }
        #else
        call.resolve(["ok": false])
        #endif
    }

    /// Fallback when submitScore fails: reports the score and opens the Skillz results screen.
    @objc func displayResults(_ call: CAPPluginCall) {
        #if canImport(Skillz)
        let s = NSNumber(value: call.getInt("score") ?? 0)
        DispatchQueue.main.async {
            Skillz.skillzInstance().displayTournamentResults(withScore: s, withCompletion: { self.match = nil; call.resolve() })
        }
        #else
        call.resolve()
        #endif
    }

    @objc func abortMatch(_ call: CAPPluginCall) {
        #if canImport(Skillz)
        DispatchQueue.main.async {
            Skillz.skillzInstance().notifyPlayerAbort(completion: { self.match = nil; call.resolve() })
        }
        #else
        call.resolve()
        #endif
    }
}

#if canImport(Skillz)
/// The SkillzDelegate. Kept separate from the plugin so the plugin's own methods don't clash with Skillz's.
private class Delegate: NSObject, SkillzDelegate {
    weak var owner: SkillzBridgePlugin?
    init(owner: SkillzBridgePlugin) { self.owner = owner }

    func tournamentWillBegin(_ gameParameters: [AnyHashable: Any], with matchInfo: SKZMatchInfo) {
        // the game needs the match id and the tournament's gameplay parameters; the puzzles come from the shared random seed
        var info: [String: Any] = ["matchId": String(describing: matchInfo.id)]
        info["isCash"] = matchInfo.isCash   // practice matches show "MATCH" instead of "CASH MATCH"; check this label on the first build
        // the gameplay parameters set for this tournament in the Skillz Developer Console (puzzles, time_limit, tiers)
        var params: [String: String] = [:]
        for (k, v) in gameParameters { params[String(describing: k)] = String(describing: v) }
        info["gameParams"] = params
        DispatchQueue.main.async { self.owner?.matchWillBegin(info) }
    }

    func skillzWillExit() { }
}
#endif
