import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
import {portfolioBrand,portfolioSpacing} from '../src/portfolio-brand.ts';
import {homeDisplayAdaptiveLayout} from '../src/home-display-adaptive-layout.ts';
import {createHomeRefreshGate,sameHomeDraft} from '../src/home-refresh-gate.ts';
const source=readFileSync(new URL('../src/app/index.tsx',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}}).outputText;
const snap=(draft=null)=>({draft,data:{memories:[]},attempts:{}});
const settle=async()=>{for(let i=0;i<25;i++)await Promise.resolve();};
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return{promise,resolve,reject};}
function harness(platform="ios"){
 let cursor=0,focusEffect,cleanup;const slots=[],reads=[],routes=[],alerts=[],discards=[],timers=new Map();let timerId=0;
 const react={createElement:(type,props,...children)=>({type,props:{...props,children}}),useCallback:fn=>fn,useRef:v=>{const i=cursor++;return slots[i]??={current:v};},useState:v=>{const i=cursor++;if(!(i in slots))slots[i]=v;return[slots[i],n=>{slots[i]=typeof n==='function'?n(slots[i]):n;}];}};
 const store={load:()=>{const d=deferred();reads.push(d);return d.promise;},discard:async(...args)=>{discards.push(args);}};
 const modules={react,'react-native':{Alert:{alert:(...args)=>alerts.push(args)},Platform:{OS:platform},ScrollView:'ScrollView'},'expo-router':{router:{push:x=>routes.push(x)},useFocusEffect:fn=>{focusEffect=fn;}},
 'expo-constants':{expoConfig:{extra:{parityQaSeed:false}}},'../find-context':{beginFreshFind:()=>1},'../qa-illustration-bytes':{},'../eng-runtime':{getEngStore:async()=>store},'../ui':{Button:'Button',Copy:'Copy',useTheme:()=>({colors:{ink:'black'}})},'../figma-first/FigmaHome':{FigmaHome:'FigmaHome'},'../home-refresh-gate':{createHomeRefreshGate,sameHomeDraft}};
 const exports={};vm.runInNewContext(js,{exports,require:key=>{if(!(key in modules))throw Error('Unexpected dependency '+key);return modules[key];},console:{warn(){}},setTimeout:fn=>{const id=++timerId;timers.set(id,fn);return id;},clearTimeout:id=>timers.delete(id)});
 // Home default renders the nested component; execute it with the actual source hooks.
 function render(){cursor=0;const outer=exports.default();return outer.type(outer.props);}
 function nodes(n){return !n||typeof n!=='object'?[]:Array.isArray(n)?n.flatMap(nodes):[n,...nodes(n.props?.children)];}
 const home=()=>nodes(render()).find(n=>n.type==='FigmaHome').props;
 const hasText=text=>nodes(render()).some(n=>n.type==='Copy'&&n.props.children.includes(text));
 const retry=()=>nodes(render()).find(n=>n.type==='Button'&&['Retry loading memories','Retrying…'].includes(n.props.label))?.props;
 return {reads,routes,alerts,discards,home,hasText,retry,expireNavigation(){for(const fn of [...timers.values()])fn();},focus(){render();cleanup=focusEffect();},blur(){cleanup?.();},resolve(i,value){reads[i].resolve(value);},reject(i){reads[i].reject(Error('Synthetic read rejection'));}};
}
test('cold load is visible, later refocus is quiet, command uses fresh draft despite prior presentation',async()=>{
 const h=harness();h.focus();await settle();assert.equal(h.hasText('Loading saved memories…'),true);
 h.resolve(0,snap());await settle();assert.equal(h.hasText('Loading saved memories…'),false);
 h.blur();h.focus();await settle();assert.equal(h.hasText('Loading saved memories…'),false);
 h.home().onAction('memory');h.home().onAction('photo');await settle();assert.equal(h.reads.length,3);assert.equal(h.home().actionBusy,true);
 h.resolve(2,snap({id:'new',checkpoint:2}));await settle();assert.equal(h.alerts[0][0],'Unfinished memory');
 h.resolve(1,snap());await settle();assert.equal(h.home().draftPending,true);
 h.alerts[0][2][0].onPress();assert.equal(h.home().actionBusy,false);assert.deepEqual(h.routes,[]);
});
test('focus loss invalidates an outstanding command and confirmed discard never touches a changed draft',async()=>{
 const h=harness();h.focus();await settle();h.resolve(0,snap());await settle();
 h.home().onAction('photo');await settle();h.blur();h.resolve(1,snap());await settle();assert.deepEqual(h.routes,[]);
 h.focus();await settle();h.resolve(2,snap());await settle();
 h.home().onAction('memory');await settle();h.resolve(3,snap({id:'A',checkpoint:1}));await settle();
 h.alerts[0][2][2].onPress();await settle();h.resolve(4,snap({id:'B',checkpoint:1}));await settle();
 assert.deepEqual(h.discards,[]);assert.deepEqual(h.routes,[]);assert.equal(h.home().actionBusy,false);assert.ok(h.retry());
});
test('failed verification blocks each route and retry remains actionable; a fresh reminder read authorizes navigation',async()=>{
 const h=harness();h.focus();await settle();h.reject(0);await settle();assert.ok(h.retry());assert.equal(h.hasText('Loading saved memories…'),false);
 h.retry().onPress();await settle();assert.equal(h.hasText('Loading saved memories…'),true);
 h.resolve(1,snap());await settle();
 h.home().onAction('reminder');await settle();h.reject(2);await settle();assert.deepEqual(h.routes,[]);assert.equal(h.home().actionBusy,false);assert.ok(h.retry());
 h.home().onAction('reminder');await settle();h.resolve(3,snap({id:'A',checkpoint:1}));await settle();assert.deepEqual(h.routes,['/reminders-manage?mode=new&origin=home']);
});
test('confirmed discard passes exact identity, then rereads before navigating',async()=>{
 const h=harness();h.focus();await settle();h.resolve(0,snap());await settle();
 h.home().onAction('photo');await settle();h.resolve(1,snap({id:'A',checkpoint:4}));await settle();
 h.alerts[0][2][2].onPress();await settle();h.resolve(2,snap({id:'A',checkpoint:4}));await settle();
 assert.deepEqual(h.discards,[['A',4]]);
 h.resolve(3,snap());await settle();assert.deepEqual(h.routes,['/add?mode=photo']);
});
test('resume rechecks captured draft; dismiss releases lock; stale alert callbacks do nothing',async()=>{
 const h=harness();h.focus();await settle();h.resolve(0,snap());await settle();
 h.home().onAction('memory');await settle();h.resolve(1,snap({id:'A',checkpoint:1}));await settle();
 const old=h.alerts[0];old[3].onDismiss();assert.equal(h.home().actionBusy,false);
 h.home().onAction('memory');await settle();h.resolve(2,snap({id:'A',checkpoint:2}));await settle();
 old[2][2].onPress();await settle();assert.equal(h.reads.length,3);
 h.alerts[1][2][1].onPress();await settle();h.resolve(3,snap({id:'A',checkpoint:2}));await settle();
 assert.deepEqual(h.routes,['/add']);assert.deepEqual(h.discards,[]);
});
test('a cached presentation survives refocus read failure but cannot authorize a command',async()=>{
 const h=harness();h.focus();await settle();h.resolve(0,snap({id:'A',checkpoint:1}));await settle();
 h.blur();h.focus();await settle();h.reject(1);await settle();
 assert.equal(h.home().draftPending,true);assert.ok(h.retry());assert.equal(h.hasText('Loading saved memories…'),false);
 h.home().onAction('photo');await settle();h.reject(2);await settle();assert.deepEqual(h.routes,[]);assert.equal(h.home().actionBusy,false);
 h.home().onAction('photo');await settle();h.resolve(3,snap());await settle();assert.deepEqual(h.routes,['/add?mode=photo']);
});

