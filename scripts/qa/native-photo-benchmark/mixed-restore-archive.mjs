import {readFileSync,writeFileSync,statSync,openSync,closeSync,writeSync,readSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {validateEngSnapshot} from '../../../src/eng-store.ts';
import {writeEngStreamV4,openEngStreamCompatible} from '../../../src/eng-stream-v4.ts';
const [dir,archive]=process.argv.slice(2);
assert.equal(process.platform,'darwin');
const s=validateEngSnapshot(JSON.parse(readFileSync(join(dir,'snapshot-input.json'),'utf8')));
const sha=b=>createHash('sha256').update(b).digest('hex'),hash=async b=>sha(b);
const media=s.data.media.media;assert.equal(s.data.memories.length,20);assert.equal(media.length,32);assert.equal(media.filter(x=>x.mime==='image/jpeg').length,16);
const db=new DatabaseSync(join(dir,'casitadex-development-v1.db'));db.exec('CREATE TABLE eng_state_v2(slot INTEGER PRIMARY KEY CHECK(slot=1),payload TEXT NOT NULL); CREATE TABLE eng_control_v2(key TEXT PRIMARY KEY,value TEXT NOT NULL);');db.prepare('INSERT INTO eng_state_v2 VALUES(1,?)').run(JSON.stringify(s));db.exec("INSERT INTO eng_control_v2 VALUES('initialized','3')");db.close();
const m={memories:20,photoMemories:16,photos:32,bytes:media.reduce((a,x)=>a+x.bytes,0),savedDataSha:sha(JSON.stringify(s.data)),dbSha:sha(readFileSync(join(dir,'casitadex-development-v1.db'))),dimensions:JSON.parse(readFileSync(join(dir,'dimensions.json'))),media};
writeFileSync(join(dir,'manifest.json'),JSON.stringify(m,null,2),{flag:'wx'});
let fd=openSync(archive,'wx');try{await writeEngStreamV4(s,{version:1,rows:[]},async p=>readFileSync(join(dir,p)),hash,{write:async b=>{assert.equal(writeSync(fd,b),b.length)}})}finally{closeSync(fd)}
fd=openSync(archive,'r');try{const opened=await openEngStreamCompatible({size:statSync(archive).size,read:async(at,n)=>{const b=Buffer.alloc(n);assert.equal(readSync(fd,b,0,n,at),n);return b}},hash);assert.deepEqual(opened.snapshot.data,s.data);for(const entry of media)assert.equal(sha(await opened.read(entry.path)),entry.sha256);console.log(JSON.stringify({archiveBytes:statSync(archive).size,memories:20,photos:32,jpeg:16,png:16,photoBytes:m.bytes,savedDataSha:m.savedDataSha,archiveSha:sha(readFileSync(archive))}));}finally{closeSync(fd)}
