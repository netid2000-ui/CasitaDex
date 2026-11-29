import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { crc32, deflateSync } from 'node:zlib';
import { DatabaseSync } from 'node:sqlite';
import { empty } from '../../../src/model.ts';
import { legacyEngSnapshot, validateEngSnapshot } from '../../../src/eng-store.ts';
const [out,nArg]=process.argv.slice(2),n=Number(nArg);
if(process.platform!=='darwin'||!out||![20,50,100].includes(n))throw Error('Mac only: fixture.mjs NEW_DIRECTORY 20|50|100');
mkdirSync(out);mkdirSync(join(out,'media'));
const hash=b=>createHash('sha256').update(b).digest('hex');
function chunk(type,data){const t=Buffer.from(type),l=Buffer.alloc(4),c=Buffer.alloc(4);l.writeUInt32BE(data.length);c.writeUInt32BE(crc32(Buffer.concat([t,data])));return Buffer.concat([l,t,data,c]);}
function photo(seed,w,h){
 let state=seed; const raw=Buffer.alloc((w*3+1)*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  state=(Math.imul(state,1664525)+1013904223)>>>0;
  const noise=(state>>>27)-16, i=y*(w*3+1)+1+x*3;
  raw[i]=(x/8+y/12+seed*17+noise)&255;raw[i+1]=(x/10+y/5+seed*3+noise)&255;raw[i+2]=(x/5+y/9+seed*11+noise)&255;
 }
 const ih=Buffer.alloc(13);ih.writeUInt32BE(w);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=2;
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('IDAT',deflateSync(raw,{level:1})),chunk('IEND',Buffer.alloc(0))]);
}
const data=empty(),media=[],dimensions=[];
for(let i=1;i<=n;i++){
 const number=String(i).padStart(3,'0'),id='bench_'+number;
 data.cards.push({id,spaceId:'home',title:'Benchmark item '+number,answer:'Synthetic household description '+number,location:'QA Room '+(i%5),notes:'Synthetic only',context:'Maintain',confidence:'Unknown',source:'QA',history:[]});
 if(i%5===0)continue;
 for(let j=1;j<=2;j++){
  const pid='bench_'+n+'_'+number+'_'+j,w=j===1?1600:1280,h=j===1?1200:960,b=photo(n*1000+i*2+j,w,h);
  if(b.length>10_000_000)throw Error('Image exceeds app limit');
  writeFileSync(join(out,'media',pid+'.png'),b,{flag:'wx'});media.push({id:pid,cardId:id,path:'media/'+pid+'.png',mime:'image/png',bytes:b.length,sha256:hash(b)});dimensions.push({id:pid,width:w,height:h});
 }
}
const s=validateEngSnapshot(legacyEngSnapshot(JSON.stringify(data),{version:2,media}));
if(s.data.memories.length!==n||s.data.media.media.length!==n*1.6||new Set(media.map(x=>x.sha256)).size!==media.length)throw Error('Fixture count/hash mismatch');
for(const e of media){const b=readFileSync(join(out,e.path));if(b.length!==e.bytes||hash(b)!==e.sha256)throw Error('Read-back mismatch');}
const db=new DatabaseSync(join(out,'casitadex-development-v1.db'));db.exec('CREATE TABLE eng_state_v2(slot INTEGER PRIMARY KEY CHECK(slot=1),payload TEXT NOT NULL); CREATE TABLE eng_control_v2(key TEXT PRIMARY KEY,value TEXT NOT NULL);');db.prepare('INSERT INTO eng_state_v2 VALUES(1,?)').run(JSON.stringify(s));db.exec("INSERT INTO eng_control_v2 VALUES('initialized','3')");db.close();
writeFileSync(join(out,'manifest.json'),JSON.stringify({memories:n,photoMemories:n*.8,photos:media.length,bytes:media.reduce((a,e)=>a+e.bytes,0),savedDataSha:hash(JSON.stringify(s.data)),dbSha:hash(readFileSync(join(out,'casitadex-development-v1.db'))),dimensions,media},null,2));
console.log(JSON.stringify({n,photos:media.length,bytes:media.reduce((a,e)=>a+e.bytes,0)}));
