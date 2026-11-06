npm run ios:dev

> businesskit@0.0.23 ios:dev
> node scripts/dev-ios.js

Detected iOS devices:
  [0] Kumar’s iPhone (iPhone13,1)
  [1] Kumar’s iPad (iPad16,3)
  [2] iPhone 17 Pro (iPhone18,1)
  [3] iPad (A16) (iPad15,7)
  Enter an index for a device above.
Device: 1
Detected connected device: Kumar’s iPad (iPad16,3) with target "aarch64-apple-ios"
        Info Using 192.168.29.159 to access the development server.
        Info Replacing devUrl host with 192.168.29.159. If your frontend is not listening on that address, try configuring your development server to use the `TAURI_DEV_HOST` environment variable or 0.0.0.0 as host.
     Running BeforeDevCommand (`VITE_PORT=5174 npm run dev`)

> businesskit@0.0.23 dev
> vite --mode ssr

  VITE v7.3.1   ssr   ready in 1008 ms

  ➜  Local:   <http://localhost:5174/>
  ➜  Network: <http://127.0.2.2:5174/>
  ➜  Network: <http://127.0.2.3:5174/>
  ➜  Network: <http://192.168.29.159:5174/>
  ➜  Network: <http://172.16.0.2:5174/>
  ➜  Network: <http://169.254.172.179:5174/>
Building app...

  🚧 Please note that development mode is slower than production.
Command line invocation:
    /Applications/Xcode.app/Contents/Developer/usr/bin/xcodebuild -allowProvisioningUpdates -destination id=00008132-000811961A39001C -scheme businesskit_iOS -workspace /Users/2.o/businesskit/src-tauri/gen/apple/businesskit.xcodeproj/project.xcworkspace/ -sdk iphoneos -configuration debug build

Build settings from command line:
    SDKROOT = iphoneos27.1

ComputePackagePrebuildTargetDependencyGraph

Prepare packages

CreateBuildRequest

SendProjectDescription

CreateBuildOperation

ComputeTargetDependencyGraph
note: Building targets in dependency order
note: Target dependency graph (1 target)
    Target 'businesskit_iOS' in project 'businesskit' (no dependencies)

GatherProvisioningInputs

CreateBuildDescription

ExecuteExternalTool /Applications/Xcode.app/Contents/Developer/Toolchains/XcodeDefault.xctoolchain/usr/bin/clang -v -E -dM -isysroot /Applications/Xcode.app/Contents/Developer/Platforms/iPhoneOS.platform/Developer/SDKs/iPhoneOS27.1.sdk -x c -c /dev/null

ExecuteExternalTool /Applications/Xcode.app/Contents/Developer/Toolchains/XcodeDefault.xctoolchain/usr/bin/clang -v -E -dM -arch arm64 -isysroot /Applications/Xcode.app/Contents/Developer/Platforms/iPhoneOS.platform/Developer/SDKs/iPhoneOS27.1.sdk -x objective-c++ -c /dev/null

ExecuteExternalTool /Applications/Xcode.app/Contents/Developer/usr/bin/ibtool --version --output-format xml1

ExecuteExternalTool /Applications/Xcode.app/Contents/Developer/Toolchains/XcodeDefault.xctoolchain/usr/bin/clang -v -E -dM -arch arm64 -isysroot /Applications/Xcode.app/Contents/Developer/Platforms/iPhoneOS.platform/Developer/SDKs/iPhoneOS27.1.sdk -x c -c /dev/null

ExecuteExternalTool /Applications/Xcode.app/Contents/Developer/usr/bin/actool --print-asset-tag-combinations --output-format xml1 /Users/2.o/businesskit/src-tauri/gen/apple/Assets.xcassets

ExecuteExternalTool /Applications/Xcode.app/Contents/Developer/usr/bin/actool --version --output-format xml1

ExecuteExternalTool /Applications/Xcode.app/Contents/Developer/Toolchains/XcodeDefault.xctoolchain/usr/bin/ld -version_details

