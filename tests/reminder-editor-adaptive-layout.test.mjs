import test from 'node:test';
import assert from 'node:assert/strict';
import {reminderEditorAdaptiveLayout as layout} from '../src/reminder-editor-adaptive-layout.ts';
test('normal mode retains existing heading defaults and actions',()=>{
 for (const width of [320,390,402,1024]) assert.deepEqual(layout(width,1,false),{headingFontSize:undefined,headingLineHeight:undefined,stackActions:false});
});
test('accessibility scale and app large text activate compact base heading without suppressing OS scaling',()=>{
 for(const [width,scale,large,stack] of [[402,1.35,false,false],[402,1,true,false],[390,1.6,false,true],[402,1.8,false,true],[350,2,true,true]]) assert.deepEqual(layout(width,scale,large),{headingFontSize:24,headingLineHeight:31,stackActions:stack});
});
