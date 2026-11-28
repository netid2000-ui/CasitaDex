import {beginFreshFind} from "../find-context";
import Constants from "expo-constants";
import {qaIllustrationBytes} from '../qa-illustration-bytes';
import React,{useCallback,useState} from 'react';
import {Alert,ScrollView} from 'react-native';
import {router,useFocusEffect} from 'expo-router';
import {getEngStore} from '../eng-runtime';
import {Button,Copy,useTheme} from '../ui';
import {FigmaHome} from '../figma-first/FigmaHome';
import type {EngSnapshot} from '../eng-types';
import type {HomeActionKind} from '../figma-first/HomeActionCard';
function FigmaNativeHome(){
 const [snapshot,setSnapshot]=useState<EngSnapshot|null>(null);
 const [error,setError]=useState('');
 const [loadAttempt,setLoadAttempt]=useState(0);
 const [loading,setLoading]=useState(true);
 const {colors}=useTheme();
 useFocusEffect(useCallback(()=>{
  let active=true;
  setLoading(true);setError('');
  void (async()=>{
   let store:Awaited<ReturnType<typeof getEngStore>>, loaded:EngSnapshot;
   try {store=await getEngStore();loaded=await store.load();}
   catch(error){console.warn('Home store load failed',loadAttempt,error);if(active){setSnapshot(null);setError('Saved memories could not be loaded. Try again before editing.');setLoading(false);}return;}
   if(active){setSnapshot(loaded);setError('');setLoading(false);}
   if(Constants.expoConfig?.extra?.parityQaSeed===true){
    try {
     if(!loaded.data.memories.some(m=>m.id.startsWith("sb26qa_"))){await store.seedSyntheticQa();loaded=await store.load();}
     const fixtures=[{id:"sb26qa_001",image:"home"},{id:"sb26qa_007",image:"find"},{id:"sb26qa_013",image:"backup"}];
     for(const item of fixtures){const m=loaded.data.memories.find(m=>m.id===item.id);if(m&&m.mediaIds.length===0){await store.addMemoryPhoto(item.id,qaIllustrationBytes(item.image));loaded=await store.load();}}
     if(active)setSnapshot(loaded);
    }catch(error){
     console.warn('Home QA fixture preparation failed',error);
     try {const refreshed=await store.load();if(active){setSnapshot(refreshed);setError('Test sample preparation incomplete. Saved memories loaded; retry to check samples.');}}
     catch(loadError){console.warn('Home store reload failed after QA preparation',loadError);if(active){setSnapshot(null);setError('Saved memories could not be loaded. Try again before editing.');setLoading(false);}}
    }
   }
  })();
  return ()=>{active=false;};
 },[loadAttempt]));
 const action=(kind:HomeActionKind)=>{
  if(loading||!snapshot){Alert.alert(loading?'Loading saved memories':'Memories not loaded',loading?'Please wait until your saved memories are loaded.':'Try loading saved memories before editing.');return;}
  if(kind==='reminder'){router.push('/reminders-manage?mode=new&origin=home');return;}
  const target=kind==='photo'?'/add?mode=photo':'/add';
  const draft=snapshot?.draft;
  if(!draft){router.push(target);return;}
  Alert.alert('Unfinished memory', 'A draft is saved on this device. Resume it, or discard it before starting a new memory. Saved memories will not be deleted.',[
   {text:'Cancel',style:'cancel'},
   {text:'Resume draft',onPress:()=>router.push('/add')},
   {text:'Discard draft and start new',style:'destructive',onPress:()=>{void getEngStore().then(async store=>{
    const fresh=await store.load();
    if(fresh.draft)await store.discard(fresh.draft.id,fresh.draft.checkpoint);
    setSnapshot(await store.load());
    router.push(target);
   }).catch(()=>setError('Could not discard the draft. No saved memories were changed.'));}}
  ]);
 };
 return <ScrollView contentContainerStyle={{flexGrow:1,backgroundColor:'transparent'}}>
  {loading?<Copy accessibilityLiveRegion='polite' kind='small' style={{paddingHorizontal:16}}>Loading saved memories…</Copy>:null}
  {error&&!loading?<><Copy accessibilityLiveRegion='polite' style={{padding:16,color:colors.ink}}>{error}</Copy><Button label='Retry loading memories' onPress={()=>{setLoading(true);setError('');setLoadAttempt(n=>n+1);}}/></>:null}

  <FigmaHome showFirstMemoryPrompt={!!snapshot && !error && !snapshot.draft && snapshot.data.memories.length===0 && Object.keys(snapshot.attempts).length===0} draftPending={!!snapshot?.draft} onAction={action} onSettings={()=>router.push("/more")} onFind={()=>router.push({pathname:"/answers",params:{lifecycle:"active",fresh:beginFreshFind()}})}/>

 </ScrollView>;
}
export default function Home(){return <FigmaNativeHome/>;}