Build description signature: 3c05834f0d5e1a7f2324bb2ecd1ba0a8
Build description path: /Users/2.o/Library/Developer/Xcode/DerivedData/businesskit-cnghvkqwjgrcdefhsqwjgenzlupv/Build/Intermediates.noindex/XCBuildData/3c05834f0d5e1a7f2324bb2ecd1ba0a8.xcbuilddata
/Users/2.o/businesskit/src-tauri/gen/apple/businesskit.xcodeproj: error: "businesskit_iOS" requires a provisioning profile. Select a provisioning profile in the Signing & Capabilities editor. (in target 'businesskit_iOS' from project 'businesskit')
note: Run script build phase 'Build Rust Code' will be run during every build because the option to run the script phase "Based on dependency analysis" is unchecked. (in target 'businesskit_iOS' from project 'businesskit')
**BUILD FAILED**

The following build commands failed:
 Building workspace businesskit with scheme businesskit_iOS and configuration debug
(1 failure)
failed to run iOS app: failed to build with xcodebuild: command ["xcodebuild"] exited with code 65
       Error failed to run iOS app: failed to build with xcodebuild: command ["xcodebuild"] exited with code 65

 export _DISCOVER_COMMAND_LINE_LINKER_INPUTS_INCLUDE_WL\=YES
    export_LD_MULTIARCH\=YES
    export_SWIFT_EXPLICIT_MODULES_ALLOW_CXX_INTEROP\=YES
    export_WRAPPER_CONTENTS_DIR_SHALLOW_BUNDLE_NO\=/Contents
    export_WRAPPER_PARENT_PATH_SHALLOW_BUNDLE_NO\=/..
    export_WRAPPER_RESOURCES_DIR_SHALLOW_BUNDLE_NO\=/Resources
    export **ARCHS**\=arm64
    export __DIAGNOSE_DEPRECATED_ARCHS\=YES
    export__DIAGNOSE_INVALID_DEPLOYMENT_TARGET_AS_ERROR\=YES
    export __IS_NOT_MACOS\=YES
    export__IS_NOT_MACOS_macosx\=NO
    export __IS_NOT_SIMULATOR\=YES
    export__IS_NOT_SIMULATOR_simulator\=NO
    export __ORIGINAL_SDK_DEFINED_LLVM_TARGET_TRIPLE_SYS\=ios
    export arch\=undefined_arch
    export diagnostic_message_length\=68
    export variant\=normal
    /bin/sh -c /Users/2.o/Library/Developer/Xcode/DerivedData/businesskit-cnghvkqwjgrcdefhsqwjgenzlupv/Build/Intermediates.noindex/businesskit.build/debug-iphoneos/businesskit_iOS.build/Script-694FF31BDB1A0013B1645DEE.sh
        Info connection; remote_addr=127.0.0.1:64472 conn_id=0
   Compiling businesskit v0.0.23 (/Users/2.o/businesskit/src-tauri)
error: failed to write to `/Users/2.o/businesskit/src-tauri/target/aarch64-apple-ios/debug/deps/rmetaBGu0MV/full.rmeta`: No space left on device (os error 28)

error: could not compile `businesskit` (lib) due to 1 previous error
       Error failed to compile iOS app: Failed to run `cargo build`: command ["cargo", "build", "--package", "businesskit", "--manifest-path", "/Users/2.o/businesskit/src-tauri/Cargo.toml", "--target", "aarch64-apple-ios", "--features", "", "--lib", "--no-default-features"] exited with code 101
Command PhaseScriptExecution failed with a nonzero exit code

PruneExplicitPrecompiledModules /Users/2.o/Library/Developer/Xcode/DerivedData/businesskit-cnghvkqwjgrcdefhsqwjgenzlupv/Build/Intermediates.noindex/ExplicitPrecompiledModules

PruneExplicitPrecompiledModules /Users/2.o/Library/Developer/Xcode/DerivedData/businesskit-cnghvkqwjgrcdefhsqwjgenzlupv/Build/Intermediates.noindex/SwiftExplicitPrecompiledModules

