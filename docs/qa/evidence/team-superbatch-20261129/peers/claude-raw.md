**Verdict:** Neither app is release-ready. Native and physical-device checks are unfinished, and the riskiest areas are buying, restoring and recovering data.

**Ranked gaps**
1. **Plus purchase lost or revoked.** Apple requires an easy-to-find restore option for unlocks like Plus (Guideline 3.1.1). On Google Play, if the app doesn't confirm a purchase within three days, Google refunds it and takes it back. Offline use could miss that window.
2. **Recovery record can disappear.** The "previously recovered" list may not survive a reinstall. Android cloud backup keeps only 25 MB per app, so photos may not come back while the record does, or the other way round.
3. **Free cap edge cases.** What happens to an over-cap archive after a refund, revocation or downgrade?
4. **Accessibility.** Only the maximum-text menu has been checked. WCAG asks for 200% text with nothing lost, reflow, and tap targets of at least 24×24.
5. **Event Command at 1,000 guests offline.** Saving if the app is killed, slow search, and budget or RSVP totals going wrong.

**Disagreements**
- QA16's simulated 35→34→35 isn't proof. Alternative: run the same flow on a physical device, with a reinstall and a move to a new device.
- Android "intermediate" text isn't enough. Alternative: test maximum font scale on every Event Command screen.
- Blocking new items above the cap is fine. Alternative: label it clearly as read-only and give an export option.

**Safe acceptance cases**
- Offline purchase, then come back online: Plus is confirmed and kept.
- Restore on a fresh install with no charge.
- Restore 40 items on Free: all 40 restored, item 41 blocked with an explanation.
- Refund: data kept, nothing lost.
- 1,000-guest save while the app is forced closed: no corruption.
- Screen reader passes Run of Show and dietary forms.
