# Designs by FA: Product and Accessibility Review of CasitaDex and Event Command

**What this is based on:** I only had the written specification. Every failure below is a **hypothesis (H)** until someone tests it. The only **facts (F)** are statements taken from the spec. I'm not claiming any testing on real devices.

## Challenges to the premise

1. **The ≥2.3 Menu threshold may never trigger on Android.** If the supported Android maximum is 2.0, Android users at the largest text size never get the Menu mode. They stay in the intermediate layout, so the fix may help iOS only. (F: the threshold and the 2.0 maximum come from the spec. H: what this does to layouts.)
2. **"Save Guest is visible" isn't the same as "Save Guest works."** The button can show in a static screenshot and still be hidden by the keyboard, pushed off screen by error messages, or impossible to reach with a screen reader. Reviewers haven't shown evidence for any of those.

## Event Command (highest severity first)

1. **Save Guest is hidden after an error at maximum text size.** Example: a required field fails, the error text grows, the keyboard is open, and Save scrolls out of view or sits behind the keyboard. WCAG 2.2 SC 2.4.11 (Focus Not Obscured) applies.
   - *Check:* At each text size, enter invalid data with the keyboard open. Confirm Save stays reachable, focus moves to the first error, and the entered data is kept.
   - *Recommend:* A sticky Save/Cancel bar above the keyboard, rather than a Save button at the bottom of the form.
2. **Leaving a half-finished guest loses it without warning.** Back, Cancel, the Menu button or the app being closed in the background all discard input.
   - *Check:* Leave the form halfway through each of these 4 ways. Expect a "Discard changes?" prompt or a saved draft, and the draft should come back after a relaunch.
   - *Recommend:* Automatic local drafts plus a discard prompt.
3. **Big guest lists become unusable.** Example: 1,000 guests at 2.3× text, mass-assigning potluck dishes, with no undo for bulk deletes.
   - *Check:* Load 1,000 fake guests. Measure time to scroll and search, test that bulk deletes can be undone, and confirm the screen reader announces the result count.
   - *Recommend:* Search first with filters, and an undo message after bulk actions instead of a confirmation popup.
4. **The Menu button announces the page but hides context.** People using a screen reader or large text may not know the button opens navigation, or where focus lands after they pick a page.
   - *Check:* The name reads like "Menu, current page: Guests, button." Focus goes back to the button when the menu closes, and the page heading is announced after navigating (WCAG 4.1.2).
   - *Recommend:* Keep the Menu button, and put the page title in a separate visible heading.
3. **Budget edits can't be reversed and the record can't be recovered offline.** Records are private and local, the device is lost, there's no export, and totals show no currency or rounding rules.
   - *Check:* Edit and then undo a budget line item. Export, wipe, and import a fake event, then compare the totals.
   - *Recommend:* A dated local export file and a budget change history.

## CasitaDex (highest severity first)

1. **Free-tier lockout when restoring a backup.** Example: a backup holds 35 memories, the user restores on a new phone without Plus, and the app either truncates the data or blocks the restore without saying so.
   - *Check:* Restore a fake 35-item backup on the free tier. Nothing may be deleted. Everything should be readable, with only new additions locked.
   - *Recommend:* Never lock existing data behind payment. Limit creating memories, not viewing them.
2. **Restoring a purchase fails offline.** Plus was bought on an old device, and the new device has no network.
   - *Check:* Offline, the app should say clearly that verification is pending, keep the data readable, and retry later.
   - *Recommend:* A grace period plus clear status wording.
3. **Requiring a title breaks the photo-first flow.** Example: the user takes 5 photos of a boiler, gets interrupted, and the photos end up unattached with no way to find them again.
   - *Check:* Cancel after taking photos. Expect a draft or an "Unsorted" item that shows up in Find.
   - *Recommend:* A temporary title like "Untitled – date" that the user can edit later.
4. **Restoring replaces current data instead of merging.** The user restores an old backup and loses newer memories.
   - *Check:* Restore an older backup over newer data. Expect a preview of what changes, a choice to merge or replace, and an automatic snapshot taken before the restore.
   - *Recommend:* Preview plus that pre-restore snapshot (in the spirit of WCAG 3.3.4, which says data submissions should be reversible, checkable, or confirmed).
5. **Find misses what the user remembers.** Example: someone searches "attic key" and nothing comes up, because the search skips the category, space, reference, location, or plural forms.
   - *Check:* Seed fake memories, then search on each field, with typos, and with an empty result. The empty state should suggest fixes, and the result count should be announced.
   - *Recommend:* Search every field, plus filter chips.

## Evidence needed, in order

1. Video of Save Guest at every text size, for both platforms, with the keyboard open and an error showing.
2. Results from the backup restore and free-tier tests.
3. A transcript of the screen reader announcements for the Menu button.
4. Performance numbers with 1,000 guests.

Content must reflow so it scrolls in one direction only (WCAG 1.4.10).

**About the sources:** I quoted the WCAG 2.2 criteria from a search summary, not from W3C pages I opened directly, so check the wording against the official W3C text before relying on it. I didn't cite Apple or Google platform guidance because I couldn't verify it here.
