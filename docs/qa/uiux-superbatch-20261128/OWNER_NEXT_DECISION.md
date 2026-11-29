# New decision for Francisco — CasitaDex Home refresh
Owner A/A/A approved, but Claude identified a new tradeoff in the final loading/retry patch: on every Home focus, a fresh storage read begins, shows a brief loading row and blocks Add actions until loaded. This provides stale-draft protection; it may create layout shift and repeated announcements. Actual duration and impact at 50–100 memories unmeasured. No proof of data loss.
- A — retain current behavior: freshest verified draft before actions, minimal code risk; possible brief flicker/blocked tap returning Home. No extra cost.
- B — background refresh after initial successful load, using last snapshot if tapped: smoother but draft can be stale during refresh. Not recommended because wrong Resume/Discard prompt could harm usability.
- C (recommended) — quiet refreshed snapshot after initial load and re-read current draft immediately before Add/Photo/Reminder navigation, explicit busy/error guard. Slightly more code and one local read, no new service cost; requires cold-start, rapid repeated tap, draft/return and failure/retry tests on both platforms.
Current candidate retains A pending owner choice. No release acceptance, and no silent implementation of C. User explicitly requested next decisions include alternatives and recommendation.

## Owner resolution
November 28, 2026 CST — Francisco: “C is acceptable”. Option C authorized and implemented on the same feature branch, with separate exact runtime, QA and review record at [Home Option C](../home-option-c-20261128/RETURN.md). Historical A/B/C rationale retained above.
