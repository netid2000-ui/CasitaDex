# Review of the Reported B1 and Menu A Implementation

**Basis:** This rests only on the behaviour you reported. I haven't seen the source or run anything, and I'm not claiming native QA.

## Substantive objections
1. **Recently Deleted blocks recovery of imported items.** Restoring from Recently Deleted keeps the usual count rules. So if a recovered over-cap user deletes one of their own imported items by mistake, they may not be able to restore it. That works against the purpose of B1. **Owner decision:** restore within the recovered count, or keep it blocked with clear wording.
2. **Edit rights were never explicitly approved.** Imported items are editable, but I flagged editable vs read-only as unresolved. Please confirm Francisco approved this.
3. **Legacy archives aren't covered by the reported tests.** Only v3 and v4 fixtures were tested at 35 items. It isn't stated that legacy archives get the same hash checks.

## Remaining acceptance tests (synthetic data)
- **CasitaDex:**
  - A legacy archive with more than 20 items, and a damaged legacy archive.
  - Force-closing the app and running out of storage during commit.
  - Fresh offline device.
  - Delete then restore after recovery.
  - Recovery wording announced by VoiceOver.
- **Event Command:**
  - Both landscape orientations, letting rotation settle and confirming orientation from screenshot dimensions.
  - Scrolling to the last destination with the menu at full height.
  - Rotating while the menu is open.
  - Focus on open, after choosing a page, and after Close, Back or the escape gesture.
  - "Home, selected" announced once on the device. Source tests can't show what VoiceOver actually says.

Also, please document why the one skipped test is skipped.
