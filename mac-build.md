   Compiling aws-sdk-sesv2 v1.128.0
   Compiling aws-config v1.10.1
    Finished `release` profile [optimized] target(s) in 12m 06s
       Built application at: /Users/2.o/businesskit/src-tauri/target/release/businesskit
    Bundling BusinessKit.app (/Users/2.o/businesskit/src-tauri/target/release/bundle/macos/BusinessKit.app)
     Signing with identity "Developer ID Application: Kaushal Kumar (2C77ZB7Z5U)"
Signing with identity "Developer ID Application: Kaushal Kumar (2C77ZB7Z5U)"
Signing /Users/2.o/businesskit/src-tauri/target/release/bundle/macos/BusinessKit.app/Contents/MacOS/businesskit
/Users/2.o/businesskit/src-tauri/target/release/bundle/macos/BusinessKit.app/Contents/MacOS/businesskit: replacing existing signature
Signing with identity "Developer ID Application: Kaushal Kumar (2C77ZB7Z5U)"
Signing /Users/2.o/businesskit/src-tauri/target/release/bundle/macos/BusinessKit.app
/Users/2.o/businesskit/src-tauri/target/release/bundle/macos/BusinessKit.app: replacing existing signature
        Warn skipping app notarization, no APPLE_ID & APPLE_PASSWORD & APPLE_TEAM_ID or APPLE_API_KEY & APPLE_API_ISSUER & APPLE_API_KEY_PATH environment variables found
    Bundling BusinessKit_0.0.22_aarch64.dmg (/Users/2.o/businesskit/src-tauri/target/release/bundle/dmg/BusinessKit_0.0.22_aarch64.dmg)
     Running bundle_dmg.sh
     Signing with identity "Developer ID Application: Kaushal Kumar (2C77ZB7Z5U)"
Signing with identity "Developer ID Application: Kaushal Kumar (2C77ZB7Z5U)"
Signing /Users/2.o/businesskit/src-tauri/target/release/bundle/dmg/BusinessKit_0.0.22_aarch64.dmg
    Bundling /Users/2.o/businesskit/src-tauri/target/release/bundle/macos/BusinessKit.app.tar.gz (/Users/2.o/businesskit/src-tauri/target/release/bundle/macos/BusinessKit.app.tar.gz)
    Finished 2 bundles at:
        /Users/2.o/businesskit/src-tauri/target/release/bundle/macos/BusinessKit.app
        /Users/2.o/businesskit/src-tauri/target/release/bundle/dmg/BusinessKit_0.0.22_aarch64.dmg
        /Users/2.o/businesskit/src-tauri/target/release/bundle/macos/BusinessKit.app.tar.gz (updater)

    Finished 1 updater signature at:
        /Users/2.o/businesskit/src-tauri/target/release/bundle/macos/BusinessKit.app.tar.gz.sig

==============================================
 Notarizing with Apple: BusinessKit_0.0.22_aarch64.dmg
==============================================

Submitting to Apple Notary Service via profile "notary-profile"...
Conducting pre-submission checks for BusinessKit_0.0.22_aarch64.dmg and initiating connection to the Apple notary service...
Submission ID received
  id: 8cf48572-6e40-4d9c-81c7-f90550fa9f70
Upload progress: 100.00% (26.8 MB of 26.8 MB)
Successfully uploaded file
  id: 8cf48572-6e40-4d9c-81c7-f90550fa9f70
  path: /Users/2.o/businesskit/src-tauri/target/release/bundle/dmg/BusinessKit_0.0.22_aarch64.dmg
Waiting for processing to complete.
Current status: In Progress.........................................Current status: In Progress.........................................Current status: In Progress.........................................Current status: In Progress.........................................Current status: In Progress.........................................Current status: In Progress.........................................Current status: In Progress.........................................Current status: In Progress.........................................Current status: In Progress.........................................Current status: In Progress.........................................Current status: In Progress.........................................Current status: In Progress.........................................Current status: In Progress.........................................Current status: In Progress.........................................Current status: In Progress.........................................Current status: In Progress.........................................Current status: In Progress.........................................Current status: In Progress.........................................Current status: In Progress.........................................Current status: In Progress.........................................Current status: In Progress.........................................Current status: In Progress.........................................Current status: In Progress.........................................Current status: In Progress.........................................Current status: Accepted..................................................................
Processing complete
  id: 8cf48572-6e40-4d9c-81c7-f90550fa9f70
  status: Accepted

✓ Notarization approved! Stapling ticket to BusinessKit_0.0.22_aarch64.dmg...
Processing: /Users/2.o/businesskit/src-tauri/target/release/bundle/dmg/BusinessKit_0.0.22_aarch64.dmg
Processing: /Users/2.o/businesskit/src-tauri/target/release/bundle/dmg/BusinessKit_0.0.22_aarch64.dmg
The staple and validate action worked!
✓ Successfully stapled notarization ticket to BusinessKit_0.0.22_aarch64.dmg!

✓ Desktop build process completed successfully!
