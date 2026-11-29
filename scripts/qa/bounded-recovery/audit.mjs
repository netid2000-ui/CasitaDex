import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const [dbPath,mediaRoot,manifestPath,phase,baselinePath]=process.argv.slice(2);
const m=JSON.parse(readFileSync(manifestPath,'utf8')),sha=b=>createHash('sha256').update(b).digest('hex');
const db=new DatabaseSync(dbPath,{readOnly:true});
try{
 const raw=db.prepare('SELECT payload FROM eng_state_v2 WHERE slot=1').get().payload;
 const snap=JSON.parse(raw),memories=snap.data.memories;
 const eligible=JSON.parse(db.prepare("SELECT value FROM eng_control_v2 WHERE key='recovered_allowance_primary'").get().value);
 assert.equal(eligible.snapshotHash,sha(raw));assert.equal(memories.length,35);assert.equal(eligible.ids.length,35);
 assert.deepEqual([...eligible.ids].sort(),memories.map(m=>m.id).sort());
 const item=memories.find(m=>m.title==='B1 Synthetic 01');
 assert.ok(item);const counted=memories.filter(m=>m.lifecycle!=='recently_deleted').length;
 assert.equal(counted,phase==='deleted'?34:35);
 assert.equal(item.lifecycle,phase==='deleted'?'recently_deleted':'active');
 const media=readFileSync(path.join(mediaRoot,path.basename(m.photo.path)));
 assert.equal(media.length,m.photo.bytes);assert.equal(sha(media),m.photo.sha256);
 const reminder=db.prepare('SELECT id,title,memory_id FROM standalone_reminders_v1').all();
 assert.equal(reminder.length,1);assert.equal(reminder[0].id,'r_b1_reminder');assert.equal(reminder[0].memory_id,m.linkedMemoryId);
 let untouchedSame=null;
 if(baselinePath){
  const before=new DatabaseSync(baselinePath,{readOnly:true});
  try{
   const original=JSON.parse(before.prepare('SELECT payload FROM eng_state_v2 WHERE slot=1').get().payload);
   const unchanged=s=>({data:{...s.data,memories:s.data.memories.filter(m=>m.id!==item.id)},draft:s.draft,attempts:s.attempts});
   assert.deepEqual(unchanged(snap),unchanged(original));untouchedSame=true;
   const old=original.data.memories.find(m=>m.id===item.id);
   const stable=({lifecycle,updatedAt,deletedAt,deletedInstant,archivedAt,events,...rest})=>rest;
   assert.deepEqual(stable(old),stable(item));
  }finally{before.close();}
 }
 console.log(JSON.stringify({phase,counted,total:memories.length,eligibleCount:eligible.ids.length,allowanceDigestMatches:true,itemTitle:item.title,itemLifecycle:item.lifecycle,events:item.events?.map(e=>e.type),photoSha:m.photo.sha256,reminder,untouchedSame,draftTitle:snap.draft?.title??null},null,2));
}finally{db.close()}
