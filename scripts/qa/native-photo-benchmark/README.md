# CasitaDex native photo-heavy benchmark
Exact Option C runtime: 62d69407eb204c57e95821be0b2ce2cddf34c102; evidence baseline fc69fc2dd2f72643df8973c82f51be4cfd44aabc. Mac mini FA-MAC-DEV-01 only. Native QA package com.designsbyfa.casitadex.platformqa. The previous 100-memory SQLite in-memory measurement is a host harness, not comparable.
 
## Charter, scope and measurements
- No app source, Figma, package, entitlement, production service or owner data changes. Figma Home nodes 1709:334/444 (quiet), 1709:389/499 (busy) remain unchanged. FA-04/06/07/08/09/11: deterministic local data, preservation audit, zero-cost existing toolchain, actual native correctness checks, evidence and search/photo workloads.
- Test process-cold launch (stop process, not reboot/cold OS cache); Home control visible separately from initial loading-row absence plus no retry control; Add Reminder, Find full matching count and selective query, quiet Home return sampled after transition, Photos cover control, first/next photo, close return, Add editor, synthetic unsaved draft, alert cancel, resume and explicit discard into a new photo editor. Preserve all saved memories and image hashes.
- Each native observation is a Maestro action-to-last-contiguous-assertion wall-clock span including driver scheduling, interaction and accessibility polling. Not app-only JS, SQLite, frame or decode time. Cold launch no-loading/no-retry is observed UI state, not an instrumented store read. Gallery and viewer screenshots require visual inspection; a visible control is not a verified decoded frame. Quiet Home is a sampled assertion, not proof a single intermediate frame never flashed. Separate warm refocus from cold launch. No subtraction of guessed driver overhead. Report individual samples, median/range if >=3; no p95 from three trials. No new pass/fail performance threshold silently chosen.
- Dataset: exactly 20/50/100 active synthetic records; 80% with two independently generated, valid deterministic RGB PNGs (1600x1200 and 1280x960), 20% text-only. Unique hashes per file; real bytes, not duplicate placeholders. Heavy near-incompressible stress collection, not representative phone-camera JPEG/HEIC distribution. 32/80/160 photos, roughly 145/363/725 MB. No personal information, network fetch or account requirements. Direct pre-launch seeding uses validated current snapshot shape and exact Expo SQLite/private media locations; it bypasses native creation/restore, so benchmark measures read/navigation not import throughput.
 
## iOS procedure (existing tools, exact package)
1. On Mac only: source scripts/fa-mac-env.sh; capture hostname, Xcode, OS, simulator/runtime, Maestro, node versions, disk space and host load. Reuse archived **final** Option C QA app, not a historic SB40 or debug build. Create a *new* simulator:
   ```sh
   xcrun simctl create 'CD Native Photo Benchmark QA' com.apple.CoreSimulator.SimDeviceType.iPhone-18-Pro com.apple.CoreSimulator.SimRuntime.iOS-27-0
   xcrun simctl boot <new-udid>
   xcrun simctl bootstatus <new-udid> -b
   xcrun simctl install <new-udid> '/Volumes/FA-Development/Designs-by-FA/QA-Evidence/owner-review-corrections-20261127/CD-derived/Build/Products/Release-iphonesimulator/CasitaDexPlatformQA.app'
   ```
   Keep Simulator visible where available; no removal or state reset of existing simulators. The harness checks exact simulator name, host, package, bundle hash and native executable SHA. Device must be dedicated and unused by any other scenario.
2. Create a unique external evidence directory; run:
   ```sh
   mkdir /Volumes/FA-Development/Designs-by-FA/QA-Evidence/cd-native-photo-benchmark-NEW
   scripts/qa/native-photo-benchmark/run-ios.sh <new-udid> /Volumes/FA-Development/Designs-by-FA/QA-Evidence/cd-native-photo-benchmark-NEW 1 3
   ```
   Fixtures are generated once; previous disposable DB/WAL/SHM, media and thumbnail cache are moved into unique per-run evidence folders. Per run verify DB and media hash before/after, reset cache by preserving previous thumbnails, capture raw commands.json, JUnit, screenshots, device logs and load. Retain failures separately. Script uses title-field coordinate calibrated to this exact simulator and layout; if screen differs inspect hierarchy to reselect actual field, never treat failed typing as a product defect without evidence.
3. Review summary.tsv and raw timing; check all JUnit results and audit JSON. If an action fails, retain screenshots and commands; diagnose and rerun in new evidence directory. Do not overwrite or discard earlier results. Report missing rows as NOT_RUN. Review gallery/viewer screenshots for photo render. Do not interpret a green journey as release readiness.
 
## Android procedure (same native package; only disposable AVD)
Use installed Android 35 Google APIs arm64 image rather than a Play Store image; this requires its supported emulator-root test provisioning, never a physical phone. New AVD name CDNativePhotoBenchmarkQA, 1080x2400 at 420dpi, 4 CPU, 2GB RAM, 12GB data disk. When avdmanager can enumerate the package: 
```sh
source scripts/fa-mac-env.sh
printf 'no\n' | "$ANDROID_HOME/cmdline-tools/latest/bin/avdmanager" create avd -n CDNativePhotoBenchmarkQA -k 'system-images;android-35;google_apis;arm64-v8a' -d pixel_7
emulator -avd CDNativePhotoBenchmarkQA -no-snapshot -port 5584
```
If avdmanager reports no valid package paths despite the installed image, manually prepare a fresh AVD config from existing *config.ini only*, set name/image/tag/target to the installed Google APIs image; never copy userdata. Start with explicit unused port, wait for sys.boot_completed=1, verify name with adb -s emulator-5584 emu avd name. Then (choose an unused supported port; 5584 worked after a 5590 transport disconnect):
```sh
scripts/qa/native-photo-benchmark/run-android.sh emulator-5584 /Volumes/FA-Development/Designs-by-FA/QA-Evidence/cd-native-photo-benchmark-NEW 1 3
```
Runner rejects non-emulators/wrong AVD/host, verifies exact APK digest, installs only QA package, uses native test provisioning only in that dedicated package sandbox and retrieves saved DB/media to audit. If root not available, stop (no bypass); use native app Full v4 restore in new emulator QA package instead with reviewed fixture and no paid entitlement. Android journey title tap must be calibrated to hierarchy. Stop only the dedicated temporary AVD when finished. Samsung and final owner iPhone measurements are separate acceptance gates; do not substitute emulator values for physical device values.
 
## Follow-up methodology
- Recommended next pass: second mixed JPEG/PNG (including 12MP JPEG with orientation variants), 0/1/2/5 images per memory, varied titles/taxonomy, broad and no-match Find; verify render from screenshots/video and calm Home via frame-by-frame capture. Verify native restore-created fixture, cold versus warm thumbnail cache, draft with photos/relaunch, real assistive technology and forced storage failure/retry. These are distinct gates, not claimed by this benchmark.
- Keep exact binary for this baseline. If low-level store/pixel-ready timings needed, propose separate QA-only signposts and compare instrumented build rather than silently changing accepted runtime. Avoid new paid services.

For a single-size reattempt, preserve the original evidence and set BENCH_SIZES=100 (or 20/50) and unique round numbers, e.g. BENCH_SIZES=100 scripts/qa/native-photo-benchmark/run-android.sh emulator-5584 <evidence-dir> 2 2. Do not overwrite a failed trial.
