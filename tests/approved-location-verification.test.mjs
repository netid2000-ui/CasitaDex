import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,verified} from './eng-fixture.mjs';
import {createEngStore,validateEngSnapshot} from '../src/eng-store.ts';
test('explicit location verification preserves every existing field and survives reopening',async()=>{
 const x=setup(verified());try{
 let s=await x.store.load(),before=structuredClone(s.data.memories[0]);assert.ok(before.location);
 s=await x.store.verifyLocation(before.id,s.revision);const m=s.data.memories[0];assert.ok(m.locationVerifiedAt);assert.deepEqual({...m,locationVerifiedAt:undefined},{...before,locationVerifiedAt:undefined});
 const reopened=createEngStore(x.db,x.port,async()=>{throw Error('must not migrate again')});assert.equal((await reopened.load()).data.memories[0].locationVerifiedAt,m.locationVerifiedAt);
 const invalid=structuredClone(s);invalid.data.memories[0].locationVerifiedAt='bad';assert.throws(()=>validateEngSnapshot(invalid),/invalid location verification/);
 const empty=structuredClone(s);empty.data.memories[0].location='';assert.throws(()=>validateEngSnapshot(empty),/invalid location verification/);
 await assert.rejects(x.store.verifyLocation(before.id,s.revision-1),/changed/);
 const same=await x.store.updateMemory({...m,notes:'Updated note'},s.revision);assert.equal(same.data.memories[0].locationVerifiedAt,m.locationVerifiedAt);
 const moved=await x.store.updateMemory({...same.data.memories[0],location:'New shelf'},same.revision);assert.equal(moved.data.memories[0].locationVerifiedAt,undefined);
 }finally{x.close();}
});
test('location check clears when space, scoped labels, or location move; old backup remains valid',async()=>{
 const x=setup(verified());try{let s=await x.store.load(),m=s.data.memories[0];s=await x.store.verifyLocation(m.id,s.revision);const old=(await x.store.backup()).snapshot;assert.ok(old.data.memories[0].locationVerifiedAt);
 let label=s.data.locations.find(l=>l.name.trim()===m.location.trim()&&l.spaceId===m.spaceId);s=await x.store.renameTaxonomy('location',label.id,'Another shelf',s.revision);assert.equal(s.data.memories[0].locationVerifiedAt,undefined);
 s=await x.store.verifyLocation(m.id,s.revision);s=await x.store.removeTaxonomy('space',m.spaceId,s.revision);assert.equal(s.data.memories[0].locationVerifiedAt,undefined);
 assert.ok(validateEngSnapshot(old).data.memories[0].locationVerifiedAt);
 }finally{x.close();}
});
test('reference clipboard explicit action uses only reference text, no clipboard write on open',async()=>{
 const fs=await import('node:fs/promises');const ui=await fs.readFile(new URL('../src/eng-screens.tsx',import.meta.url),'utf8');
 assert.match(ui,/label="Copy reference value".*?Alert\.alert\("Copy reference\?"/s);
 assert.match(ui,/text:"Copy reference",onPress:.*?navigator\.clipboard\.writeText\(m\.source\).*?Clipboard\.setString\(m\.source\)/s);
 assert.match(ui,/Reference copied to clipboard/);
});
