import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const [dbPath,mediaRoot,manifestPath,previousPath]=process.argv.slice(2);
const sha=b=>createHash('sha256').update(b).digest('hex'),m=JSON.parse(readFileSync(manifestPath,'utf8'));
const db=new DatabaseSync(dbPath,{readOnly:true});
try {
 const primary=JSON.parse(db.prepare('SELECT payload FROM eng_state_v2 WHERE slot=1').get().payload);
 const previous=JSON.parse(db.prepare('SELECT payload FROM eng_recovery_v2 WHERE slot=1').get().payload);
 assert.equal(primary.data.memories.length,35);assert.equal(sha(JSON.stringify(primary.data)),m.dataSha);
 assert.equal(primary.data.media.media.length,1);
 const actual=readFileSync(path.join(mediaRoot,path.basename(m.photo.path)));assert.equal(actual.length,m.photo.bytes);assert.equal(sha(actual),m.photo.sha256);
 const reminders=db.prepare('SELECT id,title,memory_id FROM standalone_reminders_v1').all();
 assert.equal(reminders.length,1);assert.equal(reminders[0].id,'r_b1_reminder');assert.equal(reminders[0].memory_id,m.linkedMemoryId);
 const info={primaryCount:35,dataSha:m.dataSha,photoSha:m.photo.sha256,reminders,previousCount:previous.data.memories.length,previousDataSha:sha(JSON.stringify(previous.data)),draftTitle:primary.draft?.title??null};
 if(previousPath){const old=new DatabaseSync(previousPath,{readOnly:true});try{const before=JSON.parse(old.prepare('SELECT payload FROM eng_state_v2 WHERE slot=1').get().payload);info.previousMatches=sha(JSON.stringify(before.data))===info.previousDataSha;assert.ok(info.previousMatches)}finally{old.close()}}
 console.log(JSON.stringify(info,null,2));
}finally{db.close()}
