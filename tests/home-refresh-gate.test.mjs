import test from 'node:test';
import assert from 'node:assert/strict';
import {createHomeRefreshGate,sameHomeDraft} from '../src/home-refresh-gate.ts';
import {setup} from './eng-fixture.mjs';
import {newEngDraft} from '../src/eng-store.ts';

test('quiet background read cannot overwrite a newer command verification or confirmation',()=>{
 const gate=createHomeRefreshGate(),focus=gate.enter(),background=gate.beginRead(focus);
 const command=gate.beginCommand(),fresh=gate.beginRead(command.focus);
 assert.equal(gate.isCurrentRead(background),false);
 assert.equal(gate.isCurrentRead(fresh),true);
 const confirmation=gate.beginRead(command.focus);
 assert.equal(gate.isCurrentRead(fresh),false);
 assert.equal(gate.isCurrentRead(confirmation),true);
});
test('rapid repeated commands are ignored until current command finishes or focus leaves',()=>{
 const gate=createHomeRefreshGate(),focus=gate.enter(),first=gate.beginCommand();
 assert.equal(gate.beginCommand(),null);
 assert.equal(gate.hasCommand(),true);
 assert.equal(gate.finishCommand(first),true);
 const second=gate.beginCommand();assert.ok(second);
 assert.equal(gate.finishCommand(first),false);
 assert.equal(gate.ownsCommand(second),true);
 gate.leave(focus);assert.equal(gate.ownsCommand(second),false);assert.equal(gate.beginCommand(),null);
});
test('blur/refocus invalidates old async completions and alerts without poisoning the new read',()=>{
 const gate=createHomeRefreshGate(),oldFocus=gate.enter(),oldRead=gate.beginRead(oldFocus),oldAction=gate.beginCommand();
 gate.leave(oldFocus);const focus=gate.enter(),read=gate.beginRead(focus),action=gate.beginCommand();
 assert.equal(gate.isCurrentRead(oldRead),false);assert.equal(gate.ownsCommand(oldAction),false);
 assert.equal(gate.finishCommand(oldAction),false);assert.equal(gate.ownsCommand(action),true);
 assert.equal(gate.isCurrentRead(gate.beginRead(oldFocus)),false);
 assert.equal(gate.isCurrentRead(read),true);
 gate.leave(oldFocus);assert.equal(gate.ownsCommand(action),true);
});
test('draft confirmation compares the captured id and checkpoint, not the latest arbitrary draft',()=>{
 const expected={id:'a',checkpoint:1};
 assert.equal(sameHomeDraft(expected,{id:'a',checkpoint:1}),true);
 for(const current of [null,undefined,{id:'a',checkpoint:2},{id:'b',checkpoint:1}])assert.equal(sameHomeDraft(expected,current),false);
});
test('real sqlite store rejects a stale confirmation and preserves newer draft and saved data',async()=>{
 const {verified}=await import('./eng-fixture.mjs');
 const {store,close}=setup(verified());
 try{
  const saved=(await store.load()).data.memories;
  const d={...newEngDraft(),checkpoint:1,title:'Synthetic home draft',answer:'first'};
  await store.checkpoint(d);const confirmed=(await store.load()).draft;
  await store.checkpoint({...d,checkpoint:2,answer:'newer'});
  await assert.rejects(store.discard(confirmed.id,confirmed.checkpoint),/Draft changed/);
  assert.equal((await store.load()).draft.answer,'newer');
  await store.discard(d.id,2);
  const replacement={...newEngDraft(),checkpoint:1,title:'Replacement',answer:'keep'};
  await store.checkpoint(replacement);
  await assert.rejects(store.discard(confirmed.id,confirmed.checkpoint),/Draft changed/);
  assert.equal((await store.load()).draft.id,replacement.id);
  assert.deepEqual((await store.load()).data.memories,saved);
 }finally{close();}
});
test('fresh verification reads a synthetic 100-memory collection without changing it',async()=>{
 const {verified}=await import('./eng-fixture.mjs');
 const initial=verified(),memory=initial.data.memories[0];
 initial.data.memories=Array.from({length:100},(_,i)=>({...memory,id:'home-perf-'+i,title:'Synthetic item '+i}));
 const {store,close}=setup(initial);
 try{
  const first=performance.now();const before=await store.load();const cold=performance.now()-first;
  const next=performance.now();const after=await store.load();const warm=performance.now()-next;
  assert.equal(before.data.memories.length,100);assert.deepEqual(after,before);
  console.log('Synthetic 100-memory SQLite load: cold '+cold.toFixed(1)+'ms, warm '+warm.toFixed(1)+'ms (Mac test harness, not native device timing)');
 }finally{close();}
});

test('queued checkpoint before confirmed discard preserves the new checkpoint',async()=>{
 const {store,close}=setup();
 try{
  const d={...newEngDraft(),checkpoint:1,title:'Synthetic queued draft',answer:'old'};
  await store.checkpoint(d);
  const [update,discard]=await Promise.allSettled([store.checkpoint({...d,checkpoint:2,answer:'new'}),store.discard(d.id,1)]);
  assert.equal(update.status,'fulfilled');assert.equal(discard.status,'rejected');
  assert.equal((await store.load()).draft.answer,'new');
 }finally{close();}
});
