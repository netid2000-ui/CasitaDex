# Feasibility Review: Defining a "Legitimate Archive" for Option B

**Scope:** Francisco approved a feasibility review, not a release. I haven't accessed any source code or run any tests. Your evidence is treated as reported.

## Premise correction
"Legitimate" can't currently mean "created by this user or a paying user." The archive checks confirm it's valid and complete. They can't prove who made it. So any definition based on who created an archive isn't enforceable today.

## The three options
- **B1 (recovery-only import of any fully validated archive):** This is the honest version of B. It adds no server and no recurring cost, and it works on an offline phone for a real household. Pricing stays protected because new additions are still blocked and full backup creation stays Plus. The risk is that someone could import another person's archive. Because the device holds only local data and the user chooses the file, that's mainly a privacy decision for the user.
- **B2 (wait for a verified purchase):** This protects pricing, but it fails the main case: a new device that is offline after a loss. Store documentation I found through search summaries (not pages I opened) suggests verification depends on the store. Apple says restoring purchases should be started by the user. Google says the app should check purchases when it connects to the store. Neither promises verification offline.
- **B3 (proof of origin):** Probably needs keys or a server, which adds cost and privacy exposure. It's a future project, not this one.

## Recommendation: B1
Use clear recovery wording and keep the current all-or-nothing review and commit steps.

## Unresolved policy decision
Imported items beyond the cap could get the same edit rights as the over-limit collection after a refund. If so, users could edit imported items instead of adding new ones, which works around the cap. The owner has to choose between editable and read-only.

## Acceptance tests (synthetic data, none run yet)
1. Offline new device with a valid 35-item archive: the review step appears, Commit or Cancel leaves the state whole, items are readable, additions are blocked, and the limit is stated.
2. Archive with a damaged hash or schema: rejected before staging, with the current collection unchanged.
3. Force-close the app during commit: the result is all-or-nothing.
4. After recovery: full backup creation is still Plus-only, and text reports still work.
5. Verifying Plus later unlocks additions without importing again.
6. A screen reader announces the recovery limits, and Cancel is reachable at maximum text size.
