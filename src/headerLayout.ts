/** Stack the title and actions together. The host owns navigation and scrolling. */
export function stackTitleTools(width: number, fontScale: number, large = false): boolean {
  const scale = Number.isFinite(fontScale) && fontScale > 0 ? fontScale : 1;
  const available = Number.isFinite(width) && width > 0 ? width : 390;
  return large || available < 360 || scale >= 2.3 || available < 300 * scale;
}
