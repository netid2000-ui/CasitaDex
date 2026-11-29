import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createSqliteBootstrapCoordinator} from '../src/sqlite-bootstrap.ts';
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve}};
function fake(name,events,mode='delete',fail){
 return {async execAsync(sql){events.push(name+':'+sql);if(fail==='timeout')throw Error('database is locked');},
 async getFirstAsync(sql){events.push(name+':'+sql);if(sql.includes('=WAL')){if(fail==='wal')return {journal_mode:'delete'};mode='wal';}return {journal_mode:mode};},
 async closeAsync(){events.push(name+':close');if(fail==='close')throw Error('private cleanup detail');}};
}
for(const first of ['collection','reminders'])test('startup queue holds schema completion in '+first+' first order',async()=>{
 const second=first==='collection'?'reminders':'collection',events=[],entered=deferred(),release=deferred(),queue=createSqliteBootstrapCoordinator();
 const a=queue.run(first,async()=>{events.push(first+':open');return fake(first,events)},async()=>{events.push(first+':schema-start');entered.resolve();await release.promise;events.push(first+':schema-done');return 'a'});
 await entered.promise;
 const b=queue.run(second,async()=>{events.push(second+':open');return fake(second,events,'wal')},async()=>{events.push(second+':schema-done');return 'b'});
 await Promise.resolve();assert.equal(events.includes(second+':open'),false);
 release.resolve();assert.deepEqual(await Promise.all([a,b]),['a','b']);
 assert.ok(events.indexOf(first+':schema-done')<events.indexOf(second+':open'));
 assert.equal(events.filter(x=>x.includes('journal_mode=WAL')).length,1);
 assert.equal(events[1],first+':PRAGMA busy_timeout=3000;');
 assert.equal(events.includes(first+':close'),false);
});
test('failed WAL transition rejects, closes, no retry, and next queued request succeeds',async()=>{
 const events=[],reports=[],q=createSqliteBootstrapCoordinator(x=>reports.push(x));
 let opens=0;
 const a=q.run('collection',async()=>{opens++;return fake('a',events,'delete','wal')},async()=>assert.fail('must not initialize'));
 const b=q.run('reminders',async()=>fake('b',events,'wal'),async()=>42);
 await assert.rejects(a,/WAL initialization did not complete/);assert.equal(await b,42);assert.equal(opens,1);
 assert.ok(events.includes('a:close'));assert.ok(reports.some(x=>x.phase==='journal-enable-wal'));
});
test('redacted diagnostic and original error survive close failure',async()=>{
 const reports=[],q=createSqliteBootstrapCoordinator(x=>reports.push(x)),events=[];
 const cause=Object.assign(Error('database is locked [private record contents]'),{code:'ERR_INTERNAL_SQLITE_ERROR'});
 await assert.rejects(q.run('collection',async()=>fake('x',events,'wal','close'),async(_db,step)=>step('collection-schema',async()=>{throw cause})),x=>x===cause);
 assert.ok(reports.some(x=>x.phase==='collection-schema'&&x.kind==='busy-or-locked'&&x.code==='ERR_INTERNAL_SQLITE_ERROR'));
 assert.ok(reports.some(x=>x.phase==='close-failed-open'));
 assert.doesNotMatch(JSON.stringify(reports),/private/);
 assert.equal(await q.run('reminders',async()=>fake('y',events,'wal'),async()=>true),true);
});
test('real synthetic SQLite two independent connections serialize journal and schema safely',async()=>{
 const folder=mkdtempSync(join(tmpdir(),'cd-bootstrap-'));const path=join(folder,'synthetic.sqlite'),q=createSqliteBootstrapCoordinator(),raw=[];
 function open(){const db=new DatabaseSync(path);raw.push(db);return {execAsync:async s=>db.exec(s),getFirstAsync:async s=>db.prepare(s).get()??null,closeAsync:async()=>db.close()}}
 try{
  await Promise.all([q.run('collection',async()=>open(),async(db,step)=>step('collection-schema',()=>db.execAsync('CREATE TABLE records(id INTEGER PRIMARY KEY); INSERT INTO records VALUES(1);'))),
  q.run('reminders',async()=>open(),async(db,step)=>step('reminder-schema',()=>db.execAsync('CREATE TABLE reminders(id INTEGER PRIMARY KEY); INSERT INTO reminders VALUES(2);')))]);
  assert.equal(raw[0].prepare('PRAGMA journal_mode').get().journal_mode,'wal');
  assert.equal(raw[1].prepare('SELECT count(*) AS n FROM records').get().n,1);
  assert.equal(raw[0].prepare('SELECT count(*) AS n FROM reminders').get().n,1);
 }finally{for(const db of raw)try{db.close()}catch{};rmSync(folder,{recursive:true,force:true});}
});
