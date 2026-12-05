import test from 'node:test';
import assert from 'node:assert/strict';
import {readSessionPin,setSessionPin,clearSessionPin,pinPatch} from '../src/find-session-pin.ts';
import {beginFreshFind,readFindContext,saveFindContext} from '../src/find-context.ts';
import {readFileSync} from 'node:fs';
const data={spaces:[{id:'s'}],categories:[{id:'c'}],locations:[{id:'l',spaceId:'s'},{id:'other',spaceId:'x'}]};
const pin={lifecycle:'archived',query:'QA Filter',photosOnly:true,spaceId:'s',categoryId:'c',locationId:'l'};
test('pin copies values and fresh entry stays fresh while pin remains session-local',()=>{
 clearSessionPin();assert.equal(readSessionPin(),null);
 const input={...pin};setSessionPin(input);input.query='external';
 const copy=readSessionPin();copy.query='changed';assert.deepEqual(readSessionPin(),pin);
 beginFreshFind('archived');assert.equal(readFindContext('archived').query,'');assert.deepEqual(readSessionPin(),pin);
 clearSessionPin();assert.equal(readSessionPin(),null);
});
test('apply contains only search criteria and reset page, does not mutate data',()=>{
 const before=JSON.stringify(data);const patch=pinPatch(pin,data);
 assert.deepEqual(patch,{query:'QA Filter',photosOnly:true,spaceId:'s',categoryId:'c',locationId:'l',page:0,y:0});
 saveFindContext('archived',{page:3,y:100,pageSize:10});saveFindContext('archived',patch);
 assert.equal(readFindContext('archived').page,0);assert.equal(readFindContext('archived').y,0);assert.equal(readFindContext('archived').pageSize,10);
 assert.equal(JSON.stringify(data),before);
});
test('reject missing space/category/location and location in wrong space',()=>{
 for(const p of [{...pin,spaceId:'missing'},{...pin,categoryId:'missing'},{...pin,locationId:'missing'},{...pin,locationId:'other'}])assert.equal(pinPatch(p,data),null);
 assert(pinPatch({...pin,spaceId:'',categoryId:'',locationId:''},data));
});
test('accepted NativeFind route contains session pin controls and preserves existing Figma search controls',()=>{
 const code=readFileSync(new URL('../src/app/answers.tsx',import.meta.url),'utf8');
 assert(code.includes('return <NativeFind/>'));
 for(const x of ['FindSearchControls','Pin current search','Apply pinned search','Remove pinned search','pinPatch','saveFindContext(pinned.lifecycle,patch)'])assert(code.includes(x));
});