PruneExplicitPrecompiledModules /Users/2.o/Library/Developer/Xcode/DerivedData/SDKExplicitPrecompiledModules

**BUILD FAILED**

The following build commands failed:
 PhaseScriptExecution Build\ Rust\ Code /Users/2.o/Library/Developer/Xcode/DerivedData/businesskit-cnghvkqwjgrcdefhsqwjgenzlupv/Build/Intermediates.noindex/businesskit.build/debug-iphoneos/businesskit_iOS.build/Script-694FF31BDB1A0013B1645DEE.sh (in target 'businesskit_iOS' from project 'businesskit')
 Building workspace businesskit with scheme businesskit_iOS and configuration debug
(2 failures)
failed to run iOS app: failed to build with xcodebuild: command ["xcodebuild"] exited with code 65
       Error failed to run iOS app: failed to build with xcodebuild: command ["xcodebuild"] exited with code 65

CodeSign /Users/2.o/Library/Developer/Xcode/DerivedData/businesskit-cnghvkqwjgrcdefhsqwjgenzlupv/Build/Products/debug-iphoneos/BusinessKit.app (in target 'businesskit_iOS' from project 'businesskit')
    cd /Users/2.o/businesskit/src-tauri/gen/apple

    Signing Identity:     "Apple Development: kumarofficial@icloud.com (52X9Y36L4L)"
    Provisioning Profile: "iOS Team Provisioning Profile: io.businesskit.desktop"
                          (7b58e4b9-9dd1-4adf-9e07-285a19136598)
    
    /usr/bin/codesign --force --sign A0CF90A720A737364C4C054003E18BC46B35448C --entitlements /Users/2.o/Library/Developer/Xcode/DerivedData/businesskit-cnghvkqwjgrcdefhsqwjgenzlupv/Build/Intermediates.noindex/businesskit.build/debug-iphoneos/businesskit_iOS.build/BusinessKit.app.xcent --timestamp\=none --generate-entitlement-der /Users/2.o/Library/Developer/Xcode/DerivedData/businesskit-cnghvkqwjgrcdefhsqwjgenzlupv/Build/Products/debug-iphoneos/BusinessKit.app

Validate /Users/2.o/Library/Developer/Xcode/DerivedData/businesskit-cnghvkqwjgrcdefhsqwjgenzlupv/Build/Products/debug-iphoneos/BusinessKit.app (in target 'businesskit_iOS' from project 'businesskit')
    cd /Users/2.o/businesskit/src-tauri/gen/apple
    builtin-validationUtility /Users/2.o/Library/Developer/Xcode/DerivedData/businesskit-cnghvkqwjgrcdefhsqwjgenzlupv/Build/Products/debug-iphoneos/BusinessKit.app -shallow-bundle -infoplist-subpath Info.plist

PruneExplicitPrecompiledModules /Users/2.o/Library/Developer/Xcode/DerivedData/businesskit-cnghvkqwjgrcdefhsqwjgenzlupv/Build/Intermediates.noindex/SwiftExplicitPrecompiledModules

PruneExplicitPrecompiledModules /Users/2.o/Library/Developer/Xcode/DerivedData/businesskit-cnghvkqwjgrcdefhsqwjgenzlupv/Build/Intermediates.noindex/ExplicitPrecompiledModules

PruneExplicitPrecompiledModules /Users/2.o/Library/Developer/Xcode/DerivedData/SDKExplicitPrecompiledModules

**BUILD SUCCEEDED**

Archiving app...
--- xcodebuild: WARNING: Using the first of multiple matching destinations:
{ platform:iOS, id:dvtdevice-DVTiPhonePlaceholder-iphoneos:placeholder, name:Any iOS Device }
{ platform:iOS Simulator, id:dvtdevice-DVTiOSDeviceSimulatorPlaceholder-iphonesimulator:placeholder, name:Any iOS Simulator Device }
{ platform:iOS, arch:arm64, id:00008132-000811961A39001C, name:Kumar’s iPad }
{ platform:iOS, arch:arm64, id:00008101-001378913E44001E, name:Kumar’s iPhone }
{ platform:macOS, arch:arm64, variant:Designed for [iPad,iPhone], id:00008132-0014696E0CA2401C, name:My Mac }
        Info connection; remote_addr=127.0.0.1:65379 conn_id=1
