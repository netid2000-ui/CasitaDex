import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
// Permit an explicit simulator bundle for QA. A supplied path must exist.
const candidate=process.env.CASITADEX_IOS_QA_APP;
const app=candidate??'ios/build-sb38/Build/Products/Release-iphonesimulator/CasitaDexDev.app';
test(candidate ? 'selected simulator candidate embeds Photos and viewer code' : 'isolated simulator release embeds the updated Photos and viewer code',{skip: candidate===undefined && !existsSync(`${app}/main.jsbundle`) && 'Release artifact absent from this source-only worktree; native release build acceptance remains open'},()=>{
 const path=`${app}/main.jsbundle`;
 assert.ok(existsSync(path),'expected isolated SB38 release bundle');
 const source=readFileSync(path,'utf8');
 for(const marker of ['photoCountLabel','1 photo','Saved photo for','GestureHandlerRootView','Remove this photo','Previous photo','Next photo']) assert.ok(source.includes(marker),`missing ${marker}`);
 assert.ok(!source.includes('1 photos'),'legacy gallery label in embedded release bundle');
});
