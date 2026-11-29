**Matrix Audit**
Android Settings caps nonlinear font scaling at 200%; Android `2.3+` is simulated stress only, while iOS AX5 (`>=2.3`) dark portrait `Menu`/Save visibility passed in Maestro without AT. Drop source-tested Free-cap/over-cap/failed-restore cases, owner-device changes, wipes, and blank-Save error assumptions.

**6 Highest-Signal Tests (Disposable QA Fixtures)**
1. **iOS-AT-Menu (Phys iPhone, AX5, VoiceOver):** Traverse unverified `Menu` routes (Tasks, Dietary, Dishes, Run of Show) and Landscape. *Expect:* Contained focus, Heading Rotor traits, restored `Menu` focus.
2. **And-200-Key (Phys Android, Settings 200%, Landscape, TalkBack + Keyboard):** Tab Event Command forms. *Expect:* Adaptive footer holds; focused inputs stay unobscured by sticky UI/IME (WCAG 2.2 SC 2.4.11).
3. **CD-Save-AT (Phys iOS/Android, AT ON):** Check CasitaDex Save empty, title-only, then title + description/photo. *Expect:* Incomplete states announce disabled Save + explanatory copy; valid pair enables Save.
4. **OS-Evict (QA Sim/Emu, `am kill`):** Background-evict mid-edit CasitaDex (title + photo) and 100-guest note—zero owner-device changes. *Expect:* Drafts/photo links restore intact.
5. **CD-Rem (Phys Sandbox, Offline):** Tap fired #14 reminder cold and while editing #3. *Expect:* Cold opens #14; warm preserves #3 draft.
6. **Perf-Tiered (Phys QA Release):** 5 screening samples; 30 at max/anomalous tiers (1,000-guest filter/budget; 150-photo/30-unattached scroll + clean-sandbox restore). *Expect:* Zero OOM/ANR; log p95 vs provisional targets.

**Estimates & Scope**
My 4.5h was an unexecuted estimate, not actuals (~3.2h estimated here). Passing 6/6 (or 12/12) proves scoped QA—not release proof while native performance is partial and p95 targets remain provisional.
