# Native photo-heavy performance benchmark — Option C
Owner request November 28 2026 CT; exact baseline fc69fc2 evidence and runtime 62d69407eb204c57e95821be0b2ce2cddf34c102. Harness is on dedicated feature branch; no production source changed. Design mapping remains Home Option C nodes 1709:334/444 and 1709:389/499, no Figma edits. [Executable procedures](../../../scripts/qa/native-photo-benchmark/README.md).
 
## Native iOS baseline (NOT the old Mac SQLite harness)
Mac FA-MAC-DEV-01, new synthetic-only iPhone 18 Pro simulator iOS 27.0, isolated package com.designsbyfa.casitadex.platformqa, build 10. Both embedded JS SHA 8311f845712869d65a7f3b6f52ceb1d31f448c354ff03ce929a3bea5616c76bd and installed native executable SHA 825b97706bbdc10ee5cbf8991a6bfba4ccbce91b2615f5304124a847a860e726 matched archived exact Option C artifacts. Maestro 2.12.0, Xcode 27.2, macOS 27.0.1, Node 24.22.1. Other existing simulators and unrelated host workloads were left untouched; host load varied. Simulator.app GUI unavailable on this installation (not falsely described as visible); real Simulator process and screenshot captures used.
 
| Memories | Photo memories | PNGs | Exact bytes | iOS full journey | Pre/post saved-data/media audit |
|---:|---:|---:|---:|---|---|
| 20 | 16 | 32 | 145081254 | 2 PASS, 1 FAIL (initial Retry) | 3 PASS |
| 50 | 40 | 80 | 362788060 | 3 PASS | 3 PASS |
| 100 | 80 | 160 | 725407482 | 3 PASS | 3 PASS |
 
These are process-cold launches with synthetic files verified by native runtime; Mac host cache not cold. Each size run in 3 rounds with independently seeded same-size files; prior fixture DB/WAL/SHM, media and thumbnails moved aside, not existing QA/user data. Unique real PNG bytes, stress case rather than representative camera format. Earlier pilot failed on title-field coordinate; corrected from hierarchy, retained local raw pilot. Mobilewright installed but WebDriverAgent timeout; Maestro native fallback executed. 100-r1 gallery, first/next viewer screenshots visually inspected: rendered distinct synthetic patterns, correct 2-photo labels, no visible missing-image state.
 
### Native automation-observed seconds (median [min–max], not app-only)
Only successful individual spans are counted; initial visual Home control still appeared in failed 20 run. Quiet Home sample twice per successful journey (Find and Photos return). Maestro polling, taps and transitions included; no p95 or release performance threshold inferred.
 
| Operation | 20 | 50 | 100 |
|---|---:|---:|---:|
| Process launch → Home visible | 4.24 [2.66–4.75] | 4.38 [2.73–4.53] | 4.58 [2.71–4.81] |
| Launch → no loading row/no Retry at sampled check | 5.89 [4.62–7.17] | 8.98 [6.40–8.98] | 12.54 [8.95–13.00] |
| Add Reminder → editor | 1.03 [0.91–1.15] | 1.23 [0.93–1.39] | 1.86 [0.89–2.04] |
| Find → full result count | 1.43 [1.21–1.64] | 1.55 [1.29–1.80] | 1.97 [1.31–2.06] |
| Query → one result | 1.96 [1.84–2.09] | 2.22 [1.79–2.26] | 2.14 [1.77–3.00] |
| Quiet Home refocus (sampled) | 1.77 [1.65–1.98] | 1.80 [1.64–1.94] | 1.84 [1.70–2.33] |
| Photos → cover control | 1.09 [0.90–1.28] | 1.12 [0.88–1.18] | 1.03 [0.91–1.14] |
| First viewer photo + sampled no error | 2.06 [1.87–2.25] | 2.21 [1.92–2.30] | 2.25 [1.95–2.35] |
| Next photo + sampled no error | 1.80 [1.73–1.88] | 1.80 [1.58–1.96] | 1.72 [1.66–1.76] |
| Add Memory → editor | 0.89 [0.85–0.93] | 0.96 [0.86–1.04] | 1.05 [0.99–1.15] |
| Add Photo Memory → fresh draft alert | 1.37 [1.30–1.44] | 1.39 [1.17–1.51] | 1.39 [1.35–1.55] |
| Resume exact synthetic draft | 1.23 [1.13–1.32] | 1.28 [1.13–1.34] | 1.29 [1.14–1.33] |
| Discard exact synthetic draft → new photo editor | 2.98 [2.65–3.31] | 5.22 [4.25–5.37] | 8.64 [8.32–8.87] |
 
Interpretation: warm traversal broadly stable under this fixture; initial verification and exact discard are scale sensitive. Source identifies a plausible reason: loaded() checks all media at first verified revision; discard mutates through commit() whose default checkFiles is true, whereas draft checkpoint explicitly passes false. Native I/O tracing is needed to attribute time; do not change accepted integrity semantics or conflate 5-second post-push watchdog with total command delay. 
 
**Open FAIL**: 20-r3 exact native app displayed "Saved memories could not be loaded. Try again before editing." and Retry on initial launch; step 007 fail, hierarchy and screenshot retained. Audits before and after process stop match all saved metadata and media SHA; the audit does not establish the state at the moment of failure or prove the cause. No evidence of data loss. Subsequent 50/100 tests passed. No evidence Retry was actually tapped on that failed run. Underlying JS error unavailable in targeted log. Retain failure rather than treating it as a flake. Retry probe added.
 
