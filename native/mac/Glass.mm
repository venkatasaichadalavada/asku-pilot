// Apple's Liquid Glass behind parts of Asku's windows. The page says where its glass pieces are and this puts real
// NSGlassEffectViews there, under the page. Electron has no such view of its own. Before macOS 26 the page draws its glass itself.
// The few Node-API calls it needs are declared here, so building it takes nothing but Apple's command line tools.
#import <AppKit/AppKit.h>
#import <QuartzCore/QuartzCore.h>
#import <objc/runtime.h>

extern "C" {
typedef struct napi_env__ *napi_env; typedef struct napi_value__ *napi_value; typedef struct napi_callback_info__ *napi_callback_info;
typedef napi_value (*napi_callback)(napi_env, napi_callback_info);
int napi_get_cb_info(napi_env, napi_callback_info, size_t *, napi_value *, napi_value *, void **);
int napi_get_buffer_info(napi_env, napi_value, void **, size_t *);
int napi_get_value_string_utf8(napi_env, napi_value, char *, size_t, size_t *);
int napi_get_boolean(napi_env, bool, napi_value *);
int napi_create_function(napi_env, const char *, size_t, napi_callback, void *, napi_value *);
int napi_set_named_property(napi_env, napi_value, const char *, napi_value);
}

static char kPieces;
static Class Glass() { return NSClassFromString(@"NSGlassEffectView"); }

/// pieces: [{id, x, y, w, h, r, tint: "#rrggbbaa"}], measured from the top left of the page.
static bool place(NSView *web, NSArray<NSDictionary *> *pieces, bool dark) {
    NSView *host = web.window.contentView;
    if (!host || !Glass()) return false;
    NSMutableDictionary<NSString *, NSView *> *have = objc_getAssociatedObject(host, &kPieces);
    if (!have) { have = [NSMutableDictionary new]; objc_setAssociatedObject(host, &kPieces, have, OBJC_ASSOCIATION_RETAIN); }
    NSMutableSet *gone = [NSMutableSet setWithArray:have.allKeys];
    [CATransaction begin]; [CATransaction setDisableActions:YES];
    for (NSDictionary *p in pieces) {
        NSString *key = p[@"id"]; CGFloat h = [p[@"h"] doubleValue], y = [p[@"y"] doubleValue], r = [p[@"r"] doubleValue];
        NSRect f = NSMakeRect([p[@"x"] doubleValue], host.isFlipped ? y : host.bounds.size.height - y - h, [p[@"w"] doubleValue], h);
        NSView *v = have[key];
        if (!v) { v = [[Glass() alloc] initWithFrame:f]; have[key] = v; 
            // Right behind the page, and in front of the window's own blurred background if it has one.
            NSView *page = nil;
            for (NSView *s in host.subviews) if (![s isKindOfClass:NSVisualEffectView.class] && ![s isKindOfClass:Glass()]) { page = s; break; }
            [host addSubview:v positioned:NSWindowBelow relativeTo:page];
        }
        [gone removeObject:key];
        if (!NSEqualRects(v.frame, f)) v.frame = f;
        [v setValue:@(r) forKey:@"cornerRadius"];
        unsigned c = 0; [[NSScanner scannerWithString:[p[@"tint"] substringFromIndex:1]] scanHexInt:&c];
        [v setValue:[NSColor colorWithSRGBRed:((c >> 24) & 255) / 255. green:((c >> 16) & 255) / 255. blue:((c >> 8) & 255) / 255. alpha:(c & 255) / 255.] forKey:@"tintColor"];
        v.appearance = [NSAppearance appearanceNamed:dark ? NSAppearanceNameDarkAqua : NSAppearanceNameAqua];
    }
    for (NSString *key in gone) { [have[key] removeFromSuperview]; [have removeObjectForKey:key]; }
    [CATransaction commit];
    return true;
}

/// place(window.getNativeWindowHandle(), JSON) and place() to ask whether this Mac has it.
static napi_value Place(napi_env env, napi_callback_info info) {
    size_t n = 2; napi_value a[2], out; napi_get_cb_info(env, info, &n, a, nullptr, nullptr);
    bool ok = Glass() != nil;
    if (ok && n == 2) @autoreleasepool {
        void *data; size_t length = 0, size = 0;
        if (napi_get_buffer_info(env, a[0], &data, &length) == 0 && length == sizeof(void *) && napi_get_value_string_utf8(env, a[1], nullptr, 0, &size) == 0) {
            NSMutableData *text = [NSMutableData dataWithLength:size + 1]; napi_get_value_string_utf8(env, a[1], (char *)text.mutableBytes, size + 1, &size); text.length = size;
            NSDictionary *o = [NSJSONSerialization JSONObjectWithData:text options:0 error:nil];
            ok = [o isKindOfClass:NSDictionary.class] && place(*(__unsafe_unretained NSView **)data, o[@"pieces"], [o[@"dark"] boolValue]);
        } else ok = false;
    }
    napi_get_boolean(env, ok, &out); return out;
}
extern "C" __attribute__((visibility("default"))) napi_value napi_register_module_v1(napi_env env, napi_value exports) {
    napi_value f; napi_create_function(env, "place", 5, Place, nullptr, &f); napi_set_named_property(env, exports, "place", f); return exports;
}
