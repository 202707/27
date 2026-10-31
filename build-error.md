
  VITE v7.3.1   ssr   ready in 1015 ms

  ➜  Local:   <http://localhost:5174/>
  ➜  Network: <http://192.168.29.159:5174/>
  ➜  Network: <http://169.254.144.128:5174/>
Building app...

  🚧 Please note that development mode is slower than production.
Command line invocation:
    /Applications/Xcode.app/Contents/Developer/usr/bin/xcodebuild -allowProvisioningUpdates -destination id=00008101-001378913E44001E -scheme businesskit_iOS -workspace /Users/2.o/businesskit/src-tauri/gen/apple/businesskit.xcodeproj/project.xcworkspace/ -sdk iphoneos -configuration debug build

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

Build description signature: d034b713800fb2902807e38113aec580
Build description path: /Users/2.o/Library/Developer/Xcode/DerivedData/businesskit-cnghvkqwjgrcdefhsqwjgenzlupv/Build/Intermediates.noindex/XCBuildData/d034b713800fb2902807e38113aec580.xcbuilddata
/Users/2.o/businesskit/src-tauri/gen/apple/businesskit.xcodeproj: error: Device "Kumar’s iPhone" isn't registered in your developer account. The device must be registered in order to be included in a provisioning profile. (in target 'businesskit_iOS' from project 'businesskit')
/Users/2.o/businesskit/src-tauri/gen/apple/businesskit.xcodeproj: error: Provisioning profile "iOS Team Provisioning Profile: io.businesskit.desktop" doesn't include the currently selected device "Kumar’s iPhone" (identifier 00008101-001378913E44001E). (in target 'businesskit_iOS' from project 'businesskit')
note: Run script build phase 'Build Rust Code' will be run during every build because the option to run the script phase "Based on dependency analysis" is unchecked. (in target 'businesskit_iOS' from project 'businesskit')
**BUILD FAILED**

The following build commands failed:
 Building workspace businesskit with scheme businesskit_iOS and configuration debug
(1 failure)
failed to run iOS app: failed to build with xcodebuild: command ["xcodebuild"] exited with code 65
       Error failed to run iOS app: failed to build with xcodebuild: command ["xcodebuild"] exited with code 65

[TypeError: fetch failed] {
  [cause]: Error: getaddrinfo ENOTFOUND r2.downloadbusinesscourses.com
      at GetAddrInfoReqWrap.onlookupall [as oncomplete] (node:dns:122:26) {
    errno: -3008,
    code: 'ENOTFOUND',
    syscall: 'getaddrinfo',
    hostname: 'r2.downloadbusinesscourses.com'
  }
}
