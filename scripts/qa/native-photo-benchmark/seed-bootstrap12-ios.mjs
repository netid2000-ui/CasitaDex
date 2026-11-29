import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const [uid,root,nArg]=process.argv.slice(2),n=Number(nArg);
assert.equal(process.platform,'darwin');assert.match(execFileSync('hostname',{encoding:'utf8'}),/^FA-MAC-DEV-01/);
assert.ok([20,50,100].includes(n));
const bid='com.designsbyfa.casitadex.platformqa', sim=(...args)=>execFileSync('xcrun',['simctl',...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
const listed=Object.values(JSON.parse(sim('list','devices','-j')).devices).flat().find(d=>d.udid===uid);
assert.equal(listed?.name,'CD Native Photo Benchmark QA');assert.equal(listed.state,'Booted');
const app=sim('get_app_container',uid,bid,'app'),data=sim('get_app_container',uid,bid,'data');
const sha=b=>createHash('sha256').update(b).digest('hex');
const receipt=JSON.parse(fs.readFileSync(path.join(root,'candidate-identity.json'),'utf8'));
assert.equal(receipt.runtimeSourceSha,'c35f8ee90b1308d0f1fb48b0dcdc759c4a28e614');
assert.equal(sha(fs.readFileSync(path.join(app,'main.jsbundle'))),receipt.iosBundleSha);
assert.equal(sha(fs.readFileSync(path.join(app,'CasitaDexPlatformQA'))),receipt.iosExeSha);
assert.equal(execFileSync('/usr/libexec/PlistBuddy',['-c','Print CFBundleIdentifier',path.join(app,'Info.plist')],{encoding:'utf8'}).trim(),bid);
const fixture=path.join(root,'fixture-'+n),m=JSON.parse(fs.readFileSync(path.join(fixture,'manifest.json'))),out=path.join(root,'ios-'+n+'-'+Date.now());
fs.mkdirSync(out);assert.equal(m.memories,n);const dbname='casitadex-development-v1.db',docs=path.join(data,'Documents'),dbfile=path.join(docs,'SQLite',dbname),mediaRoot=path.join(docs,'casitadex-media-v2','media');
function stop(){try{sim('terminate',uid,bid)}catch(e){if(!String(e.stderr).includes('found nothing to terminate'))throw e;}}
function keep(p,dest){if(fs.existsSync(p))fs.renameSync(p,dest);}
function state(){const db=new DatabaseSync(dbfile,{readOnly:true});try{return JSON.parse(db.prepare('select payload from eng_state_v2 where slot=1').get().payload)}finally{db.close()}}
function audit(){const s=state();assert.equal(s.data.memories.length,n);assert.equal(s.data.media.media.length,m.photos);assert.equal(sha(JSON.stringify(s.data)),m.savedDataSha);for(const e of s.data.media.media){const b=fs.readFileSync(path.join(mediaRoot,path.basename(e.path)));assert.equal(b.length,e.bytes);assert.equal(sha(b),e.sha256);}return {memories:n,photos:m.photos,bytes:m.bytes,savedDataSha:m.savedDataSha,draft:s.draft?{id:s.draft.id,checkpoint:s.draft.checkpoint,title:s.draft.title}:null}}
function installDb(tag){stop();const dir=path.join(out,tag);fs.mkdirSync(dir);fs.mkdirSync(path.dirname(dbfile),{recursive:true});for(const suffix of ['','-wal','-shm'])keep(dbfile+suffix,path.join(dir,dbname+suffix));fs.copyFileSync(path.join(fixture,dbname),dbfile);assert.equal(sha(fs.readFileSync(dbfile)),m.dbSha);}
installDb('previous-db');
fs.mkdirSync(path.dirname(mediaRoot),{recursive:true});keep(mediaRoot,path.join(out,'previous-media'));fs.cpSync(path.join(fixture,'media'),mediaRoot,{recursive:true,errorOnExist:true});
keep(path.join(data,'Library','Caches','casitadex-thumbnails-v1'),path.join(out,'previous-thumbnails'));
const log=o=>{let row={at:new Date().toISOString(),platform:'ios-simulator',n,...o};fs.appendFileSync(path.join(out,'samples.jsonl'),JSON.stringify(row)+'\n');console.log(JSON.stringify(row))};
log({case:'fixture',status:'PASS',...audit(),uid,bid,bundleSha:sha(fs.readFileSync(path.join(app,'main.jsbundle')))});
