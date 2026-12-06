import {setup as fixture,verified} from './eng-fixture.mjs';
import {newEngDraft} from '../src/eng-store.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const source=readFileSync(new URL('../src/eng-screens.tsx',import.meta.url),'utf8');
const save=source.slice(source.indexOf('async function save(reviewed'),source.indexOf('const disabled=e.busy||working;',source.indexOf('async function save(reviewed')));
const js=ts.transpileModule(save,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
function setup(latestId='X'){
  const draft={checkpoint:1,title:'Books',attempt:'test',memoryId:'A'}, current={current:draft}, saved=[], prompts=[];
  const run=new Function('current','e','setDuplicate','setStatus','duplicateCandidates','action','done','router','addReturn',js+';return save')(
    current,{snapshot:{}},d=>prompts.push(d),()=>{},(_,snapshot)=>[{id:snapshot.match??'X'}],async fn=>{await Promise.resolve();await fn({load:async()=>({draft,match:latestId}),saveDraft:async (...args)=>saved.push(args)})},{},{replace(){}},'/');
  return {draft,current,saved,prompts,run};
}
test('duplicate requires review and exact confirmation',async()=>{
  const {draft,saved,prompts,run}=setup();await run();assert.equal(prompts[0],draft);assert.equal(saved.length,0);
  await run(draft);assert.deepEqual(saved,[['test','A',{checkpoint:1,ids:['X']}]]);
});
test('edit invalidates an old confirmation even on the same memory',async()=>{
  const {draft,current,saved,run}=setup();current.current={...draft,title:'Other'};await run(draft);assert.equal(saved.length,0);
});
test('replacement during asynchronous flush cannot be committed',async()=>{
  const {draft,current,saved,run}=setup();const pending=run(draft);current.current={...draft};await pending;assert.equal(saved.length,0);
});
test('a replacement match with the same count needs fresh review',async()=>{
  const {draft,saved,run}=setup('Y');await run(draft);assert.equal(saved.length,0);
});
test('serialized save rejects stale state, preserves the original and makes retries idempotent',async()=>{
  const x=fixture(verified());
  try{
    const d={...newEngDraft(),checkpoint:1,title:'Filter',answer:'20x25'};
    await x.store.checkpoint(d);
    const original=(await x.store.load()).data.memories[0];
    const save=(checkpoint,ids)=>x.store.saveDraft(d.attempt,d.memoryId,{checkpoint,ids});
    await assert.rejects(save(1,[]),/matches changed/);
    await assert.rejects(save(0,[original.id]),/matches changed/);
    assert.equal((await x.store.load()).draft.id,d.id);
    await Promise.all([save(1,[original.id]),save(1,[original.id])]);
    const result=await x.store.load();
    assert.equal(result.data.memories.length,2);
    assert.deepEqual(result.data.memories[0],original);
    assert.equal(result.draft,null);
  }finally{x.close();}
});
