export function formatAppBuildIdentity(version?: string | null, build?: string | null): string {
  const v = version && version.trim().length > 0 ? version.trim() : 'Unavailable';
  const b = build && build.trim().length > 0 ? build.trim() : 'Unavailable';
  return `Version ${v} · Build ${b}`;
}