test('navigation no-blur watchdog recovers a command lock and blur removes it',async()=>{
 const h=harness();h.focus();await settle();h.resolve(0,snap());await settle();
 h.home().onAction('memory');await settle();h.resolve(1,snap());await settle();
 assert.equal(h.home().actionBusy,true);h.expireNavigation();assert.equal(h.home().actionBusy,false);assert.equal(h.alerts.at(-1)[0],'Navigation not confirmed');
 h.home().onAction('photo');await settle();h.resolve(2,snap());await settle();h.blur();h.expireNavigation();
 assert.equal(h.home().actionBusy,false);
});
test('cached retry is explicit and single flight; Android positive button is Resume',async()=>{
 const h=harness('android');h.focus();await settle();h.resolve(0,snap());await settle();
 h.blur();h.focus();await settle();h.reject(1);await settle();
 h.retry().onPress();assert.equal(h.retry().label,'Retrying…');assert.equal(h.retry().disabled,true);
 h.home().onAction('memory');await settle();assert.equal(h.reads.length,3);
 h.resolve(2,snap());await settle();
 h.home().onAction('memory');await settle();h.resolve(3,snap({id:'A',checkpoint:1}));await settle();
 assert.deepEqual(Array.from(h.alerts[0][2],b=>b.text),['Cancel','Discard draft and start new','Resume draft']);
});

