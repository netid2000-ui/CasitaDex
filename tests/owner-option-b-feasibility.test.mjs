import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createMemoryLimitGate} from '../src/plus-memory-limit.ts';
import {createPlusBackupGate} from '../src/plus-feature-gate.ts';
import {writeEngStreamV4,openEngStreamCompatible} from '../src/eng-stream-v4.ts';
import {setup,add} from './eng-fixture.mjs';

test('Option B concrete 35-record recovery: current gate preserves existing collection; archive validation alone is not entitlement',async()=>{
 const source=setup(),state={entitlement:'free',status:'ready'};
 const deps={enabled:true,refresh:async()=>{},getSnapshot:()=>state};
 const dest=setup(undefined,{requireMemoryCapacity:createMemoryLimitGate(deps)});
 try{
  for(let i=0;i<35;i++)await add(source.store,{title:'Synthetic archive '+i});
  const original=await source.store.backupWithReminders();
  const chunks=[],hash=async b=>createHash('sha256').update(b).digest('hex');
  await writeEngStreamV4(original.snapshot,original.reminders,original.read,hash,{write:async b=>chunks.push(Buffer.from(b))});
  const bytes=Buffer.concat(chunks);
  const incoming=await openEngStreamCompatible({size:bytes.length,read:async(a,n)=>bytes.subarray(a,a+n)},hash);
  assert.equal(incoming.source,'Full v4');assert.deepEqual(incoming.snapshot,original.snapshot);
  assert.deepEqual(incoming.reminders,original.reminders);
  await add(dest.store,{title:'Existing synthetic memory'});
  const before=await dest.store.backupWithReminders();
  const {collectionToken,reminderToken}=await dest.store.reviewRestore(incoming.snapshot);
  await assert.rejects(dest.store.stageRestore(incoming.snapshot,incoming.read,collectionToken,reminderToken),/more than 20/);
  await assert.rejects(dest.store.restoreV4(incoming.snapshot,incoming.reminders,'incoming',collectionToken,reminderToken),/more than 20/);
  const after=await dest.store.backupWithReminders();
  assert.deepEqual(after.snapshot,before.snapshot);assert.deepEqual(after.reminders,before.reminders);
  await assert.rejects(createPlusBackupGate(deps)('full-backup'),/requires CasitaDex Plus/);
 }finally{source.close();dest.close();}
});
