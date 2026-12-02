import test from 'node:test';
import assert from 'node:assert/strict';
import { formatAppBuildIdentity } from '../src/app-build-identity.ts';

test('formatAppBuildIdentity formats valid version and build correctly', () => {
  const result = formatAppBuildIdentity('1.0.0', '42');
  assert.equal(result, 'Version 1.0.0 · Build 42');
});

test('formatAppBuildIdentity handles null or undefined values gracefully with Unavailable', () => {
  assert.equal(formatAppBuildIdentity(null, null), 'Version Unavailable · Build Unavailable');
  assert.equal(formatAppBuildIdentity(undefined, undefined), 'Version Unavailable · Build Unavailable');
  assert.equal(formatAppBuildIdentity('', '   '), 'Version Unavailable · Build Unavailable');
});

test('formatAppBuildIdentity trims whitespace', () => {
  assert.equal(formatAppBuildIdentity('  2.1.0 ', ' 105 '), 'Version 2.1.0 · Build 105');
});

test('preserves zero and does not fabricate a missing field', () => {
  assert.equal(formatAppBuildIdentity('0.1.0', '0'), 'Version 0.1.0 · Build 0');
  assert.equal(formatAppBuildIdentity('0.1.0', null), 'Version 0.1.0 · Build Unavailable');
});
