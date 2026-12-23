// src-tauri/gen/apple/Sources/businesskit/SafariAuth.mm
//
// In-app authentication browser sheet using SFSafariViewController (iOS Guideline 4).
// Presents WorkOS AuthKit inside the app with URL bar and SSL certificate inspection,
// keeps the app active in foreground so the localhost loopback callback works, and
// notifies Rust when the user manually dismisses the sheet.

#import <SafariServices/SafariServices.h>
#import <UIKit/UIKit.h>

typedef bool (*BKOpenSafariFn)(const char *url_cstr);
typedef void (*BKDismissSafariFn)(void);

extern "C" void bk_ios_safari_dismissed(void);
extern "C" void bk_ios_register_safari_bridge(BKOpenSafariFn open_fn, BKDismissSafariFn dismiss_fn);
extern "C" bool bk_ios_open_safari(const char *url_cstr);
extern "C" void bk_ios_dismiss_safari(void);

@interface BKSafariAuthController : NSObject <SFSafariViewControllerDelegate, UIAdaptivePresentationControllerDelegate>
@property (nonatomic, strong, nullable) SFSafariViewController *safariVC;
@property (nonatomic, assign) BOOL programmaticDismiss;
+ (instancetype)shared;
- (BOOL)presentURL:(NSURL *)url;
- (void)dismiss;
@end

@implementation BKSafariAuthController

+ (void)load {
    bk_ios_register_safari_bridge(bk_ios_open_safari, bk_ios_dismiss_safari);
}

+ (instancetype)shared {
    static BKSafariAuthController *instance = nil;
    static dispatch_once_t onceToken;
    dispatch_once(&onceToken, ^{
        instance = [[BKSafariAuthController alloc] init];
    });
    return instance;
}

- (nullable UIViewController *)topViewController {
    UIWindow *targetWindow = nil;
    for (UIScene *scene in UIApplication.sharedApplication.connectedScenes) {
        if (![scene isKindOfClass:[UIWindowScene class]]) {
            continue;
        }
        if (scene.activationState != UISceneActivationStateForegroundActive &&
            scene.activationState != UISceneActivationStateForegroundInactive) {
            continue;
        }
        UIWindowScene *windowScene = (UIWindowScene *)scene;
        for (UIWindow *window in windowScene.windows) {
            if (window.isKeyWindow && window.rootViewController) {
                targetWindow = window;
                break;
            }
            if (!targetWindow && window.rootViewController) {
                targetWindow = window;
            }
        }
        if (targetWindow && targetWindow.isKeyWindow) {
            break;
        }
    }

    UIViewController *vc = targetWindow.rootViewController;
    while (vc.presentedViewController && !vc.presentedViewController.isBeingDismissed) {
        vc = vc.presentedViewController;
    }
    return vc;
}

- (BOOL)presentURL:(NSURL *)url {
    if (!url || (![url.scheme.lowercaseString isEqualToString:@"https"] &&
                 ![url.scheme.lowercaseString isEqualToString:@"http"])) {
        return NO;
    }

    UIViewController *presenter = [self topViewController];
    if (!presenter) {
        return NO;
    }

    void (^showSheet)(void) = ^{
        SFSafariViewControllerConfiguration *config = [[SFSafariViewControllerConfiguration alloc] init];
        config.barCollapsingEnabled = NO;

        SFSafariViewController *safari = [[SFSafariViewController alloc] initWithURL:url configuration:config];
        safari.delegate = self;
        safari.modalPresentationStyle = UIModalPresentationPageSheet;
        safari.presentationController.delegate = self;
        safari.dismissButtonStyle = SFSafariViewControllerDismissButtonStyleCancel;

        self.programmaticDismiss = NO;
        self.safariVC = safari;
        [presenter presentViewController:safari animated:YES completion:nil];
    };

    if (self.safariVC && self.safariVC.presentingViewController) {
        SFSafariViewController *existing = self.safariVC;
        self.programmaticDismiss = YES;
        self.safariVC = nil;
        [existing dismissViewControllerAnimated:NO completion:showSheet];
    } else {
        showSheet();
    }

    return YES;
}

- (void)dismiss {
    SFSafariViewController *vc = self.safariVC;
    if (!vc) {
        return;
    }
    self.programmaticDismiss = YES;
    self.safariVC = nil;
    if (vc.presentingViewController) {
        [vc dismissViewControllerAnimated:YES completion:nil];
    }
}

- (void)notifyUserDismissed {
    if (self.programmaticDismiss) {
        self.programmaticDismiss = NO;
        return;
    }
    self.safariVC = nil;
    bk_ios_safari_dismissed();
}

- (void)safariViewControllerDidFinish:(SFSafariViewController *)controller {
    if (controller != nil && controller == self.safariVC) {
        [self notifyUserDismissed];
    }
}

- (void)presentationControllerDidDismiss:(UIPresentationController *)presentationController {
    if (presentationController.presentedViewController != nil &&
        presentationController.presentedViewController == self.safariVC) {
        [self notifyUserDismissed];
    }
}

@end

extern "C" bool bk_ios_open_safari(const char *url_cstr) {
    if (!url_cstr) {
        return false;
    }
    NSString *urlString = [NSString stringWithUTF8String:url_cstr];
    if (!urlString.length) {
        return false;
    }
    NSURL *url = [NSURL URLWithString:urlString];
    if (!url) {
        return false;
    }

    if ([NSThread isMainThread]) {
        return [[BKSafariAuthController shared] presentURL:url];
    }

    __block BOOL presented = NO;
    dispatch_sync(dispatch_get_main_queue(), ^{
        presented = [[BKSafariAuthController shared] presentURL:url];
    });
    return presented;
}

extern "C" void bk_ios_dismiss_safari(void) {
    if ([NSThread isMainThread]) {
        [[BKSafariAuthController shared] dismiss];
        return;
    }
    dispatch_async(dispatch_get_main_queue(), ^{
        [[BKSafariAuthController shared] dismiss];
    });
}
