import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,add} from './eng-fixture.mjs';
import {createEngStore} from '../src/eng-store.ts';
import {createMemoryLimitGate,countedMemories} from '../src/plus-memory-limit.ts';
import {initialRecoveredIds,withinRecoveredAllowance} from '../src/recovered-memory-allowance.ts';
const day='2026-11-29';
const gate=()=>createMemoryLimitGate({enabled:true,refresh:async()=>{},getSnapshot:()=>({entitlement:'free',status:'ready'})});
async function fixture(){
 const a=setup();try{
  for(let i=0;i<36;i++)await add(a.store,{title:'Recovered '+i});
  let s=await a.store.load();
  await a.store.lifecycle(s.data.memories[35].id,'recently_deleted',day);
  return await a.store.backupWithReminders();
 }finally{a.close()}
}
async function replace(store,backup,version=4,kind='full'){
 const {collectionToken,reminderToken}=await store.reviewRestore(backup.snapshot);
 await store.stageRestore(backup.snapshot,backup.read,collectionToken,version===4?reminderToken:undefined,kind);
 return version===4?store.restoreV4(backup.snapshot,backup.reminders,'incoming',collectionToken,reminderToken,kind):store.restore(backup.snapshot,'incoming',collectionToken,kind)
}
for(const v of [3,4])test('full v'+v+' restore permits only retained counted identities, single/bulk and cold reopen',async()=>{
 const backup=await fixture(), x=setup(undefined,{requireMemoryCapacity:gate()});
 try{
  const start=await replace(x.store,backup,v);
  const ids=start.data.memories.slice(0,3).map(m=>m.id),uneligible=start.data.memories[35].id;
  assert.equal(countedMemories(start.data.memories),35);
  await x.store.lifecycle(ids[0],'recently_deleted',day);
  const cold=createEngStore(x.db,x.port,async()=>{throw Error('unexpected migration')},{requireMemoryCapacity:gate()});
  await cold.lifecycle(ids[0],'active',day);
  assert.equal(countedMemories((await cold.load()).data.memories),35);
  await cold.bulkLifecycle(ids,'recently_deleted',(await cold.load()).revision);
  const before=await cold.load();
  await assert.rejects(cold.bulkLifecycle([ids[0],uneligible],'active',before.revision),/available slot/);
  assert.deepEqual(await cold.load(),before);
  await cold.bulkLifecycle(ids,'archived',before.revision);
  assert.equal(countedMemories((await cold.load()).data.memories),35);
  await assert.rejects(cold.lifecycle(uneligible,'active',day),/available slot/);
  await assert.rejects(add(cold,{title:'No new capacity'}),/20 saved memories/);
  assert.equal(countedMemories((await cold.load()).data.memories),35);
 }finally{x.close()}
});
test('permanent removal reduces allowance; limited replacement clears metadata; local recovery restores matching allowance',async()=>{
 const backup=await fixture(),x=setup(undefined,{requireMemoryCapacity:gate()});
 try{
  const start=await replace(x.store,backup,3), ids=start.data.memories.slice(0,2).map(m=>m.id);
  await x.store.lifecycle(ids[0],'recently_deleted','2026-10-01');
  await x.store.purge(ids[0],day);
  await x.store.lifecycle(ids[1],'recently_deleted',day);
  await x.store.lifecycle(ids[1],'active',day);
  assert.equal(countedMemories((await x.store.load()).data.memories),34);
  const current=await x.store.load();const local=JSON.parse(x.raw.prepare("SELECT value FROM eng_control_v2 WHERE key='recovered_allowance_primary'").get().value);
  assert.equal(local.ids.length,34);assert.ok(!local.ids.includes(ids[0]));
  const small=setup();try{
   await add(small.store,{title:'Limited replacement'});
   const source=await small.store.backupWithReminders();
   await replace(x.store,source,3,'limited');
   assert.equal(x.raw.prepare("SELECT value FROM eng_control_v2 WHERE key='recovered_allowance_primary'").get(),undefined);
   const review=await x.store.reviewRecovery();await x.store.recover(review.token);
   assert.deepEqual((await x.store.load()).data,current.data);
   await x.store.lifecycle(ids[1],'recently_deleted',day);await x.store.lifecycle(ids[1],'active',day);
  }finally{small.close()}
 }finally{x.close()}
});
test('old over-cap data without provenance never gains allowance automatically',async()=>{
 const backup=await fixture(),x=setup(backup.snapshot,{requireMemoryCapacity:gate()});
 try{const id=backup.snapshot.data.memories[0].id;await x.store.lifecycle(id,'recently_deleted',day);
  await assert.rejects(x.store.lifecycle(id,'active',day),/available slot/);
 }finally{x.close()}
});
test('full v4 prior recovery swaps bound grants with their respective snapshots',async()=>{
 const backup=await fixture(),x=setup(undefined,{requireMemoryCapacity:gate()});
 try{
  const start=await replace(x.store,backup,4),id=start.data.memories[0].id;
  const one=setup();try{
   await add(one.store,{title:'Different collection'});
   await replace(x.store,await one.store.backupWithReminders(),4);
   const review=await x.store.reviewRecovery();assert.equal(review.kind,'full');await x.store.recoverV4(review.token);
   await x.store.lifecycle(id,'recently_deleted',day);await x.store.lifecycle(id,'active',day);
   assert.equal(countedMemories((await x.store.load()).data.memories),35);
  }finally{one.close()}
 }finally{x.close()}
});
test('failed full v4 transaction leaves prior allowance and collection unchanged',async()=>{
 let fault=false;const backup=await fixture(),x=setup(undefined,{requireMemoryCapacity:gate(),fault:phase=>{if(fault&&phase==='after-v4-eng-write')throw Error('simulated operation failure')}});
 try{
  const before=await replace(x.store,backup,4);
  const original=x.raw.prepare("SELECT value FROM eng_control_v2 WHERE key='recovered_allowance_primary'").get().value;
  fault=true;await assert.rejects(replace(x.store,backup,4),/simulated operation failure/);fault=false;
  assert.deepEqual(await x.store.load(),before);
  assert.equal(x.raw.prepare("SELECT value FROM eng_control_v2 WHERE key='recovered_allowance_primary'").get().value,original);
 }finally{x.close()}
});
test('ordinary slots never expand ceiling for unrelated identities',async()=>{
 const backup=await fixture(),s=backup.snapshot,ids=initialRecoveredIds(s,'full');
 const copy=structuredClone(s);
 const eligible=copy.data.memories.slice(0,20);
 for(const m of eligible)m.lifecycle='recently_deleted';
 const additions=[eligible[0].id,copy.data.memories[35].id];
 assert.equal(withinRecoveredAllowance(copy,additions,ids),true);
 for(const m of eligible.slice(0,10))m.lifecycle='active';
 assert.equal(withinRecoveredAllowance(copy,additions,ids),false);
});
test('ordinary edit and draft checkpoint preserve allowance bound to updated snapshot',async()=>{
 const backup=await fixture(),x=setup(undefined,{requireMemoryCapacity:gate()});
 try{
  const current=await replace(x.store,backup,4),m=current.data.memories[0];
  const edited=await x.store.updateMemory({...m,title:'Edited recovered memory'},current.revision);
  const allowance=JSON.parse(x.raw.prepare("SELECT value FROM eng_control_v2 WHERE key='recovered_allowance_primary'").get().value);
  assert.equal(allowance.ids.length,35);assert.ok(allowance.ids.includes(m.id));
  assert.equal(allowance.snapshotHash,await x.port.hash(new TextEncoder().encode(JSON.stringify(edited))));
  await assert.rejects(add(x.store,{title:'Blocked draft'}),/20 saved memories/);
  await x.store.lifecycle(m.id,'recently_deleted',day);
  await x.store.lifecycle(m.id,'active',day);
  const after=await x.store.load();assert.equal(after.data.memories.find(n=>n.id===m.id).title,'Edited recovered memory');
  assert.equal(after.draft.title,'Blocked draft');assert.equal(countedMemories(after.data.memories),35);
 }finally{x.close()}
});
