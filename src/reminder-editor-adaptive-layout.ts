/**
 * CasitaDex Reminder Editor Adaptive Layout Helper
 *
 * Determines responsive typography and action button orientation for the reminder editor
 * under extreme Dynamic Type and accessibility font scales without violating native
 * OS accessibility scaling or editorial design principles.
 */

export interface ReminderLayoutDecision {
  headingFontSize: number | undefined;
  headingLineHeight: number | undefined;
  stackActions: boolean;
}

/**
 * Computes adaptive layout parameters for the reminder editor.
 *
 * @param width - Current window or container width in points
 * @param fontScale - Current OS / app font scale factor
 * @param large - Whether the user has explicitly requested large layout mode
 * @returns Layout decision object with heading font size/line height and action stacking flag
 */
export function reminderEditorAdaptiveLayout(
  width: number,
  fontScale: number,
  large: boolean
): ReminderLayoutDecision {
  // Thresholds based on QA20 findings:
  // Normal size: fontScale < 1.35 and not large
  const isNormalSize = fontScale < 1.35 && !large;

  if (isNormalSize) {
    return {
      headingFontSize: undefined,
      headingLineHeight: undefined,
      stackActions: false,
    };
  }

  // For increased text scales (e.g. extra-extra-extra-large accessibility settings):
  // Provide a compact base typography (24px base with 31px line height) that remains
  // fully scalable by native OS Text components.
  // Stack actions vertically if width is constrained (< 400pt) or fontScale is very high (>= 1.8)
  const isNarrow = width < 400;
  const isVeryHighScale = fontScale >= 1.8;

  return {
    headingFontSize: 24,
    headingLineHeight: 31,
    stackActions: isNarrow || isVeryHighScale,
  };
}
