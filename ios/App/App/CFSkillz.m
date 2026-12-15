#import "CFSkillz.h"
#import <objc/message.h>

#pragma mark - UIAlertView shim
// The Skillz SDK still shows some messages with UIAlertView. On iOS 27, -[UIAlertView initWithFrame:] throws, which
// crashed build 23 at launch. This replaces UIAlertView's initializers with a small stand-in object that shows the
// same title and message with UIAlertController and reports button taps to the original delegate.
#import <objc/runtime.h>
#import <UIKit/UIKit.h>

@interface CFAlertShim : NSObject
@property (nonatomic, copy) NSString *title;
@property (nonatomic, copy) NSString *message;
@property (nonatomic, weak) id delegate;
@property (nonatomic) NSInteger tag;
@property (nonatomic, strong) NSMutableArray<NSString *> *buttons;
@property (nonatomic) NSInteger cancelButtonIndex;
@end

static void CFInstallAlertShim(void);

@implementation CFAlertShim
+ (void)load { CFInstallAlertShim(); }
- (instancetype)init { if ((self = [super init])) { _buttons = [NSMutableArray array]; _cancelButtonIndex = -1; } return self; }
- (NSInteger)addButtonWithTitle:(NSString *)t { [self.buttons addObject:t ?: @""]; return (NSInteger)self.buttons.count - 1; }
- (NSInteger)numberOfButtons { return (NSInteger)self.buttons.count; }
- (NSString *)buttonTitleAtIndex:(NSInteger)i { return i >= 0 && i < (NSInteger)self.buttons.count ? self.buttons[i] : nil; }
- (BOOL)isVisible { return NO; }
- (void)dismissWithClickedButtonIndex:(NSInteger)i animated:(BOOL)a { }
- (void)show {
    NSLog(@"[CFSkillz] alert: %@ — %@", self.title, self.message);
    dispatch_async(dispatch_get_main_queue(), ^{
        UIAlertController *ac = [UIAlertController alertControllerWithTitle:self.title message:self.message
                                                             preferredStyle:UIAlertControllerStyleAlert];
        if (self.buttons.count == 0) [self.buttons addObject:@"OK"];
        [self.buttons enumerateObjectsUsingBlock:^(NSString *t, NSUInteger idx, BOOL *stop) {
            UIAlertActionStyle st = ((NSInteger)idx == self.cancelButtonIndex) ? UIAlertActionStyleCancel : UIAlertActionStyleDefault;
            [ac addAction:[UIAlertAction actionWithTitle:t style:st handler:^(UIAlertAction *x) {
                id d = self.delegate;
                SEL s1 = NSSelectorFromString(@"alertView:clickedButtonAtIndex:");
                SEL s2 = NSSelectorFromString(@"alertView:didDismissWithButtonIndex:");
                if ([d respondsToSelector:s1]) ((void (*)(id, SEL, id, NSInteger))objc_msgSend)(d, s1, self, (NSInteger)idx);
                if ([d respondsToSelector:s2]) ((void (*)(id, SEL, id, NSInteger))objc_msgSend)(d, s2, self, (NSInteger)idx);
            }]];
        }];
        UIViewController *top = nil;
        for (UIScene *sc in UIApplication.sharedApplication.connectedScenes) {
            if (![sc isKindOfClass:UIWindowScene.class]) continue;
            for (UIWindow *w in ((UIWindowScene *)sc).windows) if (w.isKeyWindow) top = w.rootViewController;
        }
        while (top.presentedViewController) top = top.presentedViewController;
        [top presentViewController:ac animated:YES completion:nil];
        objc_setAssociatedObject(ac, "cfshim", self, OBJC_ASSOCIATION_RETAIN);   // keep the shim alive while shown
    });
}
// anything else UIAlertView-ish that Skillz calls is ignored instead of crashing
- (NSMethodSignature *)methodSignatureForSelector:(SEL)sel {
    return [super methodSignatureForSelector:sel] ?: [NSMethodSignature signatureWithObjCTypes:"@@:"];
}
- (void)forwardInvocation:(NSInvocation *)inv { id nilObj = nil; if (inv.methodSignature.methodReturnLength == sizeof(id)) [inv setReturnValue:&nilObj]; }
@end

static void CFInstallAlertShim(void) {
    Class c = NSClassFromString(@"UIAlertView");
    if (!c) return;
    SEL full = NSSelectorFromString(@"initWithTitle:message:delegate:cancelButtonTitle:otherButtonTitles:");
    // otherButtonTitles is a nil-terminated variadic list. On arm64 variadic arguments are passed on the stack, so
    // they can't be read from a block; the alert gets the cancel button (or OK) only.
    // These replace init methods, whose callers expect a +1 (retained) object, hence CFBridgingRetain.
    IMP fullImp = imp_implementationWithBlock(^id(id selfObj, NSString *t, NSString *m, id d, NSString *cancel) {
        CFAlertShim *a = [CFAlertShim new];
        a.title = t; a.message = m; a.delegate = d;
        if (cancel) a.cancelButtonIndex = [a addButtonWithTitle:cancel];
        return (__bridge id)CFBridgingRetain(a);
    });
    Method mf = class_getInstanceMethod(c, full);
    if (mf) method_setImplementation(mf, fullImp);
    IMP plainImp = imp_implementationWithBlock(^id(id selfObj) { return (__bridge id)CFBridgingRetain([CFAlertShim new]); });
    Method mi = class_getInstanceMethod(c, @selector(init));
    if (mi) class_replaceMethod(c, @selector(init), plainImp, method_getTypeEncoding(mi));
    IMP frameImp = imp_implementationWithBlock(^id(id selfObj, CGRect r) { return (__bridge id)CFBridgingRetain([CFAlertShim new]); });
    Method mfr = class_getInstanceMethod(c, @selector(initWithFrame:));
    if (mfr) class_replaceMethod(c, @selector(initWithFrame:), frameImp, method_getTypeEncoding(mfr));
}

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
// the player left Skillz and is back in the game: SkillzBridgePlugin puts the game's audio back
- (void)skillzWillExit {
    dispatch_async(dispatch_get_main_queue(), ^{ [NSNotificationCenter.defaultCenter postNotificationName:@"CFSkillzWillExit" object:nil]; });
}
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
