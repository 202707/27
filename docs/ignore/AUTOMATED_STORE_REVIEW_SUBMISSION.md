# Automated Store Review Submission Guide (For Later Implementation)

This guide documents how to upgrade BusinessKit's CI/CD pipeline from **upload-only** (TestFlight / Google Play Internal Testing) to **fully automated store review submission** (submitting builds directly to Apple and Google reviewers upon release).

---

## 1. Current State vs. Automated State

| Store | Current Behavior | Automated Behavior (When Implemented) |
|---|---|---|
| **Google Play** | Uploads `.aab` to `track: internal`. No review triggered. Only internal testers receive build. | Uploads `.aab` to `track: production` with `status: completed`. Google automatically queues it for review. |
| **Apple App Store** | Uploads `.ipa` via `altool` to TestFlight. No review triggered. | Selects the uploaded build on the App Store version page and triggers `appStoreVersionSubmissions` via API. |

---

## 2. Google Play: Auto-Submit for Review

Google Play uses the GitHub Action `r0adkll/upload-google-play@v1`. Enabling automatic review submission requires updating the parameters in `.github/workflows/release.yml`.

### Step 1: Update `.github/workflows/release.yml`

Locate the `Upload to Google Play` step in `release-android` and update the parameters:

```yaml
      - name: Upload to Google Play & Submit for Review
        if: env.HAVE_PLAY_JSON == 'true'
        env:
          HAVE_PLAY_JSON: ${{ secrets.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON != '' }}
        uses: r0adkll/upload-google-play@v1
        continue-on-error: false
        with:
          serviceAccountJsonPlainText: ${{ secrets.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON }}
          packageName: io.businesskit.desktop
          releaseFiles: src-tauri/gen/android/app/build/outputs/bundle/**/*.aab
          track: production          # Changes from 'internal' to 'production' (or 'beta')
          status: completed          # 'completed' submits the build immediately for review
          changesNotSentForReview: false # Ensures changes are submitted for Google review
          releaseName: "BusinessKit ${{ steps.resolve_tag.outputs.tag }}"
          whatsNewDirectory: distribution/whatsnew/ # Optional: localized release notes
```

### Step 2: Google Play Console Settings

1. **Service Account Permissions**:
   - Ensure the service account email (`hotstore@hotstoreai.iam.gserviceaccount.com`) has:
     - **Releases**: *"Create, edit, and roll out releases"*
     - **Release to Production**: Enabled for `io.businesskit.desktop`.
2. **Managed Publishing (Recommended)**:
   - Go to Google Play Console → **Publishing overview**.
   - Turn **Managed publishing ON**.
   - *Why?* This ensures Google reviews the build automatically, but does **not** push it live to users until you click the final "Publish" button. If turned OFF, the app goes live the second review passes.

---

## 3. Apple App Store: Auto-Submit for Review

Apple's `xcrun altool` command only delivers `.ipa` binaries to TestFlight. It cannot link a build to an App Store version or click "Submit for Review".

To automate this step, use the **Apple App Store Connect REST API** or **Fastlane `deliver`**.

### Method: Fastlane `deliver` in CI (Standard Approach)

Fastlane provides native support for uploading to App Store Connect and automatically submitting for review.

#### 1. GitHub Secrets Required

| Secret Name | Value Description |
|---|---|
| `APP_STORE_CONNECT_API_KEY_KEY_ID` | Key ID from App Store Connect (e.g., `D3ABC12345`) |
| `APP_STORE_CONNECT_API_KEY_ISSUER_ID` | Issuer ID UUID from App Store Connect |
| `APP_STORE_CONNECT_API_KEY_KEY` | Private `.p8` key contents from App Store Connect |

#### 2. Workflow Step Addition in `release-ios`

Add this step in `.github/workflows/release.yml` directly after `Upload to TestFlight`:

```yaml
      - name: Submit iOS Build to App Store Review
        env:
          APP_STORE_CONNECT_API_KEY_KEY_ID: ${{ secrets.APP_STORE_CONNECT_API_KEY_KEY_ID }}
          APP_STORE_CONNECT_API_KEY_ISSUER_ID: ${{ secrets.APP_STORE_CONNECT_API_KEY_ISSUER_ID }}
          APP_STORE_CONNECT_API_KEY_KEY: ${{ secrets.APP_STORE_CONNECT_API_KEY_KEY }}
        run: |
          gem install fastlane --no-document
          
          fastlane deliver \
            --api_key_path <(echo "$APP_STORE_CONNECT_API_KEY_KEY") \
            --app_identifier "io.businesskit.desktop" \
            --ipa "BusinessKit.ipa" \
            --submit_for_review true \
            --automatic_release true \
            --skip_metadata true \
            --skip_screenshots true \
            --phased_release true \
            --submission_information '{
              "add_id_info_serves_ads": false,
              "export_compliance_uses_encryption": false,
              "content_rights_has_rights": true
            }'
```

---

## 4. Safety Controls to Consider Before Activating

Before turning on auto-submission:

1. **First-Time Version Setup**:
   - For any major/minor version (e.g., `0.0.24`), create the draft version placeholder once in App Store Connect / Google Play Console web interface so the store knows which version number to attach the build to.
2. **Review Attachments**:
   - Ensure the reviewer credentials (`awpoint9@gmail.com`) and the **App Store Review Guide PDF** (`docs/BusinessKit_App_Store_Review_Guide.pdf`) remain valid so reviewers aren't blocked.
3. **Pre-Submission Smoke Test**:
   - Because auto-submission bypasses human testing between compilation and review, ensure all automated unit tests (`npm test` / `cargo test`) run cleanly in CI before the release job executes.

