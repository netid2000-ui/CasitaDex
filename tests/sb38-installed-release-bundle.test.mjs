import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';

const legacy = 'ios/build-sb38/Build/Products/Release-iphonesimulator/CasitaDexDev.app';
const candidate = process.env.CASITADEX_IOS_QA_APP;
const common = ['photoCountLabel','1 photo','Saved photo for','Remove this photo','Previous photo','Next photo'];
function checkBundle(app, markers) {
  assert.ok(app, 'Supply an iOS simulator app path');
  const source = readFileSync(join(app,'main.jsbundle'));
  for (const marker of [...common,...markers]) assert.ok(source.includes(marker), 'missing '+marker);
  assert.ok(!source.includes('1 photos'), 'legacy gallery label in embedded release bundle');
}
// SB40 switched to native RN responders in 2b2022f. Keep the old contract for the SB38 artifact.
if (candidate !== undefined) {
  test('selected iOS simulator embeds current Photos, swipe and zoom controls', () => {
    checkBundle(candidate, ['PanResponder','photoSwipeDirection','boundedPhotoPan','Reset photo zoom','Manage photos']);
  });
}
if (candidate === undefined || existsSync(join(legacy,'main.jsbundle'))) {
  test('isolated SB38 simulator release embeds the original viewer', {
    skip: !existsSync(join(legacy,'main.jsbundle')) && 'Release artifact absent from this source-only worktree; native release build acceptance remains open',
  }, () => checkBundle(legacy, ['GestureHandlerRootView']));
}
