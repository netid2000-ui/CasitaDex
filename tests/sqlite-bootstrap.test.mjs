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
test('eager collection initialization does not mark media verified or alter saved state',async()=>{
 const {setup,add,png}=await import('./eng-fixture.mjs');
 const {createEngStore}=await import('../src/eng-store.ts');
 const x=setup();
 try{
  const saved=await add(x.store),mem=saved.data.memories.at(-1);
  const s=await x.store.addMemoryPhoto(mem.id,png);
  const path=s.data.media.media[0].path;
  const rawBefore=x.raw.prepare('SELECT payload FROM eng_state_v2').get().payload;
  let migration=0,checked=[];
  const fresh=createEngStore(x.db,x.port,async()=>{migration++;throw Error('must not migrate existing state')},{startupStep:async(p,fn)=>{checked.push(p);return fn()}});
  await Promise.all([fresh.initialize(),fresh.initialize()]);
  assert.equal(checked.filter(p=>p==='collection-schema').length,1);assert.equal(migration,0);
  assert.equal(x.raw.prepare('SELECT payload FROM eng_state_v2').get().payload,rawBefore);
  x.files.set(path,Uint8Array.of(0));await assert.rejects(fresh.load(),/Media byte count mismatch/);
  assert.equal(x.raw.prepare('SELECT payload FROM eng_state_v2').get().payload,rawBefore);
  x.files.set(path,png);assert.deepEqual(await fresh.load(),s);
 }finally{x.close()}
});
test('open rejection has no cleanup or automatic retry; queue advances',async()=>{
 let opens=0,initializes=0;const events=[],reports=[],q=createSqliteBootstrapCoordinator(x=>reports.push(x));
 const bad=q.run('collection',async()=>{opens++;throw Error('synthetic open failure')},async()=>{initializes++});
 const next=q.run('reminders',async()=>fake('next',events,'wal'),async()=>true);
 await assert.rejects(bad,/synthetic open failure/);assert.equal(await next,true);
 assert.equal(opens,1);assert.equal(initializes,0);assert.deepEqual(reports.map(x=>x.phase),['open']);assert.equal(events.includes('next:close'),false);
});
test('warning-only stall never rejects, releases the FIFO, or retries a live operation',async()=>{
 const events=[],reports=[],q=createSqliteBootstrapCoordinator(e=>reports.push(e),5),gate=deferred(),entered=deferred();
 let opens=0;
 const first=q.run('collection',async()=>{opens++;return fake('a',events,'wal')},async(_db,step)=>step('collection-schema',async()=>{entered.resolve();await gate.promise;return 'first'}));
 await entered.promise;
 const second=q.run('reminders',async()=>{opens++;return fake('b',events,'wal')},async()=>42);
 await new Promise(r=>setTimeout(r,30));
 assert.equal(opens,1);assert.equal(reports.filter(x=>x.kind==='stall').length,1);
 assert.equal(reports[0].phase,'collection-schema');
 gate.resolve();assert.deepEqual(await Promise.all([first,second]),['first',42]);assert.equal(opens,2);
});
test('local diagnostic recorder keeps latest eight fixed events and coalesces delayed writes',async()=>{
 const {createSqliteDiagnosticRecorder,sqliteStartupDiagnosticKey}=await import('../src/sqlite-bootstrap.ts');
 const gate=deferred(),writes=[];let count=0;
 const rec=createSqliteDiagnosticRecorder(async(k,v)=>{assert.equal(k,sqliteStartupDiagnosticKey);writes.push(JSON.parse(v));if(++count===1)await gate.promise;});
 rec.record({owner:'collection',phase:'journal-read',kind:'sqlite'});
 await Promise.resolve();
 for(let i=0;i<12;i++)rec.record({owner:'reminders',phase:'reminder-schema',kind:'stall',elapsedMs:i});
 assert.equal(writes.length,1);gate.resolve();await rec.flush();
 assert.equal(writes.length,2);assert.equal(writes.at(-1).events.length,8);
 assert.equal(writes.at(-1).events.at(-1).elapsedMs,11);
 const fail=createSqliteDiagnosticRecorder(async()=>{throw Error('storage unavailable')});fail.record({owner:'collection',phase:'open',kind:'other'});await fail.flush();
});
test('diagnostic record is bounded to latest events of the process, not durable multi-launch history',async()=>{
 const {createSqliteDiagnosticRecorder}=await import('../src/sqlite-bootstrap.ts');let stored;
 const write=async(_key,value)=>{stored=JSON.parse(value)};
 const a=createSqliteDiagnosticRecorder(write),b=createSqliteDiagnosticRecorder(write);
 a.record({owner:'collection',phase:'open',kind:'other'});await a.flush();
 b.record({owner:'reminders',phase:'reminder-schema',kind:'sqlite'});await b.flush();
 assert.equal(stored.events.length,1);assert.equal(stored.events[0].owner,'reminders');
});
test('both native startup owners explicitly import one coordinator singleton',async()=>{
 const {readFileSync}=await import('node:fs');
 for(const name of ['eng-runtime.native.ts','standalone-reminders.native.ts']){
  const source=readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
  assert.match(source,/import \{ sqliteBootstrap \} from "\.\/sqlite-bootstrap-runtime\.native"/);
 }
 const native=readFileSync(new URL('../src/sqlite-bootstrap-runtime.native.ts',import.meta.url),'utf8');
 assert.equal((native.match(/export const sqliteBootstrap=createSqliteBootstrapCoordinator\(/g)||[]).length,1);
});
