import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {archiveRecoveryKind,createMemoryLimitGate} from '../src/plus-memory-limit.ts';
import {createPlusBackupGate} from '../src/plus-feature-gate.ts';
import {writeEngStreamV4,openEngStreamCompatible} from '../src/eng-stream-v4.ts';
import {writeEngStream} from '../src/eng-stream.ts';
import {setup,add} from './eng-fixture.mjs';

test('only the supported parsed binary archive types use existing-full recovery policy',()=>{
 for(const source of ['Full v4','Full v3','Legacy CDXM2; no unfinished draft, categories or deleted states'])assert.equal(archiveRecoveryKind(source),'full');
 for(const source of ['Text-only v1; 0 saved photos','Legacy v1 text; no photos','unknown',''])assert.equal(archiveRecoveryKind(source),'limited');
});
for(const version of [3,4])test('validated full v'+version+' backup restores 35 existing memories while offline, without granting new capacity',async()=>{
 const source=setup(),state={entitlement:'free',status:'ready'};
 const deps={enabled:true,refresh:async()=>{},getSnapshot:()=>state};
 const dest=setup(undefined,{requireMemoryCapacity:createMemoryLimitGate(deps)});
 try{
  for(let i=0;i<35;i++)await add(source.store,{title:'Synthetic archive '+i});
  const original=await source.store.backupWithReminders();
  const hash=async b=>createHash('sha256').update(b).digest('hex'),chunks=[],writer={write:async b=>chunks.push(Buffer.from(b))};
  if(version===4)await writeEngStreamV4(original.snapshot,original.reminders,original.read,hash,writer);
  else await writeEngStream(original.snapshot,original.read,hash,writer);
  const bytes=Buffer.concat(chunks);
  const incoming=await openEngStreamCompatible({size:bytes.length,read:async(a,n)=>bytes.subarray(a,a+n)},hash);
  const kind=archiveRecoveryKind(incoming.source);assert.equal(kind,'full');
  await add(dest.store,{title:'Existing synthetic memory'});
  const before=await dest.store.load(),{collectionToken,reminderToken}=await dest.store.reviewRestore(incoming.snapshot);
  state.status='unavailable';
  await dest.store.stageRestore(incoming.snapshot,incoming.read,collectionToken,version===4?reminderToken:undefined,kind);
  if(version===4)await dest.store.restoreV4(incoming.snapshot,incoming.reminders,'incoming',collectionToken,reminderToken,kind);
  else await dest.store.restore(incoming.snapshot,'incoming',collectionToken,kind);
  const after=await dest.store.load();assert.equal(after.data.memories.length,35);
  assert.deepEqual(after.data,original.snapshot.data);
  assert.equal(state.entitlement,'free');
  state.status='ready';
  await assert.rejects(add(dest.store,{title:'New over-cap memory'}),/20 saved memories/);
  assert.equal((await dest.store.load()).data.memories.length,35);
  const saved=(await dest.store.load()).data.memories[0];
  await dest.store.updateMemory({...saved,title:'Edited existing memory'},(await dest.store.load()).revision);
  assert.equal((await dest.store.load()).data.memories[0].title,'Edited existing memory');
  await assert.rejects(createPlusBackupGate(deps)('full-backup'),/requires CasitaDex Plus/);
  assert.equal(before.data.memories.length,1);
 }finally{source.close();dest.close();}
});
