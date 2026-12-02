/**
 * CasitaDex Home Display Adaptive Layout Helper
 *
 * Prevents headline overflow and viewport domination at extreme Dynamic Type scales
 * (e.g. fontScale >= 1.35) while preserving Cormorant editorial typography, native
 * OS accessibility scaling, and established visual hierarchy.
 */

export const HOME_SLOGAN_BELOW_SEARCH_SCALE = 1.5;

export interface HomeLayoutDecision {
  titleFontSize: number;
  titleLineHeight: number;
  actionFontSize: number;
  actionLineHeight: number;
  supportScale: number;
  compactDecorations: boolean;
  sloganBelowSearch: boolean;
}

/**
 * Computes adaptive typography metrics for the Home screen.
 *
 * @param fontScale - Current OS / system font scale factor
 * @param large - Whether the in-app large display mode is active
 * @returns Calculated base font sizes, line heights, and support scale factor
 */
export function homeDisplayAdaptiveLayout(
  fontScale: number,
  large: boolean
): HomeLayoutDecision {
  // Keep normal editorial metrics and respect the larger of the two accessibility
  // preferences rather than multiplying two independent enlargement settings.
  const systemScale = Number.isFinite(fontScale) && fontScale > 0 ? fontScale : 1;
  const manualScale = large ? 1.6 : 1;
  const supportScale = Math.max(1, manualScale / systemScale);

  // Only the oversized editorial display is compacted at high OS scales.
  // Its effective size grows monotonically, retaining native Text font scaling.
  // Labels stay independently scalable and use the full width at extreme sizes.
  const displayEffectiveScale = systemScale <= 1.35
    ? systemScale
    : 1.35 + (systemScale - 1.35) * 0.25;
  const titleScale = Math.max(displayEffectiveScale, manualScale) / systemScale;
  return {
    titleFontSize: 48 * titleScale,
    titleLineHeight: 54 * titleScale,
    actionFontSize: 21 * supportScale,
    actionLineHeight: 27 * supportScale,
    supportScale,
    compactDecorations: systemScale >= 1.8,
    sloganBelowSearch: systemScale >= HOME_SLOGAN_BELOW_SEARCH_SCALE,
  };
}
