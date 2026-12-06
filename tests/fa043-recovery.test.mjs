import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {setup,png} from './eng-fixture.mjs';
import {newEngDraft} from '../src/eng-store.ts';
const src=readFileSync(new URL('../src/eng-screens.tsx',import.meta.url),'utf8');
const fn=src.slice(src.indexOf('async function photo(camera:',src.indexOf('function update(d:EngDraft)')),src.indexOf('async function save(reviewed'));
const js=ts.transpileModule(fn,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
function picker(x,pick,initial=null){
 const current={current:initial},alive={current:true};
 const photo=new Function('current','alive','done','action','chooseEngPhoto','setStatus','newEngDraft','update',js+';return photo')(current,alive,{current:false},f=>f(x.store),pick,()=>{},newEngDraft,d=>{current.current=d;});
 return {photo,current,alive};
}
test('cancel or picker rejection leaves no empty draft',async()=>{
 const x=setup();try{
 await picker(x,async()=>null).photo(false);
 assert.equal((await x.store.load()).draft,null);
 await assert.rejects(picker(x,async()=>{throw Error('interrupt');}).photo(false),/interrupt/);
 assert.equal((await x.store.load()).draft,null);
 }finally{x.close();}
});
test('navigation away ignores a late picker response',async()=>{
 const x=setup();try{const p=picker(x,async()=>png);const pending=p.photo(false);p.alive.current=false;await pending;assert.equal((await x.store.load()).draft,null);}finally{x.close();}
});
test('first photo write fails without an empty draft and retries once',async()=>{
 const x=setup();try{
 const p=picker(x,async()=>png);x.failPut();await assert.rejects(p.photo(false));x.failPut(false);
 assert.equal((await x.store.load()).draft,null);
 await p.photo(false);const d=(await x.store.load()).draft;assert.equal(d.photos.length,1);assert.equal(d.id,p.current.current.id);
 }finally{x.close();}
});
test('reject stale picker results and retain the newer draft',async()=>{
 const x=setup();try{
 const d={...newEngDraft(),title:'Linen',checkpoint:1};await x.store.checkpoint(d);
 const newer={...d,checkpoint:2,title:'Books'};await x.store.checkpoint(newer);
 await assert.rejects(x.store.addPhoto(d.id,png,undefined,1),/Draft changed/);
 await assert.rejects(x.store.addPhoto(d.id,png,d,1),/Draft changed/);
 assert.deepEqual((await x.store.load()).draft,newer);
 }finally{x.close();}
});
