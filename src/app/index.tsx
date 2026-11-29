import {beginFreshFind} from "../find-context";
import Constants from "expo-constants";
import {qaIllustrationBytes} from '../qa-illustration-bytes';
import React,{useCallback,useRef,useState} from 'react';
import {Alert,Platform,ScrollView} from 'react-native';
import {router,useFocusEffect} from 'expo-router';
import {getEngStore} from '../eng-runtime';
import {Button,Copy,useTheme} from '../ui';
import {FigmaHome} from '../figma-first/FigmaHome';
import type {EngSnapshot} from '../eng-types';
import type {HomeActionKind} from '../figma-first/HomeActionCard';
import {createHomeRefreshGate,sameHomeDraft,type HomeRead,type HomeCommand} from '../home-refresh-gate';

function FigmaNativeHome(){
 const [snapshot,setSnapshot]=useState<EngSnapshot|null>(null);
 const [error,setError]=useState('');
 const loadAttempt=useRef(0);
 const focusedOwner=useRef<number|null>(null);
 const [loading,setLoading]=useState(true);
 const [actionBusy,setActionBusy]=useState(false);
 const [retrying,setRetrying]=useState(false);
 const retryLock=useRef(false);
 const navigationTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const verified=useRef<EngSnapshot|null>(null);
 const gate=useRef(createHomeRefreshGate());
 const {colors}=useTheme();
 const clearNavigationTimer=useCallback(()=>{if(navigationTimer.current!==null){clearTimeout(navigationTimer.current);navigationTimer.current=null;}},[]);
 const publish=useCallback((read:HomeRead,loaded:EngSnapshot,message='')=>{
  if(!gate.current.isCurrentRead(read))return;
  verified.current=loaded;setSnapshot(loaded);setError(message);setLoading(false);retryLock.current=false;setRetrying(false);
 },[]);
 const publishFailure=useCallback((read:HomeRead,message:string)=>{
  if(!gate.current.isCurrentRead(read))return;
  // The last verified snapshot is presentation only; commands never use it for authority.
  setError(message);setLoading(false);retryLock.current=false;setRetrying(false);
 },[]);
 const refresh=useCallback((owner:number)=>{
  if(!gate.current.isFocused(owner))return;
  const read=gate.current.beginRead(owner),attempt=++loadAttempt.current;
  setLoading(verified.current===null);
  void (async()=>{
   let store:Awaited<ReturnType<typeof getEngStore>>,loaded:EngSnapshot;
   try {store=await getEngStore();loaded=await store.load();}
   catch(error){console.warn('Home store load failed',attempt,error);publishFailure(read,'Saved memories could not be loaded. Try again before editing.');return;}
   publish(read,loaded);
   if(Constants.expoConfig?.extra?.parityQaSeed===true&&gate.current.isCurrentRead(read)){
    try {
     if(!loaded.data.memories.some(m=>m.id.startsWith("sb26qa_"))){await store.seedSyntheticQa();loaded=await store.load();}
     const fixtures=[{id:"sb26qa_001",image:"home"},{id:"sb26qa_007",image:"find"},{id:"sb26qa_013",image:"backup"}];
     for(const item of fixtures){if(!gate.current.isCurrentRead(read))return;const m=loaded.data.memories.find(m=>m.id===item.id);if(m&&m.mediaIds.length===0){await store.addMemoryPhoto(item.id,qaIllustrationBytes(item.image));loaded=await store.load();}}
     publish(read,loaded);
    }catch(error){
     console.warn('Home QA fixture preparation failed',error);
     try {const refreshed=await store.load();publish(read,refreshed,'Test sample preparation incomplete. Saved memories loaded; retry to check samples.');}
     catch(loadError){console.warn('Home store reload failed after QA preparation',loadError);publishFailure(read,'Saved memories could not be loaded. Try again before editing.');}
    }
   }
  })();
 },[publish,publishFailure]);
 useFocusEffect(useCallback(()=>{
  const owner=gate.current.enter();focusedOwner.current=owner;setActionBusy(false);refresh(owner);
  return ()=>{
   gate.current.leave(owner);focusedOwner.current=null;clearNavigationTimer();retryLock.current=false;setRetrying(false);setActionBusy(false);
  };
 },[refresh,clearNavigationTimer]));
 const finish=(owner:HomeCommand)=>{if(gate.current.finishCommand(owner)){clearNavigationTimer();setActionBusy(false);}};
 const navigate=(owner:HomeCommand,target:Parameters<typeof router.push>[0])=>{
  if(!gate.current.ownsCommand(owner))return;
  // A successful push normally blurs Home. Recover rather than lock the screen indefinitely if it does not.
  clearNavigationTimer();navigationTimer.current=setTimeout(()=>{
   if(gate.current.ownsCommand(owner)){finish(owner);Alert.alert('Navigation not confirmed','Please try again if the screen did not open.');}
  },5000);
  try{router.push(target);}catch{finish(owner);Alert.alert('Could not open screen','Please try again.');}
 };
 const action=(kind:HomeActionKind)=>{
  if(retryLock.current)return;
  const owner=gate.current.beginCommand();if(!owner)return;
  setActionBusy(true);
  const read=gate.current.beginRead(owner.focus);
  const fail=(message:string)=>{if(gate.current.ownsCommand(owner)){publishFailure(read,message);finish(owner);}};
  const target=kind==='photo'?'/add?mode=photo':'/add';
  void (async()=>{
   try{
    const store=await getEngStore(),fresh=await store.load();
    if(!gate.current.ownsCommand(owner))return;
    publish(read,fresh);
    if(kind==='reminder'){navigate(owner,'/reminders-manage?mode=new&origin=home');return;}
    const draft=fresh.draft;
    if(!draft){navigate(owner,target);return;}
    // Capture the exact draft the owner is asked to resume or discard.
    const expected={id:draft.id,checkpoint:draft.checkpoint};
    let choiceMade=false;
    const choose=(discard:boolean)=>{
     if(choiceMade||!gate.current.ownsCommand(owner))return;
     choiceMade=true;
     const confirmationRead=gate.current.beginRead(owner.focus);
     void (async()=>{
      try{
       const current=await store.load();
       if(!gate.current.ownsCommand(owner))return;
       publish(confirmationRead,current);
       if(!sameHomeDraft(expected,current.draft)){
        publishFailure(confirmationRead,'The unfinished memory changed. Review it again before continuing.');finish(owner);return;
       }
       if(!discard){navigate(owner,'/add');return;}
       // The store checks id and checkpoint atomically; never discard a newly encountered draft.
       await store.discard(expected.id,expected.checkpoint);
       if(!gate.current.ownsCommand(owner))return;
       const after=await store.load();
       if(!gate.current.ownsCommand(owner))return;
       publish(confirmationRead,after);
       if(after.draft){publishFailure(confirmationRead,'Another unfinished memory is present. Review it before continuing.');finish(owner);return;}
       navigate(owner,target);
      }catch(error){
       console.warn('Home draft confirmation failed',error);
       if(gate.current.ownsCommand(owner)){publishFailure(confirmationRead,discard?'Could not verify draft discard. Review your saved draft before continuing.':'Could not verify the unfinished memory. Try again.');finish(owner);}
      }
     })();
    };
    const cancel=()=>{if(!choiceMade){choiceMade=true;finish(owner);}};
    const cancelButton={text:'Cancel',style:'cancel' as const,onPress:cancel};
    const resumeButton={text:'Resume draft',onPress:()=>choose(false)};
    const discardButton={text:'Discard draft and start new',style:'destructive' as const,onPress:()=>choose(true)};
    // On Android the last of three buttons is positive; make Resume the positive action.
    Alert.alert('Unfinished memory','A draft is saved on this device. Resume it, or discard it before starting a new memory. Saved memories will not be deleted.',
     Platform.OS==='android'?[cancelButton,discardButton,resumeButton]:[cancelButton,resumeButton,discardButton],{cancelable:true,onDismiss:cancel});
   }catch(error){console.warn('Home command verification failed',error);fail('Saved memories could not be verified. Try again before editing.');}
  })();
 };
 return <ScrollView contentContainerStyle={{flexGrow:1,backgroundColor:'transparent'}}>
  {loading?<Copy accessibilityLiveRegion='polite' kind='small' style={{paddingHorizontal:16}}>Loading saved memories…</Copy>:null}
  {error&&!loading?<><Copy accessibilityLiveRegion='polite' style={{padding:16,color:colors.ink}}>{error}</Copy><Button label={retrying?'Retrying…':'Retry loading memories'} disabled={actionBusy||retrying} onPress={()=>{const owner=focusedOwner.current;if(owner===null||!gate.current.isFocused(owner)||gate.current.hasCommand()||retryLock.current)return;retryLock.current=true;setRetrying(true);refresh(owner);}}/></>:null}
  <FigmaHome showFirstMemoryPrompt={!!snapshot&&!error&&!snapshot.draft&&snapshot.data.memories.length===0&&Object.keys(snapshot.attempts).length===0} draftPending={!!snapshot?.draft} actionBusy={actionBusy||retrying} onAction={action} onSettings={()=>router.push("/more")} onFind={()=>{if(retryLock.current)return;const owner=gate.current.beginCommand();if(!owner)return;setActionBusy(true);try{navigate(owner,{pathname:"/answers",params:{lifecycle:"active",fresh:beginFreshFind()}});}catch{setError("Could not open Find. Please try again.");finish(owner);}}}/>
 </ScrollView>;
}
export default function Home(){return <FigmaNativeHome/>;}
