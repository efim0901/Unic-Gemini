# UNIC Android native build (3.3.1)

The repository stores the Android Rust project in `android-native/`. The source is restored by the GitHub Actions workflow from eight ordered Base64 parts under `ci/android-native-3.3.1-payload/`; the parts concatenate to an XZ-compressed tar archive. The payload is source-only: it does not contain an APK or a prebuilt `libunic_app.so`.

## Run the build

The workflow is `.github/workflows/android-build.yml` and can run automatically when the payload or workflow changes on `main`, or manually from **Actions → Android build (UNIC 3.3.1) → Run workflow**.

Configure the following repository variable at **Settings → Secrets and variables → Actions → Variables**:

- `UNIC_API_BASE=https://unic.firws.workers.dev/api/native`

This is a non-secret URL. It must include `/api/native`; `android-native/build-android.sh` validates the suffix and the app adds only `/schedule` and `/feedback`. Without the variable, CI still builds an offline APK, but schedule synchronization and feedback will be unavailable.

## Optional stable signing

Without a custom keystore the APK uses Gradle's runner-local debug key. A new runner may create a different debug key, so that APK is for a clean install and cannot reliably update an app signed with another key.

For repeatable update installs, add all four repository secrets:

- `ANDROID_KEYSTORE_B64` — Base64-encoded `.jks` file
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

Never commit the keystore or passwords. Keep a safe backup of the keystore; losing it prevents signing compatible updates.

## Artifacts and limits

Each run uploads `unic-android-3.3.1` with the APK (when build succeeds), its SHA-256 file, build info, and available logs (`cargo-test.log`, `cargo-check.log`, `build.log`, `apk-verify.log`). The artifact upload step runs even if a previous build step fails.

A successful workflow proves compilation, APK packaging, signature verification, ARM64 library presence and checksum consistency. It does **not** prove installation or runtime behavior on a Pixel 7. Touch, scrolling, keyboard resize, system-bar insets, API calls and feedback still require an emulator or physical-device test.

The schedule invariant remains: for R-11, 3 December 2026 first pair is the regular Social Psychology lecture in room 1-14; 5 December 2026 first pair is the Social Psychology practice from 09:00 to 10:35 in room 1-22.