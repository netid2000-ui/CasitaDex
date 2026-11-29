# Challenge Round: Response to the Other Reviewers

My original review stands. This round keeps the owner's decisions and the evidence of defects separate.

## Unsupported premises
- **The $25.99 price** isn't in the spec. "Before habit" assumes we know when users form a habit, and we have no data on that.
- **The 50-item cap or unlimited free** is a guess, not a finding. No usage numbers support either one.
- **Cutting metadata to three fields** would make Find worse, because search relies on those fields. The optional fields are already optional, so this fixes nothing.
- **The performance targets** (2s launch, 300ms navigation) have no baseline and no named devices. Five checks per text size is too few to judge pass or fail. They're reasonable starting goals, not acceptance criteria.

## Where I agree
- **Host-only RSVP by normal SMS or email** fits the host-managed decision. Replies still need to be entered by hand, so it's an addition to the current flow, not a defect fix.

## Correcting my own suggestion
- **My temporary photo title** ("Untitled – date") may weaken the owner's title-required decision. That's the owner's call. It isn't a defect.

## Three new tests (none run yet)
1. **Restore interrupted midway:** Force-close the app during a restore of synthetic data. Expect either the full previous state or the full restored state, never a mix.
2. **Free-tier limit edges:** Check the 20th and 21st memory, restoring a 35-item backup, and offline status. Expect existing data to stay readable.
3. **Large list at maximum text size:** Load 1,000 synthetic guests on a real low-end device. Record the 95th-percentile launch and navigation times as preliminary numbers.

## Owner tradeoff: the free limit
- **A:** Keep 20, and guarantee existing data stays readable and backups work on the free tier.
- **B:** Raise the limit to 50.
- **C:** Unlimited free memories, with Plus adding convenience features.

**I recommend A.** It keeps the owner's decision and removes the data-hostage risk. Only usage evidence should justify moving to B or C.
