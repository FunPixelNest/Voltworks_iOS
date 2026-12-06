// Objective-C wrapper around the Skillz SDK.
//
// Why: the Skillz framework ships a compiled Swift module that only loads in the exact Xcode it was built with
// (Swift 6.2 / Xcode 26.0), but the rest of the app needs a newer Xcode. Objective-C reads the framework's plain
// headers instead, which work with any Xcode. So Swift (SkillzBridgePlugin.swift) never imports Skillz: it calls
// this class, which only uses Foundation types. Without the Skillz pod it builds too, and isAvailable is NO.
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

@interface CFSkillz : NSObject
+ (BOOL)isAvailable NS_SWIFT_NAME(isAvailable());
/// onMatch gets: matchId (string), isCash (bool), gameParams (string → string)
+ (void)startWithGameId:(NSString *)gameId production:(BOOL)production allowExit:(BOOL)allowExit
                onMatch:(void (^)(NSDictionary<NSString *, id> *info))onMatch
    NS_SWIFT_NAME(start(gameId:production:allowExit:onMatch:));
+ (void)launch NS_SWIFT_NAME(launch());
+ (NSInteger)randomIntMin:(NSInteger)min max:(NSInteger)max NS_SWIFT_NAME(randomInt(min:max:));
+ (void)updateScore:(NSInteger)score NS_SWIFT_NAME(updateScore(_:));
+ (void)submitScore:(NSInteger)score success:(void (^)(void))success failure:(void (^)(NSString *message))failure
    NS_SWIFT_NAME(submitScore(_:success:failure:));
+ (BOOL)returnToSkillz:(void (^)(void))done NS_SWIFT_NAME(returnToSkillz(done:));
+ (void)displayResults:(NSInteger)score done:(void (^)(void))done NS_SWIFT_NAME(displayResults(score:done:));
+ (void)abortMatch:(void (^)(void))done NS_SWIFT_NAME(abortMatch(done:));
@end

NS_ASSUME_NONNULL_END
