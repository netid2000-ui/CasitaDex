import test from 'node:test';
import assert from 'node:assert/strict';
import {homeDisplayAdaptiveLayout as layout} from '../src/home-display-adaptive-layout.ts';
test('normal and app-only large retain approved metrics',()=>{
 assert.deepEqual(layout(1,false),{titleFontSize:48,titleLineHeight:54,actionFontSize:21,actionLineHeight:27,supportScale:1,compactDecorations:false});
 const v=layout(1,true); assert.equal(v.titleFontSize,48*1.6); assert.equal(v.actionFontSize,21*1.6); assert.equal(v.supportScale,1.6);
});
test('editorial heading grows monotonically; native controls retain OS scaling and manual scaling is not compounded',()=>{
 for(const large of [false,true]){
  let previous=0;
  for(const scale of [1,1.1,1.35,1.4,1.8,2,2.5,3.12,4]){
   const v=layout(scale,large),effective=v.titleFontSize*scale;
   assert.ok(effective>=previous-1e-8); previous=effective;
   assert.ok(v.actionFontSize*scale>=21*scale-1e-8);
   assert.ok(v.titleLineHeight>v.titleFontSize);
  }
 }
 assert.ok(layout(3.12,false).titleFontSize<48);
 assert.equal(layout(3.12,true).supportScale,1);
 assert.equal(layout(1.79,false).compactDecorations,false);
 assert.equal(layout(1.8,false).compactDecorations,true);
});
