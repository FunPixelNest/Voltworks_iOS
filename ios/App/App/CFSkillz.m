#import "CFSkillz.h"

#if __has_include(<Skillz/Skillz.h>)
#import <Skillz/Skillz.h>

@interface CFSkillzDelegate : NSObject <SkillzDelegate>
@property (nonatomic, copy) void (^onMatch)(NSDictionary<NSString *, id> *info);
@end

@implementation CFSkillzDelegate
- (void)tournamentWillBegin:(NSDictionary *)gameParameters withMatchInfo:(SKZMatchInfo *)matchInfo {
    // the gameplay parameters set for this tournament in the Skillz Developer Console (puzzles, time_limit, tiers)
    NSMutableDictionary<NSString *, NSString *> *params = [NSMutableDictionary dictionary];
    [gameParameters enumerateKeysAndObjectsUsingBlock:^(id k, id v, BOOL *stop) {
        params[[k description]] = [v description];
    }];
    NSDictionary *info = @{ @"matchId": [matchInfo.id description] ?: @"",
                            @"isCash": @(matchInfo.isCash),
                            @"gameParams": params };
    void (^cb)(NSDictionary *) = self.onMatch;
    dispatch_async(dispatch_get_main_queue(), ^{ if (cb) cb(info); });
}
- (void)skillzWillExit { }
@end

static CFSkillzDelegate *sDelegate;

@implementation CFSkillz
+ (BOOL)isAvailable { return YES; }

+ (void)startWithGameId:(NSString *)gameId production:(BOOL)production allowExit:(BOOL)allowExit
                onMatch:(void (^)(NSDictionary<NSString *, id> *))onMatch {
    dispatch_async(dispatch_get_main_queue(), ^{
        sDelegate = [CFSkillzDelegate new];
        sDelegate.onMatch = onMatch;
        [[Skillz skillzInstance] initWithGameId:gameId forDelegate:sDelegate
                                withEnvironment:(production ? SkillzProduction : SkillzSandbox) allowExit:allowExit];
    });
}

+ (void)launch { dispatch_async(dispatch_get_main_queue(), ^{ [[Skillz skillzInstance] launchSkillz]; }); }

+ (NSInteger)randomIntMin:(NSInteger)min max:(NSInteger)max {
    return (NSInteger)[Skillz getRandomNumberWithMin:(NSUInteger)MAX(0, min) andMax:(NSUInteger)MAX(1, max)];
}

+ (void)updateScore:(NSInteger)score {
    dispatch_async(dispatch_get_main_queue(), ^{ [[Skillz skillzInstance] updatePlayersCurrentScore:@(score)]; });
}

+ (void)submitScore:(NSInteger)score success:(void (^)(void))success failure:(void (^)(NSString *))failure {
    dispatch_async(dispatch_get_main_queue(), ^{
        [[Skillz skillzInstance] submitScore:@(score) withSuccess:success withFailure:failure];
    });
}

+ (BOOL)returnToSkillz:(void (^)(void))done {
    __block BOOL ok = NO;
    if ([NSThread isMainThread]) ok = [[Skillz skillzInstance] returnToSkillzWithCompletion:done];
    else dispatch_sync(dispatch_get_main_queue(), ^{ ok = [[Skillz skillzInstance] returnToSkillzWithCompletion:done]; });
    return ok;
}

+ (void)displayResults:(NSInteger)score done:(void (^)(void))done {
    dispatch_async(dispatch_get_main_queue(), ^{
        [[Skillz skillzInstance] displayTournamentResultsWithScore:@(score) withCompletion:done];
    });
}

+ (void)abortMatch:(void (^)(void))done {
    dispatch_async(dispatch_get_main_queue(), ^{ [[Skillz skillzInstance] notifyPlayerAbortWithCompletion:done]; });
}
@end

#else   // no Skillz pod in this build: everything is a no-op

@implementation CFSkillz
+ (BOOL)isAvailable { return NO; }
+ (void)startWithGameId:(NSString *)gameId production:(BOOL)production allowExit:(BOOL)allowExit
                onMatch:(void (^)(NSDictionary<NSString *, id> *))onMatch { }
+ (void)launch { }
+ (NSInteger)randomIntMin:(NSInteger)min max:(NSInteger)max { return min; }
+ (void)updateScore:(NSInteger)score { }
+ (void)submitScore:(NSInteger)score success:(void (^)(void))success failure:(void (^)(NSString *))failure { failure(@"Skillz is not in this build"); }
+ (BOOL)returnToSkillz:(void (^)(void))done { return NO; }
+ (void)displayResults:(NSInteger)score done:(void (^)(void))done { done(); }
+ (void)abortMatch:(void (^)(void))done { done(); }
@end

#endif
