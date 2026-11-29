import fs from 'node:fs';import path from 'node:path';import {DatabaseSync} from 'node:sqlite';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const [dbfile,mediaRoot,manifest]=process.argv.slice(2);assert.equal(process.platform,'darwin');const m=JSON.parse(fs.readFileSync(manifest)),sha=b=>createHash('sha256').update(b).digest('hex');
const db=new DatabaseSync(dbfile,{readOnly:true});const s=JSON.parse(db.prepare('select payload from eng_state_v2 where slot=1').get().payload);db.close();
assert.equal(s.data.memories.length,m.memories);assert.equal(s.data.media.media.length,m.photos);assert.equal(sha(JSON.stringify(s.data)),m.savedDataSha);
for(const e of s.data.media.media){const b=fs.readFileSync(path.join(mediaRoot,path.basename(e.path)));assert.equal(b.length,e.bytes);assert.equal(sha(b),e.sha256)}
assert.notEqual(s.draft?.title,'Benchmark synthetic draft');
console.log(JSON.stringify({status:'PASS',memories:m.memories,photos:m.photos,bytes:m.bytes,savedDataSha:m.savedDataSha,syntheticDraftTitleAbsent:true,draft:s.draft?{id:s.draft.id,checkpoint:s.draft.checkpoint,title:s.draft.title}:null}));