test('Find double tap pushes only once and navigation recovery allows retry',async()=>{
 const h=harness();h.focus();await settle();h.resolve(0,snap());await settle();
 h.home().onFind();h.home().onFind();assert.equal(h.routes.length,1);
 h.expireNavigation();assert.equal(h.home().actionBusy,false);
 h.home().onFind();assert.equal(h.routes.length,2);
});

test('interrupted explicit retry does not block fresh commands after refocus',async()=>{
 const h=harness();h.focus();await settle();h.resolve(0,snap());await settle();
 h.blur();h.focus();await settle();h.reject(1);await settle();h.retry().onPress();await settle();
 h.blur();h.focus();await settle();assert.equal(h.home().actionBusy,false);
 h.home().onAction('memory');await settle();h.resolve(4,snap());await settle();
 h.resolve(2,snap({id:'stale',checkpoint:1}));h.resolve(3,snap());await settle();
 assert.deepEqual(h.routes,['/add']);assert.equal(h.home().draftPending,false);
});
test('vanished draft cannot be resumed or discarded from old alert',async()=>{
 const h=harness();h.focus();await settle();h.resolve(0,snap());await settle();
 h.home().onAction('memory');await settle();h.resolve(1,snap({id:'A',checkpoint:1}));await settle();
 assert.deepEqual(Array.from(h.alerts[0][2],b=>b.text),['Cancel','Resume draft','Discard draft and start new']);
 h.alerts[0][2][1].onPress();await settle();h.resolve(2,snap());await settle();
 assert.deepEqual(h.routes,[]);assert.deepEqual(h.discards,[]);assert.equal(h.home().actionBusy,false);
});
test('actual FigmaHome commands expose disabled/busy state and remain layout-stable',()=>{
 const source=readFileSync(new URL('../src/figma-first/FigmaHome.tsx',import.meta.url),'utf8');
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}}).outputText;
 const exports={},react={createElement:(type,props,...children)=>({type,props:{...props,children}})};
 const colors={paper:'paper',white:'white',ink:'ink',muted:'muted',focus:'focus',accent:'accent',separator:'separator'};
 let fontScale=1;
 const modules={react,'react-native':{Image:'Image',Pressable:'Pressable',Text:'Text',View:'View',useWindowDimensions:()=>({fontScale})},'../home-display-adaptive-layout':{homeDisplayAdaptiveLayout},'../ui':{useTheme:()=>({colors}),Copy:'Copy'},'../state':{useData:()=>({large:false})},'../theme':{editorialFonts:{heading:'heading',body:'body'}},'../portfolio-brand':{portfolioBrand,portfolioSpacing}};
 vm.runInNewContext(js,{exports,require:key=>key.includes('home-botanical.png')?1:modules[key]});
 const nodes=n=>!n||typeof n!=='object'?[]:Array.isArray(n)?n.flatMap(nodes):[n,...nodes(n.props?.children)];
 function controls(busy){return nodes(exports.FigmaHome({actionBusy:busy,draftPending:false,onAction(){},onFind(){},onSettings(){}})).filter(n=>n.type==='Pressable').map(n=>({label:n.props.accessibilityLabel,disabled:n.props.disabled,state:n.props.accessibilityState,style:typeof n.props.style==='function'?n.props.style({pressed:false}):n.props.style}));}
 const textOrder=()=>nodes(exports.FigmaHome({actionBusy:false,draftPending:false,onAction(){},onFind(){},onSettings(){}})).flatMap(n=>n.type==='Text'?n.props.children.filter(x=>typeof x==='string'):[]);
 const normal=textOrder(); assert.equal(normal.filter(x=>x===portfolioBrand.casitaDex.slogan).length,1); assert.ok(normal.indexOf(portfolioBrand.casitaDex.slogan)<normal.indexOf('Find a memory')); assert.ok(normal.indexOf('Find a memory')<normal.indexOf('Search Memories'));
 fontScale=3.12; const max=textOrder(); assert.equal(max.filter(x=>x===portfolioBrand.casitaDex.slogan).length,1); assert.ok(max.indexOf('Find a memory')<max.indexOf('Search Memories')); assert.ok(max.indexOf('Search Memories')<max.indexOf(portfolioBrand.casitaDex.slogan)); fontScale=1;
 const idle=controls(false),busy=controls(true);assert.equal(idle.length,4);assert.equal(busy.length,4);
 for(let i=0;i<busy.length;i++){assert.equal(busy[i].label,idle[i].label);assert.equal(busy[i].disabled,true);assert.equal(busy[i].state.disabled,true);assert.equal(busy[i].style.opacity,0.55);assert.equal(idle[i].disabled,false);assert.equal(idle[i].style.opacity,1);assert.equal(busy[i].style.minHeight,idle[i].style.minHeight);if(i>0)assert.equal(busy[i].state.busy,true);}
});
