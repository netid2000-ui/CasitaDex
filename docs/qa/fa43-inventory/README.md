# CasitaDex · FA Foundation 43

December 19, 2026 Central · work/fa43-casitadex-inventory-csv · FA-MAC-DEV-01

## Charter and baseline

The owner authorized reusable Foundation modules for suitable non-trading apps. This pilot adds one optional household inventory CSV to CasitaDex. There is no price field, so no financial module belongs in the app. The pilot preserves existing navigation, storage, Plus gates, backup and restore behavior. It adds no dependencies, analytics or paid API use.

The verified [Foundation 10 source](https://github.com/netid2000-ui/CasitaDex/commit/4ec1c4aa4510cd862d1ee13145dc64e106c7df94) descends from the 683ff1f Find route. [Candidate code](https://github.com/netid2000-ui/CasitaDex/commit/3d847c4f4d85c9cceca2ea88521a0ffa541ee9bf) uses [FA-TS-042B, v1.0.0](https://github.com/netid2000-ui/Designs-by-FA-Agent-Ledger/blob/2cab2bc0c37728c5e127f5f35919ec3785e7e42e/foundation/42/parts/tableExport.ts) byte for byte. The module viewer now identifies CD-43-8370f5f63c68. Source fingerprints of all 18 parts matched the lock. This is an isolated feature branch, with no changes to accepted builds or owner data.

## Behavior

Go to Settings → Backup & Restore → Export inventory CSV in the native development app. Confirm the number of active memories and decide whether their titles are safe to disclose. Only the title and photo count of each active non-sample memory appear. The adapter skips archived and recently deleted entries. No IDs, descriptions, locations, labels, notes, sources, history, photos, reminders or drafts are included. The spreadsheet cannot restore data. The full backup and readable text report remain separate actions.

Cancel leaves the current view untouched. An empty inventory reports that there is nothing to export. The control is disabled during loading, work, restore review and limited backup review. Confirmation reloads the current collection and compares the exportable fields. Changed rows require a fresh review. iOS stages a verified temporary file, opens the system share sheet and removes that temporary file on return. Actual delivery remains unconfirmed. Android asks for the destination folder and verifies the saved text. It removes an unsuccessful write. A low-space or read failure leaves the source memories unchanged. No scheduled or automatic sharing occurs.

## Decisions and controls

[Professional standards](../../governance/PROFESSIONAL_STANDARDS.md) FA-04/05/11/13 and the [research checkpoint](https://github.com/netid2000-ui/event-command-by-fa/tree/1933e4a9ae5323c1a59b77f9876e3f17a746f925/docs/research) informed the two-column allowlist, explicit disclosure and standard accessible button. [Household inventory guidance](https://extension.umn.edu/natural-resources/weather-and-climate/prepare-for-risks/develop-a-household-inventory) informed the lightweight index. [Expo SDK 57 sharing](https://docs.expo.dev/versions/v57.0.0/sdk/sharing/) and [file access](https://docs.expo.dev/versions/v57.0.0/sdk/filesystem-legacy/) follow the existing app conventions. [OWASP CSV guidance](https://owasp.org/www-community/attacks/CSV_Injection) informed checks for formula-like prefixes, including whitespace and full-width forms. Import the title column as text. Spreadsheet software can reinterpret data when a file is edited or saved again.

## QA handoff

[Source report](source.json) · [automated adapter test](../../../scripts/fa43-test.cjs) · [workflow matrix](../research-informed-workflow-matrix.json)

The Mac ran the existing source QA runner on the clean candidate with Node 24.22.1, TypeScript 6.0.3, Expo 57.0.31, expo-file-system 57.0.7 and expo-sharing 57.0.24 in offline mode. Type checking and lint passed. Of 654 existing tests, 653 passed and 0 failed. The existing installed-release Photos and viewer check skipped because the source worktree lacks its simulator release artifact. No coverage was removed. The separate command `node scripts/fa43-test.cjs` passed with synthetic records and storage/share doubles. It checks the allowed columns, exact quoting, special characters, formula guard, changing data, empty collections, low space, unavailable sharing, cancellation, successful saves and cleanup after failed reads. Doubles cannot establish actual native delivery. The project evidence directory is QA-Evidence/FA-Foundation-43/CD-QA/casitadex-2026-12-19T06-19-20-377Z on FA-Development.

[CD-09 Figma family](https://www.figma.com/design/39uzN0SZX8nlmcGDcHdQhr/?node-id=487-97) is the historical reference for Backup & Restore. Check the added control plus Cancel, Continue, empty, disabled, changed, low-space and failed-write states. CD-10 covers offline reopen and CD-12 covers announced status, screen-reader focus, text scaling, both themes, keyboard and Back behavior. No new typing field or keyboard transition was added. Exact control mapping, simulator and device interaction, voice checks, independent Claude/Qwen review, supervised review and owner acceptance remain open. No release, device install or native workflow pass is claimed.

For rollback restore the pinned branch base in an isolated checkout. The change has no migration. Keep existing backup test coverage in every later native pilot.
