**UX Spec Challenge: Designs by FA** *(spec-only; no code, live data, exploit/evasion, or native-test claims)*

**Sources:** NN/g Undo/Error Prevention, Apple HIG Dynamic Type (AX5, stacked layouts, 44pt targets), WCAG 2.2 SC 1.4.4, and Android 14+ nonlinear 200% `sp` scaling (48dp targets).

**CasitaDex (Offline-First Recall):**
**Risk:** Restoring >20 validated records on Free preserves Home, Photos, Reminders, and Find while blocking additions ($25.99 Plus), yet must recover accidentally deleted active/archived imports within the retained count—risking confusion between creation locks and recovery rights.
**Alternatives:** **(A)** Transient undo toast plus 20-item paywall—compact, but easily missed and hides retained quota; **(B)** Persistent "Retained Backup" meter plus offline Recently Deleted bin restoring imports within original ceiling.
**Recommend:** **B** for safe recall.

**Event Command (Offline-First Planner):**
**Risk:** Managing Home, Guests, Tasks, and More (contact, RSVP, dietary, potluck, budget, vendors, Run of Show) for 1,000 synthetic guests under maximum iOS text menus (stacked Current) and Android 200% scaling risks scroll fatigue, clipped dietary alerts, and cramped targets.
**Alternatives:** **(A)** Expanded stacked cards burying Run of Show in More—readable, but stalls 1,000-guest lookup; **(B)** Pinned Run-of-Show switcher plus virtualized compact rows (name, RSVP/dietary chips, expandable details, sticky filter).
**Recommend:** **B** for scalable legibility.

**Benign Evidence:** Quota/archive state matrix; static iOS AX5 and Android 200% layout specs for 10/31/100/1000 synthetic guests; prototype walkthroughs.
