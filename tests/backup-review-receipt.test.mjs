import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=(path)=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('backup receipt exposes non-destructive finish and intentional restore path without write operations',()=>{
 const receipt=source('src/backup-review-receipt.tsx');
 assert.match(receipt,/Backup check complete/);
 assert.match(receipt,/Your current data has not been changed/);
 assert.match(receipt,/label="Done checking"[\s\S]*?onPress=\{onDone\}[\s\S]*?disabled=\{busy\}/);
 assert.match(receipt,/label="Continue to restore"[\s\S]*?onPress=\{onContinue\}[\s\S]*?disabled=\{busy\}/);
 assert.doesNotMatch(receipt,/stageRestore|restoreV4|\.restore\(|requirePlusBackup|numberOfLines|allowFontScaling\s*=\s*\{false\}/);
 assert.match(receipt,/does not verify backup owner identity/);
 assert.match(receipt,/Current standalone reminders stay unchanged/);
});
test('review flow gates replacement behind explicit second step while preserving token and draft safeguards',()=>{
 const s=source('src/eng-screens.tsx');
 assert.match(s,/setIncoming\(null\);setRestoreIntent\(false\);setConflict\(null\);const backup=await pickEngBackup\(\)/);
 assert.match(s,/incoming&&!restoreIntent\?<BackupReviewReceipt/);
 assert.match(s,/onDone=\{\(\)=>\{setIncoming\(null\);setRestoreIntent\(false\);setConflict\(null\)/);
 assert.match(s,/onContinue=\{\(\)=>\{setRestoreIntent\(true\)/);
 assert.match(s,/incoming&&restoreIntent\?< >|incoming&&restoreIntent\?<\x3e/);
 assert.match(s,/disabled=\{e\.busy\|\|!!\(incoming\.review\.draft\.hasDraft&&!conflict\)\}/);
 assert.match(s,/await store\.stageRestore\(incoming\.snapshot,incoming\.read,collectionToken,incoming\.reminders\?reminderToken:undefined,recoveryKind\)/);
 assert.match(s,/incoming\.dispose\(\);setIncoming\(null\);setRestoreIntent\(false\);setConflict\(null\)/);
});