/Users/2.o/businesskit/src-tauri/gen/apple/businesskit.xcodeproj: businesskit_iOS: ld: warning: __eh_frame section too large (max 16MB) to encode dwarf unwind offsets in compact unwind table, performance of exception handling might be affected
note: Run script build phase 'Build Rust Code' will be run during every build because the option to run the script phase "Based on dependency analysis" is unchecked. (in target 'businesskit_iOS' from project 'businesskit')
Exporting app...
2026-11-06 16:31:22.287 xcodebuild[99978:189337658] [MT] IDEDistribution: -[IDEDistributionLogging_createLoggingBundleAtPath:]: Created bundle at path "/var/folders/jg/czld7lbd4x9c07k5x1j6njrr0000gn/T/businesskit_iOS_2026-11-06_16-31-22.286.xcdistributionlogs".
Exported businesskit_iOS to: /Users/2.o/businesskit/src-tauri/gen/apple/build
Extracting IPA...
Archive:  /Users/2.o/businesskit/src-tauri/gen/apple/build/BusinessKit.ipa
  inflating: /Users/2.o/businesskit/src-tauri/gen/apple/build/Payload/BusinessKit.app/_CodeSignature/CodeResources  
  inflating: /Users/2.o/businesskit/src-tauri/gen/apple/build/Payload/BusinessKit.app/AppIcon60x60@2x.png  
  inflating: /Users/2.o/businesskit/src-tauri/gen/apple/build/Payload/BusinessKit.app/BusinessKit  
  inflating: /Users/2.o/businesskit/src-tauri/gen/apple/build/Payload/BusinessKit.app/Assets.car  
  inflating: /Users/2.o/businesskit/src-tauri/gen/apple/build/Payload/BusinessKit.app/AppIcon76x76@2x~ipad.png  
  inflating: /Users/2.o/businesskit/src-tauri/gen/apple/build/Payload/BusinessKit.app/LaunchScreen.storyboardc/Y6W-OH-hqX-view-5EZ-qb-Rvc.nib  
  inflating: /Users/2.o/businesskit/src-tauri/gen/apple/build/Payload/BusinessKit.app/LaunchScreen.storyboardc/Info.plist  
  inflating: /Users/2.o/businesskit/src-tauri/gen/apple/build/Payload/BusinessKit.app/LaunchScreen.storyboardc/UIViewController-Y6W-OH-hqX.nib  
  inflating: /Users/2.o/businesskit/src-tauri/gen/apple/build/Payload/BusinessKit.app/embedded.mobileprovision  
  inflating: /Users/2.o/businesskit/src-tauri/gen/apple/build/Payload/BusinessKit.app/assets/.gitkeep  
 extracting: /Users/2.o/businesskit/src-tauri/gen/apple/build/Payload/BusinessKit.app/assets/user_db.sqlite  
  inflating: /Users/2.o/businesskit/src-tauri/gen/apple/build/Payload/BusinessKit.app/Info.plist  
  inflating: /Users/2.o/businesskit/src-tauri/gen/apple/build/Payload/BusinessKit.app/PkgInfo  
Deploying app to device...
App installed:
• bundleID: io.businesskit.desktop
• installationURL: file:///private/var/containers/Bundle/Application/1EC18BC0-F6C8-4CFA-B1FC-10B02A989F80/BusinessKit.app/
• launchServicesIdentifier: unknown
• databaseUUID: 9CCE4B99-F196-4A96-8D72-75D6F42E035D
• databaseSequenceNumber: 1772
• options:
Launched application with io.businesskit.desktop bundle identifier.
/opt/homebrew/bin/idevicesyslog
        Info Watching /Users/2.o/businesskit/src-tauri for changes...
[connected:00008132-000811961A39001C]