## Independent review
Claude Sonnet 5.5 Medium, existing Free account, source/prompt and actual evidence reviewed; original and peer raw retained. No execution by Claude. Primary objection (correct): Maestro timings are native automation observations, not timing app-only events, no guarantee first decoded frame or absence of intermediate loading flash. Keep exact binary; use OS-level profiling and frame analysis separately. Count env explicitly passed (screenshots verify actual counts). Cold OS and physical device claims excluded. PNG stress fixture distinguished from representative camera JPEG. Native executable identity added. Post-audits executed. Claude's later statement that Retry worked overstates evidence: only the error/Retry control was observed, no tap yet. Initial failure was initial load (not fresh Add read). Its proposed storage/hash changes require owner approval; no product source changes now. Qwen independent local review BLOCKED: exact harness prompt submitted to installed fa-qwen-coder-baseline:20261128 via localhost; no bytes received after 420 seconds (curl exit 28). Another unrelated local model was observed Stopping; causal link unknown. No interruption of unrelated job, no paid fallback, no fabricated assent. Raw prompt, model list and status retained.
 
## Evidence
Raw compact per-run results, command timestamps, failures, screenshot evidence, manifests and reviewer transcripts in [evidence](evidence/). Full native logs, fixtures and all screenshots: Mac external QA-Evidence/cd-native-photo-benchmark-20261128. [SHA256SUMS](evidence/SHA256SUMS.txt). Physical devices and release readiness NOT_RUN/open; no paid services, no production changes.

## Android exact native execution
Fresh disposable AVD CDNativePhotoBenchmarkQA, Android 15 / API 35 Google APIs arm64, SDK gphone64, 1080×2400, 4 CPU / 2 GB RAM, official emulator-root provisioning restricted to isolated QA sandbox. Installed APK hash matched archived final Option C APK fda8d0cd9653963d3990de2bcb7e4f68cbe974acc7f7f8878e01dbcb9cef19f6. The avdmanager package listing was broken; manually created a fresh config using installed image and no prior userdata. Each fixture pushed and DB SHA checked; native loaded actual photos, post-run readback audit verified the same saved metadata and hashes. 20 and 50 completed the full journey. First 100 attempt was BLOCKED by ADB emulator device not found before UI journey, and partial readback was interrupted; preserved failure. Restarted only the dedicated AVD on supported port 5584 and completed 100 retry. No personal device targeted. Three full Android journeys PASS, one transport failure/BLOCKED (not an app assertion). All three completed audits PASS. Gallery and first/next photo screenshots from 100-r2 visually inspected, photo rendering and order confirmed at capture times.

| Operation, seconds (one complete Android trial per size) | 20 | 50 | 100 |
|---|---:|---:|---:|
| Process launch → Home visible | 3.31 | 2.05 | 1.85 |
| Launch → no loading/no Retry at sampled check | 6.58 | 7.47 | 13.39 |
| Add Reminder → editor | 2.78 | 2.50 | 3.07 |
| Find → full result count | 4.22 | 3.75 | 3.84 |
| Query → one result | 3.54 | 3.54 | 3.54 |
| Quiet Home refocus, two samples | 2.96 / 3.46 | 3.02 / 3.25 | 3.59 / 3.42 |
| Photos → cover control | 2.66 | 2.64 | 2.92 |
| First viewer photo + sampled no error | 3.38 | 3.47 | 3.46 |
| Next viewer photo + sampled no error | 3.05 | 3.06 | 3.01 |
| Add Memory → editor | 2.34 | 2.61 | 2.79 |
| Add Photo Memory → draft alert | 2.54 | 2.21 | 2.79 |
| Resume exact synthetic draft | 2.62 | 2.17 | 2.54 |
| Discard exact synthetic draft → new photo editor | 4.54 | 7.00 | 11.94 |

Different platform driver overhead and host load make absolute iOS vs Android comparisons inappropriate. Shape agrees with iOS: warm navigation relatively stable; first verification and discard scale with the photo-heavy library. Single Android sample per size is an initial baseline, not a distribution; run 3 rounds on a quiet host for comparison (procedure available). 100-r1 no valid latency samples retained as success.

## Targeted initial Home error/retry probe
Three extra 20-memory process-cold runs after Android completed, each seeded and checked. Runs 1 and 2 reported normal Home and 20 Find results (conditional Retry branch SKIPPED), run 3 reproduced initial load error and displayed Retry. Actual tap on Retry, loading row and error disappeared, then Find returned exact 20 results. Commands 7–15 completed; initial error screenshot, recovered Home screenshot and verified count retained. Recovery path PASS for reproduced case; initial load reliability remains FAIL/open. Original failed full journey was not reclassified. Underlying cause unknown; targeted native log did not expose JS exception. No data loss evidenced in the full journey audits. No product source changed to mask or weaken the error. Need controlled native I/O trace, same fixture without direct DB/media swap (native restore), warm versus cold and representative JPEG comparison before attributing defect to app or harness. Retry succeeded once, does not certify all failures. Do not claim rate from this small non-random sample.

## Decision and follow-up
A. Keep Option C unchanged and accept slower initial/discard verification as a stress observation (no change/cost, intermittent error remains a release gate).
B. Recommended: preserve Option C, run focused no-source-change native profiling (OS launch / I/O traces, frame-timestamp capture), native restore-seeded mixed JPEG/PNG fixture and repeated 20 launch/retry reproduction, then decide with evidence. Free local tools; no weakening.
C. Consider later QA-only instrumentation and a separate owner-reviewed proposal to remove redundant rehashing or add progress if confirmed. Any verification-cache tradeoff or automatic retry is an owner decision, not authorized by this benchmark. Keep fail-closed and exact draft compare-and-discard.
No release merge or store submission. Benchmark-created simulator and emulator stopped only after evidence; existing simulators and Samsung untouched. All intentional modifications confined to QA scripts and evidence on feature branch; source/runtime/package/Figma unaffected.
