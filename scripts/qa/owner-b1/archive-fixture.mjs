import {setup,add} from '../../../tests/eng-fixture.mjs';
import {newEngDraft} from '../../../src/eng-store.ts';
import {writeEngStreamV4,openEngStreamCompatible} from '../../../src/eng-stream-v4.ts';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,openSync,writeSync,closeSync,statSync,readSync} from 'node:fs';
import assert from 'node:assert/strict';
const [out,image]=process.argv.slice(2);assert.ok(out&&image);
const fixture=setup(),hash=async b=>createHash('sha256').update(b).digest('hex');
try{
 for(let i=1;i<=34;i++)await add(fixture.store,{title:'B1 Synthetic '+String(i).padStart(2,'0'),answer:'QA recovery detail '+i});
 const d={...newEngDraft(),checkpoint:1,title:'B1 Synthetic 35',answer:'QA photo memory'};
 await fixture.store.checkpoint(d);await fixture.store.addPhoto(d.id,readFileSync(image));await fixture.store.saveDraft(d.attempt,d.memoryId);
 const backup=await fixture.store.backupWithReminders(),saved=backup.snapshot;
 assert.equal(saved.data.memories.length,35);assert.equal(saved.data.media.media.length,1);
 const reminders={version:1,rows:[{id:'r_b1_reminder',title:'B1 recovery reminder',notes:'Synthetic',memoryId:d.memoryId,dueDate:'2026-12-10',dueTime:'10:00',repeat:'once',anchorDay:10,completed:false,createdAt:'2026-11-29T12:00:00Z',updatedAt:'2026-11-29T12:00:00Z'}]};
 let fd=openSync(out,'wx');try{await writeEngStreamV4(saved,reminders,backup.read,hash,{write:async b=>{assert.equal(writeSync(fd,b),b.length)}})}finally{closeSync(fd)}
 fd=openSync(out,'r');try{
 const opened=await openEngStreamCompatible({size:statSync(out).size,read:async(a,n)=>{const b=Buffer.alloc(n);assert.equal(readSync(fd,b,0,n,a),n);return b}},hash);
 assert.equal(opened.source,'Full v4');assert.deepEqual(opened.snapshot.data,saved.data);assert.deepEqual(opened.reminders,reminders);
 for(const entry of saved.data.media.media)assert.equal(await hash(await opened.read(entry.path)),entry.sha256);
 writeFileSync(out+'.manifest.json',JSON.stringify({memories:35,photos:1,reminders:1,linkedMemoryId:d.memoryId,dataSha:await hash(JSON.stringify(saved.data)),photo:saved.data.media.media[0],archiveSha:await hash(readFileSync(out))},null,2));
 }finally{closeSync(fd)}
}finally{fixture.close();}
