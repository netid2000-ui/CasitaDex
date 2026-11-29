# Review of the Bounded Recently Deleted Recovery Design

**Basis:** This rests on the reported design and the 7 reported source-test passes only. Native QA is still running, and nothing below has been confirmed on a device.

## Product logic
The design holds together. The allowance never goes above the original recovered count, it shrinks when items are permanently removed, and it gives no new entitlement.

## Points to clarify or fix (all hypotheses)
- **Losing the allowance without warning.** If the user commits a limited or unrelated replacement, the allowance is cleared, and the user may not realise it. **Recommended fix:** add a warning at the review step before commit, such as “This replaces your recovered collection; recovery allowance will end.”
- **Edits and the snapshot digest.** It isn’t clear whether the allowance survives normal edits to imported items. If the digest changes on every edit, that could cancel the allowance by accident. Please confirm the rule.
- **Automatic purge.** When Recently Deleted expires items on its own, that may count as permanent removal and quietly lower the ceiling. The expiry wording should say so.
- **Mixed bulk restores.** When only some items can be restored, the result needs a summary of what came back and what didn’t, announced by VoiceOver and readable at maximum text size.
- **Older over-cap users.** Re-reviewing an archive means replacing the current collection, which could overwrite later edits. The wording should point to the previous-save snapshot.

## Evidence still missing
- On-device checks:
  - Edit, delete, then restore.
  - Restore after the automatic purge.
  - Replacement warning.
  - VoiceOver announcement of the bulk-restore summary.
- Clarification of what “initial deleted items” means.
