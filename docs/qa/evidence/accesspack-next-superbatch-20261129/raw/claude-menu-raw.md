# Event Command: Fixing the Portrait Menu at Maximum Text Size

**Confirmed (QA2 iOS, portrait):** At the largest Dynamic Type size, the menu title breaks mid-word into "Navigat/e", and the active row breaks into "Ho/m/e" next to the "Current" label.

**Unresolved:** Landscape. The automated run couldn't find Tasks after rotation, and the second capture was in portrait. So landscape usability is unknown, not a confirmed defect.

## The options
- **C (leave unchanged):** Rejected. The portrait defect is confirmed.
- **B (title "Menu", checkmark marks the current page):** In a planner, checkmarks already mean "task done," so a checkmark here is ambiguous. Low-vision users would lose the visible "Current" text. Long names may still wrap.
- **A (title "Menu", "Current" moved below the active label):** The label gets the full row width, the visible text stays, and the title matches the button. Rows get taller, which is acceptable.

## Recommendation: A
Keep the existing selected state for screen readers. VoiceOver should not say "Current" twice.

## Tests (synthetic data, not yet run)
1. **Portrait and landscape:** Wait until rotation finishes, then confirm orientation from the screenshot's dimensions. No word should break mid-word. Every destination and "Current" should be visible or reachable by scrolling.
2. **Rotation while the menu is open:** The menu stays open, and focus and scroll position are kept.
3. **Focus when opening:** Focus lands on the "Menu" title.
4. **Focus after choosing a page:** The page heading is announced.
5. **Closing:** Close, Back, and the VoiceOver escape gesture all return focus to the Menu button.
6. **VoiceOver wording:** It announces "Home, selected" once.
