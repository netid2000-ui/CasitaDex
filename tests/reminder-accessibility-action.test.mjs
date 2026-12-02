import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const s=readFileSync(new URL('../src/reminder-accessibility-action.tsx',import.meta.url),'utf8');
test('scoped accessibility reminder action exposes disabled state, guarded callbacks, min target and adaptive fill',()=>{
 for(const marker of ['accessibilityRole="button"','accessibilityLabel={label}','accessibilityState={{ disabled }}','disabled={disabled}','if (!disabled)','onPress={disabled?undefined:handlePress}','onAccessibilityTap={disabled?undefined:handlePress}','minHeight: 48','colors.focus','colors.paper','colors.muted',"'dashed'"]) assert.ok(s.includes(marker),marker);
 assert.equal(/allowFontScaling\s*=\s*\{false\}|maxFontSizeMultiplier/.test(s),false);
});
test('new sticky actions restricted to OS accessibility branch and preserve exact save guard',()=>{
 const editor=readFileSync(new URL('../src/eng-screens.tsx',import.meta.url),'utf8');
 assert.ok(editor.includes('fontScale>=1.8?<ReminderAccessibilityAction primary label="Save Reminder" displayLabel="Save" disabled={busy||!title.trim()} onPress={saveReminderWithDuplicateCheck}'));
 assert.ok(editor.includes('fontScale>=1.8?<ReminderAccessibilityAction label="Cancel" displayLabel="Cancel" onPress={leaveReminder}'));
});
