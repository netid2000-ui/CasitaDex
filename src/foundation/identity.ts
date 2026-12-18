export function formatAppBuildIdentity(version?: string | null, build?: string | null): string {
  const oneLine = (text?: string | null) =>
    typeof text === 'string' ? text.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').trim() || 'Unavailable' : 'Unavailable';
  const v = oneLine(version);
  const b = oneLine(build);
  return `Version ${v} · Build ${b}`;
}
