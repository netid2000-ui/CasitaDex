import {RECOVERED_RESTORE_COPY,REPLACE_ALLOWANCE_COPY} from "./recovered-memory-allowance";
import {MaterialPreferencePanel} from './platform/material-preference-panel';
import {PhotoSourceButton} from "./photo-source-button";
import {TaxonomyPicker} from "./taxonomy-picker";
import {LocationPicker} from "./location-picker";
import {LabelManagement} from "./label-management";
import {useStatusAnnouncement} from "./use-status-announcement";
import { reminderPickerDisplay } from "./reminder-picker-layout";
import { reminderEditorAdaptiveLayout } from "./reminder-editor-adaptive-layout";
import {ReminderAccessibilityAction} from "./reminder-accessibility-action";
import {ReminderValueControl} from "./reminder-value-control";
import {MemoryEditorIcon} from "./memory-editor-controls";
import {MemoryEditOptionalField,referenceHint} from "./memory-edit-optional-field";
import {PhotoStoragePanel} from "./photo-storage-panel";
import {BackupReviewReceipt} from "./backup-review-receipt";
import {plusEntitlements,plusFeatureEnforcementEnabled,memoryLimitEnforcementEnabled,requirePlusBackup} from './plus-entitlement-runtime';
import {countedMemories,FREE_MEMORY_LIMIT,archiveRecoveryKind} from './plus-memory-limit';
import {orderedMemoryPhotos} from './photo-order';
import {savedReminderDestination} from "./reminder-save-destination";
import {reminderWallClockAdjustment} from "./reminder-alert-plan";
import type { RepeatSchedule } from "./reminder-recurrence";
import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import React, { useCallback, useEffect, useRef, useState, useMemo, useSyncExternalStore } from "react";
import { Platform, Clipboard, Alert, AppState, BackHandler, Keyboard, Image, Modal, Pressable, ScrollView, Share, View, useWindowDimensions } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Button, Copy, Field, Page, useTheme } from "./ui";
import { useData } from "./state";
import { getEngStore, chooseEngPhoto, engPhotoUri, writeEngBackup, lastVerifiedEngBackup, listRetainedEngBackups, shareRetainedEngBackup, deleteRetainedEngBackup, pickEngBackup, shareEngPhotos, writeEngText, type EngStore, type EngBackup } from "./eng-runtime";
import { newEngDraft, type RecoveryReview } from "./eng-store";
import { listStandaloneReminders,saveStandaloneReminder,completeStandaloneReminder,deleteStandaloneReminder,requestStandaloneReminderAlerts,type StandaloneReminder } from "./standalone-reminders";
import type { EngDraft, EngSnapshot } from "./eng-types";
import type { MemoryV2 } from "./sb20-contract";
import { localDay, eventText, sharePreview, type ShareField } from "./eng-domain";
import { defaultFilter, findMemories, searchIndex, homeMemories, type FindFilter } from "./eng-find";
import { textBackupPreview, createTextBackup } from "./eng-text-backup";
import { duplicateCandidates } from "./eng-duplicates";
import { registerEditGuard } from "./eng-navigation";
import { BrandLogo, BrandArt } from "./brand";
import { HomeAction } from "./home-action";
import { EditorialIntro } from "./editorial-intro";
import { confidences } from "./model";
const day=localDay;
function message(e:unknown){const text=e instanceof Error?e.message:"Operation failed. Your last confirmed save is kept.";return text.startsWith("SB20 compatibility:")?"Check the name, answer or photo, source and dates before saving. Your last confirmed save is kept.":text;}
function useEng(){
  const [snapshot,setSnapshot]=useState<EngSnapshot|null>(null),[status,setStatus]=useState(""),[busy,setBusy]=useState(false);
  const lock=useRef(false),alive=useRef(true);
  useEffect(()=>()=>{alive.current=false;},[]);
  const refresh=useCallback(async()=>{
    try{const next=await(await getEngStore()).load();if(alive.current)setSnapshot(next);}
    catch(e){if(alive.current)setStatus(message(e));}
  },[]);
  useFocusEffect(useCallback(()=>{alive.current=true;void refresh();},[refresh]));
  async function run(task:(store:EngStore)=>Promise<unknown>,success="Saved on this device."){
    if(lock.current)return false;lock.current=true;setBusy(true);setStatus("");
    try{await task(await getEngStore());await refresh();if(alive.current&&success)setStatus(success);return true;}
    catch(e){if(alive.current)setStatus(message(e));return false;}
    finally{lock.current=false;if(alive.current)setBusy(false);}
  }
  return {snapshot,setSnapshot,status,setStatus,busy,run,refresh};
}
function Status({text}:{text:string}){useStatusAnnouncement(text);return text ? <Copy kind="small" accessibilityLiveRegion="polite">{text}</Copy> : null;}
function MemoryLink({memory,data}:{memory:MemoryV2;data?:EngSnapshot["data"]}){
  const {s}=useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={`Open ${memory.title}: ${memory.answer||"Photo memory"}`}
    onPress={()=>{Keyboard.dismiss();router.push({pathname:"/card",params:{id:memory.id}});}} style={s.panel}>
    {data?<><Copy kind="answer">{memory.answer||"Photo memory"}</Copy><Copy style={{fontWeight:"700"}}>{memory.title}</Copy>{!memory.answer&&data.media.media.find(p=>p.cardId===memory.id)?<Image source={{uri:engPhotoUri(data.media.media.find(p=>p.cardId===memory.id)!.path)}} accessibilityLabel={`Photo for ${memory.title}`} resizeMode="contain" style={{width:"100%",height:160}} />:null}<Copy kind="small">{data.spaces.find(x=>x.id===memory.spaceId)?.name??"Unassigned"}{memory.categoryIds.length?" · "+memory.categoryIds.map(id=>data.categories.find(x=>x.id===id)?.name).join(", "):""} · {memory.confidence}</Copy></>:<><Copy style={{fontWeight:"700"}}>{memory.title}</Copy><Copy>{memory.answer||"Photo memory"}</Copy></>}

  </Pressable>;
}

let findCache={query:"",filter:defaultFilter(),page:0,y:0,expanded:false};
let sessionSearch: {query:string;filter:FindFilter}|null=null;
export function EngHome(){
 const e=useEng(),{s}=useTheme(),[confirmDelete,setConfirmDelete]=useState(false);
 const home=e.snapshot?homeMemories(e.snapshot.data,day()):null;
 const [homeReminders,setHomeReminders]=useState<StandaloneReminder[]>([]);
 useFocusEffect(useCallback(()=>{let active=true;void listStandaloneReminders().then(items=>{if(active)setHomeReminders(items.filter(r=>!r.completed).sort((a,b)=>(a.dueDate+a.dueTime).localeCompare(b.dueDate+b.dueTime)).slice(0,3));}).catch(()=>{if(active)setHomeReminders([]);});return()=>{active=false;};},[]));
 const draft=e.snapshot?.draft;

 function commands(items:{label:string;action:()=>void;disabled?:boolean}[]){return <View style={{flexDirection:"row",gap:10}}>{items.map(item=><View key={item.label} style={{flex:1}}><Button label={item.label} disabled={item.disabled||e.busy} onPress={item.action} /></View>)}</View>;}
 return <Page independent title="" hideHeading>
 
 <EditorialIntro eyebrow="Your personal reference" title="The details that matter." description="A calmer place to keep useful things." />
 {draft?<View style={s.panel}>
   <Copy kind="answer">Unfinished Memory (Draft)</Copy>
   <Copy style={{fontWeight:"700"}}>{draft.title.trim()||"Untitled memory"}</Copy>
   <Copy kind="small">{draft.photos.length} attached photos. Your unfinished information is saved on this device.</Copy>
   {commands([{label:"Resume Draft",action:()=>router.push("/add")},{label:"Delete Draft",action:()=>setConfirmDelete(true)}])}
   {confirmDelete?<View style={{gap:8}}>
     <Copy>Delete this unfinished memory, its text and {draft.photos.length} draft photos? Saved memories and their photos will not be deleted.</Copy>
     {commands([{label:"Cancel",action:()=>setConfirmDelete(false)},{label:"Delete Draft and Photos",action:()=>void e.run(async store=>{await store.discard(draft.id,draft.checkpoint);setConfirmDelete(false);},"Draft deleted. Saved memories were kept.")}])}
   </View>:null}
 </View>:null}
 <View style={{gap:12}}>
 <HomeAction primary title="Add Memory" detail="Capture a useful detail" icon="Memories" disabled={!!draft||!e.snapshot} onPress={()=>router.push("/add")} />
 <HomeAction title="Add Photo Memory" detail="Start with an image" icon="Photos" disabled={!!draft||!e.snapshot} onPress={()=>router.push("/add?mode=photo")} />
 <HomeAction title="Add Reminder" detail="Remember the next step" icon="Reminders" onPress={()=>router.push("/reminders-manage?mode=new&origin=home")} />
 </View> {(homeReminders.length>0||!!home?.due.length)?<Copy kind="section" accessibilityRole="header">Upcoming reminders</Copy>:null}
 {homeReminders.length||home?.due.length?<>{homeReminders.map(r=><View key={r.id} style={s.panel}><Copy style={{fontWeight:"700"}}>{r.title}</Copy><Copy kind="small">{r.dueDate} at {r.dueTime}</Copy></View>)}{home?.due.slice(0,Math.max(0,3-homeReminders.length)).map(m=><MemoryLink key={m.id} memory={m} />)}<Button label="View all reminders" onPress={()=>router.push("/reminders")} /></>:null}
 <Status text={e.status} />
 </Page>;
}
export function EngPhotos(){
 const e=useEng(),{s}=useTheme(),[selected,setSelected]=useState<string|null>(null);
 const memories=e.snapshot?.data.memories.filter(m=>m.mediaIds.length>0&&m.lifecycle!=="recently_deleted")??[];
 const m=memories.find(x=>x.id===selected);
 return <Page independent title="Photos" hideHeading>
 <Copy>Select a saved memory to review, add, replace, or remove its photos. Existing photos are preserved until you confirm a change.</Copy>
 
 {!m?<>{memories.length===0?<Copy>No saved memories with photos yet.</Copy>:<View style={{ flexDirection:"row",flexWrap:"wrap",gap:12,justifyContent:"space-between" }}>{memories.map(x=>{
 const first=e.snapshot?.data.media.media.find(p=>p.cardId===x.id);
 return <Pressable key={x.id} accessibilityRole="button" accessibilityLabel={`Open ${x.title} photo memory`}
 onPress={()=>setSelected(x.id)} style={{width:"47%",minWidth:135,flexGrow:1,backgroundColor:s.panel.backgroundColor,borderWidth:1,borderColor:"#B9C4B9",borderRadius:17,padding:9,gap:9,minHeight:180}}>
  {first?<Image source={{uri:engPhotoUri(first.path)}} resizeMode="cover" accessibilityLabel={`Photo for ${x.title}`} style={{width:"100%",height:130,borderRadius:8,backgroundColor:"#E4EBE4"}}/>:<View style={{width:"100%",height:130,borderRadius:8,backgroundColor:"#E4EBE4",alignItems:"center",justifyContent:"center"}}><Copy>Photo</Copy></View>}
  <Copy style={{fontWeight:"700",fontSize:15}}>{x.title}</Copy><Copy kind="small">{x.mediaIds.length} {x.mediaIds.length===1?"photo":"photos"}</Copy>
 </Pressable>;
 })}</View>}</>:<>
 <Button label="Back to photo memories" onPress={()=>setSelected(null)} />
 <Copy kind="section">{m.title}</Copy>
 {(e.snapshot?orderedMemoryPhotos(e.snapshot.data,m.id):[]).map((p,i)=><View key={p.id} style={s.panel}>
 <Image source={{uri:engPhotoUri(p.path)}} resizeMode="contain" accessibilityLabel={"Saved photo "+(i+1)} style={{width:"100%",height:220}} />
 <Button label={"View photo "+(i+1)} onPress={()=>router.push({pathname:"/photo-viewer",params:{path:p.path,label:"Photo "+(i+1)+" of "+m.title,memoryId:m.id,photoId:p.id}})} />
 <Button label={"Replace photo "+(i+1)} disabled={e.busy} onPress={()=>void e.run(async store=>{const bytes=await chooseEngPhoto(false);if(bytes)await store.replaceMemoryPhoto(m.id,p.id,bytes);},"Photo replacement saved. Previous snapshot retained.")} />
 <Button label={"Remove photo "+(i+1)} disabled={e.busy} onPress={()=>Alert.alert("Remove saved photo?","Remove this photo from the memory? Previous full save remains recoverable.",[{text:"Cancel",style:"cancel"},{text:"Remove photo",style:"destructive",onPress:()=>void e.run(store=>store.removeMemoryPhoto(m.id,p.id))}])} />
 </View>)}
 <Button label="Add Photo" disabled={e.busy||m.mediaIds.length>=5} onPress={()=>void e.run(async store=>{const bytes=await chooseEngPhoto(false);if(bytes)await store.addMemoryPhoto(m.id,bytes);},"Photo added to saved memory.")} />
 </>}
 <Status text={e.status} />
 </Page>;
}
 const defaultFutureTime=()=>{const at=new Date(Date.now()+10*60*1000);return `${String(at.getHours()).padStart(2,"0")}:${String(at.getMinutes()).padStart(2,"0")}`;};
export function EngReminders(){
 const {width,fontScale}=useWindowDimensions();
 const {large}=useData();
 const inlineDatePicker=reminderPickerDisplay("date",width,fontScale,large)==="inline";
 const adaptiveLayout=reminderEditorAdaptiveLayout(width,fontScale,large);
 const {s,colors,dark}=useTheme(),params=useLocalSearchParams<{mode?:string;id?:string;memoryId?:string;origin?:string}>();
 const [items,setItems]=useState<StandaloneReminder[]>([]),[expandedReminder,setExpandedReminder]=useState<string|null>(null),[editing,setEditing]=useState<string|null>(params.mode==="new"?"new":null);
 const reminderBaseline=useRef<{title:string;notes:string;dueDate:string;dueTime:string;repeat:RepeatSchedule}|null>(null);
 const [title,setTitle]=useState(""),[notes,setNotes]=useState(""),[dueDate,setDueDate]=useState(day()),[dueTime,setDueTime]=useState(defaultFutureTime),[repeat,setRepeat]=useState<RepeatSchedule>("once"),[iosPicker,setIosPicker]=useState<"date"|"time"|null>(null),[moreReminderOptions,setMoreReminderOptions]=useState(false),[status,setStatus]=useState(""),[busy,setBusy]=useState(false);
 if(params.mode==="new"&&!params.memoryId&&!reminderBaseline.current)reminderBaseline.current={title,notes,dueDate,dueTime,repeat};
 useEffect(()=>{if(params.mode!=="new"||!params.memoryId)return;let alive=true;void getEngStore().then(store=>store.load()).then(snapshot=>{const memory=snapshot.data.memories.find(m=>m.id===params.memoryId&&m.lifecycle==="active");if(!alive||!memory)return;setEditing("new");setTitle(`Review ${memory.title}`.slice(0,200));setNotes((memory.answer||memory.location||"").slice(0,4000));setDueDate(memory.due&&memory.due>day()?memory.due:day());const initialTime=defaultFutureTime();setDueTime(initialTime);reminderBaseline.current={title:`Review ${memory.title}`.slice(0,200),notes:(memory.answer||memory.location||"").slice(0,4000),dueDate:memory.due&&memory.due>day()?memory.due:day(),dueTime:initialTime,repeat:"once"};setMoreReminderOptions(false);}).catch(()=>{if(alive)setStatus("Unable to load memory for reminder.");});return()=>{alive=false;};},[params.mode,params.memoryId]);
 const refresh=useCallback(async()=>{try{setItems(await listStandaloneReminders());}catch(e){setStatus(message(e));}},[]);
 useFocusEffect(useCallback(()=>{void refresh();},[refresh]));
 useEffect(()=>{if(!params.id)return;let active=true;void listStandaloneReminders().then(rows=>{const match=rows.find(r=>r.id===params.id);if(active&&match)edit(match);}).catch(()=>{if(active)setStatus("Unable to load the selected reminder.");});return()=>{active=false;};},[params.id]);
 function choosePicker(mode:"date"|"time"){
  const parts=dueDate.split("-").map(Number),clock=dueTime.split(":").map(Number);
  const current=new Date(parts[0],parts[1]-1,parts[2],clock[0],clock[1]);
  if(Platform.OS==="android"){
   DateTimePickerAndroid.open({value:current,mode,is24Hour:false,positiveButton:{textColor:colors.ink},negativeButton:{textColor:colors.ink},onChange:(event,selected)=>{
    if(event.type!=="set"||!selected)return;
    if(mode==="date")setDueDate([selected.getFullYear(),String(selected.getMonth()+1).padStart(2,"0"),String(selected.getDate()).padStart(2,"0")].join("-"));
    else setDueTime([String(selected.getHours()).padStart(2,"0"),String(selected.getMinutes()).padStart(2,"0")].join(":"));
   }});
  }else setIosPicker(mode);
 }
 const returnToLinkedMemory=()=>{if(!params.memoryId)return;const go=()=>router.replace({pathname:"/card",params:{id:params.memoryId}});if(editing!==null&&reminderDirty){Alert.alert("Leave reminder editor?","Your unsaved reminder changes will be lost. The saved memory will not be changed.",[{text:"Keep editing",style:"cancel"},{text:"Return to memory",style:"destructive",onPress:go}]);}else go();};
 const reminderDirty=editing!==null&&!!reminderBaseline.current&&(title!==reminderBaseline.current.title||notes!==reminderBaseline.current.notes||dueDate!==reminderBaseline.current.dueDate||dueTime!==reminderBaseline.current.dueTime||repeat!==reminderBaseline.current.repeat);
  const leaveReminder=useCallback(()=>{const go=()=>router.replace(savedReminderDestination(undefined,params.origin));if(!reminderDirty){go();return;}Alert.alert("Discard reminder changes?","Your unsaved reminder changes will be lost.",[{text:"Keep editing",style:"cancel"},{text:"Discard changes",style:"destructive",onPress:go}]);},[reminderDirty,params.origin]);
  useEffect(()=>{if(editing===null)return;const h=BackHandler.addEventListener("hardwareBackPress",()=>{leaveReminder();return true;});return()=>h.remove();},[editing,leaveReminder]);
  function edit(r?:StandaloneReminder){const initial={title:r?.title??"",notes:r?.notes??"",dueDate:r?.dueDate??day(),dueTime:r?.dueTime??defaultFutureTime(),repeat:r?.repeat??"once" as RepeatSchedule};reminderBaseline.current=initial;setEditing(r?.id??"new");setTitle(initial.title);setNotes(initial.notes);setDueDate(initial.dueDate);setDueTime(initial.dueTime);setRepeat(initial.repeat);setMoreReminderOptions(!!r&&(!!r.notes||r.repeat!=="once"));setStatus("");}
 function saveReminderWithDuplicateCheck(){
  const memoryId=params.memoryId??items.find(r=>r.id===editing)?.memoryId??null;
  const save=()=>void act(()=>saveStandaloneReminder({id:editing==="new"?undefined:editing??undefined,title,notes,memoryId,dueDate,dueTime,repeat}),"Reminder saved on this device.");
  const duplicate=items.find(r=>r.id!==editing&&!r.completed&&r.dueDate===dueDate&&r.dueTime===dueTime&&r.repeat===repeat&&(memoryId?r.memoryId===memoryId:r.memoryId==null&&r.title.trim().toLocaleLowerCase()===title.trim().toLocaleLowerCase()));
  if(duplicate){Alert.alert("Similar reminder already scheduled","A reminder for the same item at this date and time already exists. Keep both reminders?",[{text:"Review reminder",style:"cancel"},{text:"Keep both",onPress:save}]);return;}
  save();
 }
 async function act(task:()=>Promise<unknown>,success:string){if(busy)return;setBusy(true);try{const result=await task();await refresh();setEditing(null);setStatus(typeof result==="string"?result:success);if(editing!==null)router.replace(savedReminderDestination(params.memoryId,params.origin));}catch(e){setStatus(message(e));}finally{setBusy(false);}}
 return <Page independent title="Reminders" hideHeading stickyActions={editing!==null?<View style={{maxWidth:720,width:"100%",alignSelf:"center"}}>  <View style={{flexDirection:"row",gap:10,alignItems:"center",justifyContent:"space-between",flexWrap:adaptiveLayout.stackActions?"wrap":"nowrap"}}>
   <View style={adaptiveLayout.stackActions?{maxWidth:"100%",flexShrink:1}:undefined}>{fontScale>=1.8?<ReminderAccessibilityAction label="Cancel" displayLabel="Cancel" onPress={leaveReminder}/>:<Button compact editorial icon={<MemoryEditorIcon name="cancel"/>} variant="quiet" label="Cancel" onPress={leaveReminder}/>}</View>
   <View style={adaptiveLayout.stackActions?{maxWidth:"100%",flexShrink:1}:undefined}>{fontScale>=1.8?<ReminderAccessibilityAction primary label="Save Reminder" displayLabel="Save" disabled={busy||!title.trim()} onPress={saveReminderWithDuplicateCheck}/>:<Button compact editorial primary icon={<MemoryEditorIcon name="save"/>} label="Save Reminder" displayLabel="Save" disabled={busy||!title.trim()} onPress={saveReminderWithDuplicateCheck}/>}</View>
  </View></View>:undefined}>
 {params.memoryId?<Button compact label="‹ Return to Memory Details" onPress={returnToLinkedMemory}/>:null}
 {editing===null?<><Copy>Reminders are saved locally. Device alerts need permission and a future due time; delivery can vary with device settings. If daylight saving skips a scheduled local time, the alert moves forward by the gap. A repeated time uses the earlier occurrence.</Copy><Button label="Enable device reminder alerts" onPress={()=>void act(()=>requestStandaloneReminderAlerts(),"Device alerts checked.")}/></>:null}
 {editing!==null?<View style={{gap:12}}>
  <Copy kind="title" accessibilityRole="header" style={adaptiveLayout.headingFontSize===undefined?undefined:{fontSize:adaptiveLayout.headingFontSize,lineHeight:adaptiveLayout.headingLineHeight}}>{editing==="new"?"Add Reminder":"Edit Reminder"}</Copy>
  <View><Field editorial iosTextView={plusFeatureEnforcementEnabled} nativeEditing={plusFeatureEnforcementEnabled} label="Reminder title (Required)" value={title} onChangeText={setTitle} maxLength={200}/></View>
  <View style={{gap:16}}>

   <View style={{gap:16}}><ReminderValueControl kind="date" label={dueDate} value={new Date(dueDate+"T12:00:00").toLocaleDateString(undefined,{month:"long",day:"numeric",year:"numeric"})} onPress={()=>choosePicker("date")}/><ReminderValueControl kind="time" label={new Date(`2000-01-01T${dueTime}:00`).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit",hour12:true})} value={new Date(`2000-01-01T${dueTime}:00`).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit",hour12:true})} onPress={()=>choosePicker("time")}/></View>
  </View>
  <Copy kind="small">Daylight saving: skipped times move forward by the clock change; repeated times use the earlier occurrence.</Copy>
  {reminderWallClockAdjustment(dueDate,dueTime)?<Copy style={{color:colors.ink,fontWeight:"700"}}>{reminderWallClockAdjustment(dueDate,dueTime)}</Copy>:null}
  {new Date(`${dueDate}T${dueTime}:00`).getTime()<=Date.now()?<Copy style={{color:colors.ink,fontWeight:"700"}}>This time has already passed. Choose a future date and time to receive an alert.</Copy>:null}
  <Button editorial variant="quiet" trailing={<Copy>{moreReminderOptions?"⌃":"⌄"}</Copy>} displayLabel="More options" label={moreReminderOptions?"Hide options ▴":"More options ▾"} onPress={()=>setMoreReminderOptions(!moreReminderOptions)}/>
  {moreReminderOptions?<><View style={{gap:8}}><Copy style={{color:colors.ink,fontWeight:"700"}}>Repeat</Copy><View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>{(["once","daily","weekly","monthly","yearly"] as RepeatSchedule[]).map(option=><Button key={option} compact editorial label={option==="once"?"Once":option[0].toUpperCase()+option.slice(1)} selected={repeat===option} onPress={()=>setRepeat(option)}/>)}</View></View><Field editorial iosTextView={plusFeatureEnforcementEnabled} label="Notes" value={notes} onChangeText={setNotes} multiline maxLength={4000}/></>:null}
  <Modal visible={iosPicker!==null} transparent animationType="fade" onRequestClose={()=>setIosPicker(null)}>
   <View style={{flex:1,justifyContent:"center",padding:20,backgroundColor:"rgba(0,0,0,0.48)"}}>
    <View style={{backgroundColor:colors.white,borderRadius:20,padding:18,gap:12}}>
     <Copy style={{fontWeight:"700",fontSize:20,color:colors.ink}}>{iosPicker==="date"?"Choose a date":"Choose a time"}</Copy>
     {iosPicker?<DateTimePicker themeVariant={dark?"dark":"light"} textColor={dark?"#FFFFFF":"#172F27"} value={new Date(dueDate+"T"+dueTime+":00")} mode={iosPicker} display={iosPicker==="date"&&inlineDatePicker?"inline":"spinner"} style={{alignSelf:"stretch",height:iosPicker==="date"&&inlineDatePicker?340:216}} onChange={(_,selected)=>{if(!selected)return;if(iosPicker==="date")setDueDate([selected.getFullYear(),String(selected.getMonth()+1).padStart(2,"0"),String(selected.getDate()).padStart(2,"0")].join("-"));else setDueTime([String(selected.getHours()).padStart(2,"0"),String(selected.getMinutes()).padStart(2,"0")].join(":"));}}/>:null}
     <Button editorial primary label="Done" onPress={()=>setIosPicker(null)}/>
    </View>
   </View>
  </Modal>

 </View>:<Button primary label="Create Reminder" onPress={()=>edit()}/>}
 {editing===null&&params.mode!=="new"&&!params.id?items.map(r=><View key={r.id} style={s.panel}>
  <Copy style={{fontWeight:"700"}}>{r.title}</Copy><Copy>{r.dueDate} at {r.dueTime} · {r.repeat}{r.completed?" · Completed":""}</Copy>
  {r.notes?<Copy kind="small">{r.notes}</Copy>:null}
  {r.memoryId?<Button compact label="View Linked Memory" onPress={()=>router.push({pathname:"/card",params:{id:r.memoryId!}})}/>:null}
  <Button variant="quiet" label={expandedReminder===r.id?"Close actions":"Manage reminder"} onPress={()=>setExpandedReminder(old=>old===r.id?null:r.id)}/>
  {expandedReminder===r.id?<>  <Button editorial variant="quiet" label="Edit ›" disabled={busy} onPress={()=>edit(r)}/>
  <Button label={r.completed?"Mark Incomplete":"Mark Complete"} disabled={busy} onPress={()=>void act(()=>completeStandaloneReminder(r.id,!r.completed),"Reminder updated.")}/>
  <Button label="Delete Reminder" disabled={busy} onPress={()=>Alert.alert("Delete reminder?","This standalone reminder will be permanently deleted. Saved memories are not affected.",[{text:"Cancel",style:"cancel"},{text:"Delete",style:"destructive",onPress:()=>void act(()=>deleteStandaloneReminder(r.id),"Reminder deleted.")}])}/> </>:null}
 </View>):null}
 <Status text={status}/></Page>;
}
export function EngMemories(){
 const e=useEng();
 const [category,setCategory]=useState<string>("all"),[limit,setLimit]=useState(50);
 const data=e.snapshot?.data;
 const memories=(data?.memories??[]).filter(m=>m.lifecycle==="active"&&(category==="all"||m.categoryIds.includes(category))).sort((a,b)=>(b.updatedAt??b.createdAt??"").localeCompare(a.updatedAt??a.createdAt??""));
 return <Page independent hideHeading title="Memories">
  
  
  <Copy>Browse and manage what you have saved on this device.</Copy>
  <Button label="Add Memory" onPress={()=>router.push("/add")} />
  <Button variant="quiet" label="Add 90 fictional QA sample memories" disabled={e.busy} onPress={()=>Alert.alert("Add 90 sample memories?","Adds clearly labeled fictional household records and 15 categories on this Development device. Existing memories, draft, and photos are preserved. This action is idempotent; sample records are not real facts.",[{text:"Cancel",style:"cancel"},{text:"Add samples",onPress:()=>void e.run(store=>store.seedSyntheticQa(),"90 fictional sample memories added. Existing draft preserved.")}])} />
  <Copy kind="section">Browse by category</Copy>
  <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{flexDirection:"row",gap:8,paddingBottom:4}}>
   <Button compact label="All categories" selected={category==="all"} onPress={()=>{setCategory("all");setLimit(50);}} />
   {data?.categories.map(c=><Button compact key={c.id} label={c.name} selected={category===c.id} onPress={()=>{setCategory(c.id);setLimit(50);}} />)}
  </ScrollView>
  {memories.length===0?<Copy>No saved memories in this category yet.</Copy>:memories.slice(0,limit).map(m=><MemoryLink key={m.id} memory={m} data={data!} />)}
  {memories.length>limit?<Button label={`Show more (${memories.length-limit} remaining)`} onPress={()=>setLimit(n=>n+50)} />:null}
  <Button label="Find a specific answer" onPress={()=>router.push("/answers")} />
  <Button label="Settings, backup and recovery" onPress={()=>router.push("/more")} />
  <Status text={e.status} />
 </Page>;
}export function EngFind(){
 const e=useEng(),{s}=useTheme();const [query,setQuery]=useState(findCache.query),[f,setF]=useState<FindFilter>(findCache.filter),[page,setPage]=useState(findCache.page),[filters,setFilters]=useState(findCache.expanded),[selecting,setSelecting]=useState(false),[selected,setSelected]=useState<string[]>([]);
 const [returnScroll,setReturnScroll]=useState(()=>({key:0,y:findCache.y})),focused=useRef(false);
 useFocusEffect(useCallback(()=>{const y=findCache.y;focused.current=true;setReturnScroll(old=>({key:old.key+1,y}));return()=>{focused.current=false;};},[]));
 const index=useMemo(()=>e.snapshot?searchIndex(e.snapshot.data):[],[e.snapshot]);
 const records=useMemo(()=>findMemories(index,query,f,day()),[index,query,f]);
 useEffect(()=>{findCache={...findCache,query,filter:f,page,expanded:filters};},[query,f,page,filters]);
 const [pinned,setPinned]=useState(sessionSearch);
 function pinSearch(){const saved={query,filter:{...f,categories:[...f.categories]}};sessionSearch=saved;setPinned(saved);}
 function applySearch(){if(!pinned||!e.snapshot)return;const data=e.snapshot.data;const filter=pinned.filter;
  if((filter.space!==null&&filter.space!=="all"&&!data.spaces.some(x=>x.id===filter.space))||filter.categories.some(id=>!data.categories.some(x=>x.id===id))){Alert.alert("Saved filter is unavailable","A space or category changed. Pin the current search again.");return;}
  setQuery(pinned.query);setF({...filter,categories:[...filter.categories]});setPage(0);setSelected([]);setSelecting(false);
 }
 function filter(patch:Partial<FindFilter>){setF(old=>({...old,...patch}));setPage(0);setSelected([]);}
 function bulk(state:MemoryV2["lifecycle"]){const ids=[...selected],revision=e.snapshot!.revision;Alert.alert(`Change ${ids.length} selected memories?`,`Move to ${state==="active"?"Active":state==="archived"?"Archive":"Recently Deleted"}. Photos stay attached. Previous full save remains recoverable.`,[{text:"Cancel",style:"cancel"},{text:"Confirm",onPress:()=>void e.run(async store=>{await store.bulkLifecycle(ids,state,revision);setSelected([]);setSelecting(false);})}]);}
 const hasFilters=f.space!=="all"||f.categories.length>0||f.uncategorized||f.confidence!=="all"||f.reminder!=="all"||f.attachment!=="all";
 const currentPage=Math.min(page,Math.max(0,Math.ceil(records.length/50)-1));
 return <Page key={returnScroll.key} independent hideHeading title="Find an answer" restoreScrollY={returnScroll.y} restoreReady={!!e.snapshot} onScrollY={y=>{if(focused.current)findCache.y=y;}}>
 
 <Button compact variant="quiet" label="‹ Back to Home" onPress={()=>router.navigate("/")} />
 
 <Field label="Search your memories" value={query} onChangeText={q=>{setQuery(q);setPage(0);}} />
 <Copy kind="small">Pinned search · available until the app closes.</Copy>
 <View style={s.row}><Button compact label={pinned?"Replace pinned search":"Pin current search"} disabled={!e.snapshot||selecting} onPress={pinSearch} />
 {pinned?<><Button compact label="Apply pinned search" disabled={!e.snapshot||selecting} onPress={applySearch} /><Button compact variant="quiet" label="Remove pinned search" onPress={()=>{sessionSearch=null;setPinned(null);}} /></>:null}</View>
 <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{flexDirection:"row",gap:8,paddingBottom:4}}>{(["active","archived","recently_deleted"] as const).map(value=><Button compact key={value} label={value==="active"?"Active":value==="archived"?"Archived":"Recently Deleted"} selected={f.lifecycle===value} onPress={()=>filter({lifecycle:value,reminder:"all"})} />)}</ScrollView>
 <View style={{gap:6}}><Copy kind="small" style={{fontWeight:"600"}}>Space</Copy><ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{flexDirection:"row",gap:8,paddingBottom:4}}><Button compact label="All spaces" selected={f.space==="all"} onPress={()=>filter({space:"all"})} /><Button compact label="Unassigned" selected={f.space===null} onPress={()=>filter({space:null})} />{e.snapshot?.data.spaces.map(x=><Button compact key={x.id} label={x.name} selected={f.space===x.id} onPress={()=>filter({space:x.id})} />)}</ScrollView></View>
 <View style={{gap:6}}><Copy kind="small" style={{fontWeight:"600"}}>Categories (any selected)</Copy><ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{flexDirection:"row",gap:8,paddingBottom:4}}><Button compact label="All categories" selected={!f.categories.length&&!f.uncategorized} onPress={()=>filter({categories:[],uncategorized:false})} /><Button compact label="Uncategorized" selected={f.uncategorized} onPress={()=>filter({categories:[],uncategorized:true})} />{e.snapshot?.data.categories.map(x=><Button compact key={x.id} label={x.name} selected={f.categories.includes(x.id)} onPress={()=>filter({uncategorized:false,categories:f.categories.includes(x.id)?f.categories.filter(id=>id!==x.id):[...f.categories,x.id]})} />)}</ScrollView></View>
 <Button compact label={filters?"Hide more filters":"More filters"} onPress={()=>setFilters(!filters)} />{filters?<>
 <Copy>Verification</Copy><View style={s.row}>{["all",...confidences].map(value=><Button compact key={value} label={value==="all"?"Any verification":value} selected={f.confidence===value} onPress={()=>filter({confidence:value})} />)}</View>
 <Copy>Reminders (active memories)</Copy><View style={s.row}>{["all","due","overdue","today","future","none"].map(value=><Button compact key={value} label={value==="all"?"Any reminder":value} selected={f.reminder===value} onPress={()=>filter({reminder:value})} />)}</View>
 <Copy>Attachments</Copy><View style={s.row}>{["all","photos","text"].map(value=><Button compact key={value} label={value==="all"?"Any attachment":value==="text"?"Without photos":"With photos"} selected={f.attachment===value} onPress={()=>filter({attachment:value})} />)}</View>
 </>:null}
 {hasFilters?<View style={s.row}>{f.space!=="all"?<Button compact label="Remove Space filter" onPress={()=>filter({space:"all"})} />:null}{f.uncategorized?<Button compact label="Remove Uncategorized filter" onPress={()=>filter({uncategorized:false})} />:null}{f.categories.map(id=><Button compact key={id} label={`Remove ${e.snapshot?.data.categories.find(c=>c.id===id)?.name??"Category"} filter`} onPress={()=>filter({categories:f.categories.filter(c=>c!==id)})} />)}{(["confidence","reminder","attachment"] as const).filter(key=>f[key]!=="all").map(key=><Button compact key={key} label={`Remove ${f[key]} filter`} onPress={()=>filter({[key]:"all"})} />)}</View>:null}
 {hasFilters?<Copy kind="small">{f.lifecycle==="active"?"Active memories":f.lifecycle==="archived"?"Archived memories":"Recently Deleted memories"} · Filters applied</Copy>:null}
 {hasFilters?<Button compact variant="quiet" label="Clear filters" onPress={()=>{setF({...defaultFilter(),lifecycle:f.lifecycle});setPage(0);}} />:null}
 <View style={[s.row,{alignItems:"center",justifyContent:"space-between"}]}><Copy kind="small">{records.length} {records.length===1?"memory":"memories"}</Copy><Button compact label={selecting?"Cancel selection":"Select memories"} onPress={()=>{setSelecting(!selecting);setSelected([]);}} /></View>{selecting?<><Copy>{selected.length} selected</Copy>{(["active","archived","recently_deleted"] as const).filter(state=>state!==f.lifecycle).map(state=><Button compact key={state} label={state==="active"?"Restore selected":state==="archived"?"Archive selected":"Delete selected"} disabled={e.busy||!selected.length} onPress={()=>bulk(state)} />)}</>:null}{records.slice(currentPage*50,(currentPage+1)*50).map(m=><View key={m.id}>{selecting?<Button compact label={`Select ${m.title}`} disabled={e.busy} selected={selected.includes(m.id)} onPress={()=>setSelected(old=>old.includes(m.id)?old.filter(id=>id!==m.id):[...old,m.id])} />:null}<MemoryLink memory={m} data={e.snapshot!.data} /></View>)}
 {e.snapshot&&!records.length?<><BrandArt name="find" size={120} /><Copy>No memories match. Try fewer words or clear filters.</Copy></>:null}
 {records.length>50?<View style={s.row}><Copy>Page {currentPage+1} of {Math.ceil(records.length/50)}</Copy><Button compact label="Previous 50 results" disabled={!currentPage} onPress={()=>setPage(currentPage-1)} /><Button compact label="Next 50 results" disabled={(currentPage+1)*50>=records.length} onPress={()=>setPage(currentPage+1)} /></View>:null}
 {f.lifecycle==="recently_deleted"?<Copy>Deleted memories and photos remain recoverable. Free plan: they do not count toward your limit. {RECOVERED_RESTORE_COPY}</Copy>:null}<Status text={e.status} />
 </Page>;
}

export function EngAdd(){
  const {width:editorWidth,fontScale:editorFontScale}=useWindowDimensions();
  const stackEditorActions=editorFontScale>=1.7||editorWidth<320;
  const ownership=useSyncExternalStore(plusEntitlements.subscribe,plusEntitlements.getSnapshot,plusEntitlements.getSnapshot);
  const params=useLocalSearchParams<{mode?:string;origin?:string}>();const addReturn=params.origin==="photos"?"/photos":"/";const photoFirst=params.mode==="photo";
  const e=useEng(),{s,colors}=useTheme();const {setStatus}=e;const [form,setForm]=useState<EngDraft|null>(null),[mode,setMode]=useState<"loading"|"edit">("loading");
  const [duplicate,setDuplicate]=useState<EngDraft|null>(null);
  
  const [discard,setDiscard]=useState(false);
  const [showDraftActions,setShowDraftActions]=useState(false);
  const [showMemoryDetails,setShowMemoryDetails]=useState(false);
  const current=useRef<EngDraft|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null),initialized=useRef(false),done=useRef(false),blocked=useRef(false);
  const [working,setWorking]=useState(false);const alive=useRef(true);
  const write=useCallback(async(d:EngDraft)=>{
    await(await getEngStore()).checkpoint(d);
    if(alive.current&&current.current?.checkpoint===d.checkpoint)setStatus("Draft saved on this device.");
  },[setStatus]);
  const flush=useCallback(async()=>{if(timer.current)clearTimeout(timer.current);timer.current=null;if(current.current&&!done.current)await write(current.current);},[write]);
  useEffect(()=>{
    if(e.snapshot&&!initialized.current){initialized.current=true;current.current=e.snapshot.draft;setForm(e.snapshot.draft);setMode("edit");}
  },[e.snapshot]);
  useFocusEffect(useCallback(()=>{let active=true;void getEngStore().then(store=>store.load()).then(snapshot=>{if(!active||!initialized.current||!snapshot.draft||!current.current||snapshot.draft.id!==current.current.id)return;if(snapshot.draft.checkpoint>current.current.checkpoint){setDuplicate(null);current.current=snapshot.draft;setForm(snapshot.draft);}}).catch(()=>{});return()=>{active=false;};},[]));
  useEffect(()=>{
    alive.current=true;
    const listener=AppState.addEventListener("change",state=>{if(state!=="active")void flush().catch(e=>{if(alive.current)eSet(message(e));});});
    function eSet(text:string){setStatus(text);}
    return()=>{alive.current=false;listener.remove();void flush().catch(()=>undefined);};
  },[flush,setStatus]);
  function update(d:EngDraft){setDuplicate(null);current.current=d;setForm(d);}
  function change(patch:Partial<Pick<EngDraft,"title"|"answer"|"location"|"spaceId"|"categoryIds"|"notes"|"source"|"due">>){
    if(blocked.current||done.current||mode!=="edit")return;
    const old=current.current??newEngDraft(),next={...old,...patch,checkpoint:old.checkpoint+1};update(next);
    setStatus("Draft has changes to save.");if(timer.current)clearTimeout(timer.current);
    timer.current=setTimeout(()=>{timer.current=null;void write(next).catch(error=>setStatus(message(error)));},400);
  }
  async function action(task:(store:EngStore)=>Promise<void>,allowSaved=false){
    if(blocked.current)return;blocked.current=true;setWorking(true);
    try{try{await flush();}catch(error){if(!allowSaved||message(error)!=="Draft was already saved")throw error;}await task(await getEngStore());await e.refresh();}
    catch(error){setStatus(message(error));}
    finally{blocked.current=false;if(alive.current)setWorking(false);}
  }
  async function photo(camera:boolean|"files"){
    const starting=current.current;
    await action(async store=>{
      const bytes=await chooseEngPhoto(camera);
      if(!alive.current||done.current)return;
      if(!bytes){setStatus(starting?"Photo selection canceled. Your draft is kept.":"Photo selection canceled.");return;}
      if(current.current!==starting){setStatus("Draft changed. Choose the photo again.");return;}
      const draft=starting??newEngDraft();
      const next=await store.addPhoto(draft.id,bytes,starting?undefined:draft,draft.checkpoint);
      if(alive.current){update(next.draft!);setStatus("Photo saved with your draft.");}
    });
  }
  async function save(reviewed?:EngDraft){
    const draft=current.current;
    if(reviewed && reviewed!==draft){setDuplicate(null);setStatus("Draft changed. Review it and tap Save again.");return;}
    if(!reviewed&&draft?.title.trim()&&e.snapshot&&duplicateCandidates(draft,e.snapshot).length>0){
      setDuplicate(draft);setStatus("A similar saved memory or matching photo exists. Review it before saving another.");return;
    }
    const reviewedIds=reviewed&&e.snapshot?duplicateCandidates(reviewed,e.snapshot).map(m=>m.id).sort():[];
    await action(async store=>{
      if(reviewed){
        const latest=await store.load();
        const ids=duplicateCandidates(reviewed,latest).map(m=>m.id).sort();
        if(!latest.draft||latest.draft.id!==reviewed.id||latest.draft.checkpoint!==reviewed.checkpoint||
           !reviewedIds.length||ids.length!==reviewedIds.length||ids.some((id,i)=>id!==reviewedIds[i])){
          setDuplicate(null);setStatus("Draft or matches changed. Review them and tap Save again.");return;
        }
      }
      const value=current.current;if(!value)throw Error("Add a memory name and either a description or a photo");
      if(value!==draft){setDuplicate(null);setStatus("Draft changed. Review it and tap Save again.");return;}
      await store.saveDraft(value.attempt,value.memoryId,{checkpoint:value.checkpoint,ids:reviewedIds});done.current=true;
      router.replace(addReturn);
    },true);
  }
  const disabled=e.busy||working;
  const addCardStyle={gap:6} as const;
  const resumedDraft=!!form&&!!e.snapshot?.draft&&form.id===e.snapshot.draft.id;
  const editingPhotoDraft=photoFirst||(resumedDraft&&(form?.photos.length??0)>0);
  return <Page independent hideHeading androidKeyboardAware title={editingPhotoDraft?"Add a Photo Memory":"Add a Memory"} stickyActions={mode==="edit"?<View style={{maxWidth:720,width:"100%",alignSelf:"center"}}>      <View style={{flexDirection:stackEditorActions?"column":"row",gap:6,alignItems:stackEditorActions?"stretch":"center",justifyContent:"space-between"}}>
       <View><Button compact editorial icon={<MemoryEditorIcon name="cancel"/>} variant="quiet" label="Cancel" disabled={disabled} onPress={()=>void flush().then(()=>router.replace(addReturn)).catch(error=>setStatus(message(error)))}/></View>
       <View><Button compact editorial icon={<MemoryEditorIcon name="save"/>} primary label={working?"Saving…":"Save"} disabled={disabled||!form?.title.trim()||(!form.answer.trim()&&!form.photos.length)||(editingPhotoDraft&&!form.photos.length)} onPress={()=>void save()} /></View>
      </View>
      </View>:undefined}>
     {memoryLimitEnforcementEnabled&&ownership.entitlement!=='plus'&&e.snapshot?<View style={{gap:6}}><Copy testID="memory-limit-notice" kind="small">Free plan: {countedMemories(e.snapshot.data.memories)} of {FREE_MEMORY_LIMIT} active and archived memories. Recently Deleted does not count.</Copy>{countedMemories(e.snapshot.data.memories)>=FREE_MEMORY_LIMIT?<><Copy kind="small">Existing memories remain available. Your draft is kept. Move a memory to Recently Deleted to free a slot.</Copy><Button label="View CasitaDex Plus" disabled={disabled} onPress={()=>void flush().then(()=>router.push('/plus?origin=draft')).catch(error=>setStatus(message(error)))} /></>:null}</View>:null}
     <Status text={e.status} />
     {mode==="loading"?<Copy>Reading your draft…</Copy>:null}
    {mode==="edit"?<><Copy kind="title" accessibilityRole="header">{editingPhotoDraft?"Add Photo Memory":"Add Memory"}</Copy>


      {editingPhotoDraft?<View style={{gap:10}}>
        <Copy accessibilityRole="header">Photos · {form?.photos.length??0}/5</Copy>
        <View style={{flexDirection:"row",flexWrap:"wrap",gap:10}}>{form?.photos.map((item,index)=><Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`View photo ${index+1} full screen`} onPress={()=>router.push({pathname:"/photo-viewer",params:{draftId:form.id,photoId:item.id,label:`Draft photo ${index+1}`}})} style={{width:96,height:96,borderRadius:8,overflow:"hidden",borderWidth:1,borderColor:colors.line}}><Image source={{uri:engPhotoUri(item.path)}} resizeMode="cover" style={{width:"100%",height:"100%"}} /></Pressable>)}</View>
        <PhotoSourceButton disabled={disabled||(form?.photos.length??0)>=5} onSelect={source=>void photo(source)}/>
        {(form?.photos.length??0)>0?<Copy kind="small">Tap a photo to view or remove it. Maximum five.</Copy>:null}
      </View>:null}
      <View style={addCardStyle}><Field editorial iosTextView={plusFeatureEnforcementEnabled} maxLength={200} label="Memory name (Required)" value={form?.title??""} onChangeText={title=>change({title})} /></View>
      <View style={addCardStyle}><Field editorial maxLength={1000} label="Description" value={form?.answer??""} onChangeText={answer=>change({answer})} multiline compactMultiline /></View>
      {!editingPhotoDraft?<View style={{gap:10}}>
        <Copy accessibilityRole="header">Photos · {form?.photos.length??0}/5</Copy>
        <View style={{flexDirection:"row",flexWrap:"wrap",gap:10}}>{form?.photos.map((item,index)=><Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`View photo ${index+1} full screen`} onPress={()=>router.push({pathname:"/photo-viewer",params:{draftId:form.id,photoId:item.id,label:`Draft photo ${index+1}`}})} style={{width:96,height:96,borderRadius:8,overflow:"hidden",borderWidth:1,borderColor:colors.line}}><Image source={{uri:engPhotoUri(item.path)}} resizeMode="cover" style={{width:"100%",height:"100%"}} /></Pressable>)}</View>
        <PhotoSourceButton disabled={disabled||(form?.photos.length??0)>=5} onSelect={source=>void photo(source)}/>
        {(form?.photos.length??0)>0?<Copy kind="small">Tap a photo to view or remove it. Maximum five.</Copy>:null}
      </View>:null}
      <Copy kind="small" style={{color:colors.muted}}>{editingPhotoDraft?"To save, add a title and at least one photo (up to five).":"To save, add a title and either a description or a photo."}</Copy>
      <Pressable accessibilityRole="button" accessibilityLabel={showMemoryDetails?"Hide memory details":"Memory details"} accessibilityHint="Space, categories, location, notes and reference" accessibilityValue={{text:form&&(form.spaceId||form.categoryIds.length||form.location||form.notes||form.source)?"Details saved in draft":"No optional details entered"}} accessibilityState={{expanded:showMemoryDetails,disabled}} disabled={disabled} onPress={()=>setShowMemoryDetails(v=>!v)} style={{minHeight:48,paddingVertical:10,borderBottomWidth:1,borderColor:colors.separator}}><Copy style={{fontWeight:"700"}}>{showMemoryDetails?"Hide memory details ↑":"Memory details ›"}</Copy><Copy kind="small">Space, categories, location, notes and reference (optional){form&&(form.spaceId||form.categoryIds.length||form.location||form.notes||form.source)?" · Details saved in draft":""}</Copy></Pressable>
      {showMemoryDetails?<View style={{gap:10}}>
      <TaxonomyPicker label="Space" noun="Space" choices={e.snapshot?.data.spaces??[]} selected={form?.spaceId?[form.spaceId]:[]} disabled={disabled} onSelect={ids=>change({spaceId:ids[0]??null})} onCreate={async name=>{let id:string|null=null;await action(async store=>{const next=await store.taxonomy("space",name);id=next.data.spaces.at(-1)!.id;});return id;}}/>
      <TaxonomyPicker label="Categories" noun="Category" choices={e.snapshot?.data.categories??[]} selected={form?.categoryIds??[]} multiple disabled={disabled} onSelect={ids=>change({categoryIds:ids})} onCreate={async name=>{let id:string|null=null;await action(async store=>{const next=await store.taxonomy("category",name);id=next.data.categories.at(-1)!.id;});return id;}}/>

      <LocationPicker data={e.snapshot?.data} spaceId={form?.spaceId??null} value={form?.location??""} disabled={disabled} onSelect={location=>change({location})} onCreate={async name=>{let ok=false;await action(async store=>{await store.taxonomy("location",name,undefined,current.current?.spaceId??null);ok=true;});return ok;}}/>
      {(["notes","source"] as const).map(key=><MemoryEditOptionalField key={key} editorial iosTextView={plusFeatureEnforcementEnabled} disabled={disabled} maxLength={key==="source"?200:4000} label={key==="source"?"Reference":"Notes"} multiline={key==="notes"} value={form?.[key]??""} onChangeText={value=>change({[key]:value})} />)}
      </View>:null}


    </>:null}
    {duplicate?<View style={s.panel}><Copy>Possible duplicate. Your draft is safe. Review the existing memory or save anyway.</Copy>{(form&&e.snapshot?duplicateCandidates(form,e.snapshot):[]).map(m=><View key={m.id}><Copy>Existing {m.lifecycle==="recently_deleted"?"Recently Deleted":m.lifecycle} memory</Copy><MemoryLink memory={m} /></View>)}
      <Button primary label="Return to editing" onPress={()=>setDuplicate(null)} />
      <Button label="Save as separate memory" disabled={disabled} onPress={()=>void save(duplicate)} />
    </View>:null}
    {discard?<View style={s.panel}><Copy>Discard this unfinished memory and its photos? Saved memories will stay as they are.</Copy>
      <Button label="Keep draft" disabled={disabled} onPress={()=>setDiscard(false)} />
      <Button label="Confirm discard draft" disabled={disabled} onPress={()=>void action(async store=>{const d=current.current;if(d)await store.discard(d.id,d.checkpoint);current.current=null;setForm(null);setDiscard(false);setMode("edit");setStatus("Draft discarded. Your saved memories are kept.");})} />
    </View>:null}

    {form&&(form.title.trim()||form.answer.trim()||form.photos.length>0)?<Button compact label={showDraftActions?"Hide draft options ▴":"Draft options ▾"} disabled={disabled||mode==="loading"} onPress={()=>setShowDraftActions(!showDraftActions)} />:null}
    {showDraftActions?<Button compact label="Keep draft and leave" disabled={disabled||mode==="loading"} onPress={()=>void action(async()=>{router.replace(addReturn);})} />:null}
  </Page>;
}
  function DetailField({label,value,onEdit}:{label:string;value:string;onEdit?:()=>void}){const {colors}=useTheme();return <View style={{borderBottomWidth:1,borderColor:colors.line,paddingVertical:12,gap:6}}><View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center",gap:8}}><Copy kind="small" style={{fontWeight:"700",color:colors.ink}}>{label.toUpperCase()}</Copy>{onEdit?<Button compact editorial variant="quiet" label={`Edit ${label}`} displayLabel="Edit ›" onPress={onEdit}/>:null}</View><Copy selectable style={{fontSize:16,lineHeight:24,color:colors.ink}}>{value}</Copy></View>;}
export function EngDetail(){
  const e=useEng(),{s,colors}=useTheme(),{id,origin}=useLocalSearchParams<{id:string;origin?:string}>();
  const {large}=useData();
  const {width:detailWidth,fontScale:detailFontScale}=useWindowDimensions();
  const stackedDetailActions=large||detailFontScale>=1.35||detailWidth<360;
  const memory=e.snapshot?.data.memories.find(m=>m.id===id);

  const [openedEditField,setOpenedEditField]=useState("");
  const [edit,setEdit]=useState<MemoryV2|null>(null),[revision,setRevision]=useState(0),[history,setHistory]=useState("");
  const [review,setReview]=useState(false),[source,setSource]=useState("");
  const [moreActions,setMoreActions]=useState(false);
  const [showStickyMemoryTitle,setShowStickyMemoryTitle]=useState(false);
  const [nextDue,setNextDue]=useState("");
  const [editingReference,setEditingReference]=useState(false),[referenceDraft,setReferenceDraft]=useState("");
  const taxonomyRevision=useRef<number|null>(null);
  const dirty=!!edit&&JSON.stringify(edit)!==JSON.stringify(memory);
  useEffect(()=>registerEditGuard(()=>dirty),[dirty]);
  useEffect(()=>{if(!dirty)return;const h=BackHandler.addEventListener("hardwareBackPress",()=>{Alert.alert("Keep your edits?","Save or cancel your edits before leaving this memory.");return true;});return()=>h.remove();},[dirty]);
  const m=edit??memory;
  function confirm(label:string,task:(store:EngStore)=>Promise<unknown>){Alert.alert(label,"Your previous full save remains recoverable.",[{text:"Cancel",style:"cancel"},{text:label,onPress:()=>void e.run(task)}]);}
  const saveEdits=()=>{if(!edit)return;void e.run(async store=>{await store.updateMemory(edit,revision);setEdit(null);});};
  const beginFieldEdit=(field="")=>{if(!memory||memory.lifecycle==="recently_deleted"||edit)return;setOpenedEditField(field);setEdit(JSON.parse(JSON.stringify(memory)));setRevision(e.snapshot!.revision);setMoreActions(false);};
  const editField=(label:string)=>m?.lifecycle!=="recently_deleted"&&!edit?<Button compact editorial variant="quiet" label={`Edit ${label}`} displayLabel="Edit ›" disabled={e.busy} onPress={()=>beginFieldEdit(label)}/>:null;
  return <Page independent hideHeading title={m?.title??"Memory"} onScrollY={y=>setShowStickyMemoryTitle(previous=>previous===(y>90)?previous:y>90)} stickyActions={<View style={{maxWidth:720,width:"100%",alignSelf:"center",gap:6}}>{edit?<><View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:10}}><Button compact editorial variant="quiet" icon={<MemoryEditorIcon name="cancel"/>} label="Cancel" disabled={e.busy} onPress={()=>setEdit(null)} /><Button compact editorial primary icon={<MemoryEditorIcon name="save"/>} label="Save & return to details" displayLabel="Save" disabled={e.busy} onPress={saveEdits} /></View></>:<View style={{flexDirection:stackedDetailActions?"column":"row",alignItems:stackedDetailActions?"stretch":"center",gap:6}}><View style={{flex:stackedDetailActions?undefined:1}}><Button compact editorial variant="quiet" label={origin==="photos"?"‹ Photos":origin==="reminders"?"‹ Reminders":origin==="find"?"‹ Results":"‹ Back"} onPress={()=>router.back()} /></View><View style={{flex:stackedDetailActions?undefined:1}}>{m?.lifecycle==="recently_deleted"?<Button label="Restore memory" disabled={e.busy} onPress={()=>void e.run(store=>store.lifecycle(m.id,"active",day()))} />:<Button compact editorial variant="quiet" label="Edit memory" displayLabel="Edit ›" disabled={!m||e.busy} onPress={()=>{if(m){setOpenedEditField("");setEdit(JSON.parse(JSON.stringify(m)));setRevision(e.snapshot!.revision);}}} />}</View>{m&&m.lifecycle!=="recently_deleted"?<View style={{flex:stackedDetailActions?undefined:1}}><Button compact editorial variant="quiet" label={moreActions?"Close ▴":"More ···"} onPress={()=>setMoreActions(!moreActions)} /></View>:null}</View>}{!edit&&m&&showStickyMemoryTitle?<Copy kind="small" style={{color:colors.ink,fontWeight:"700"}}>{m.title}</Copy>:null}{!edit&&m&&m.lifecycle!=="recently_deleted"?<>{moreActions?<View style={{backgroundColor:colors.accent,borderRadius:8,padding:10,gap:8}}><Button compact label="Remind me later" disabled={e.busy} onPress={()=>{setMoreActions(false);router.push({pathname:"/reminders-manage",params:{mode:"new",memoryId:m.id}});}} /><Button compact label="Share memory" disabled={e.busy} onPress={()=>{setMoreActions(false);router.push({pathname:"/share-memory",params:{id:m.id}});}} /><Button compact label={m.lifecycle==="active"?"Archive memory":"Return to Active"} disabled={e.busy} onPress={()=>{setMoreActions(false);void e.run(store=>store.lifecycle(m.id,m.lifecycle==="active"?"archived":"active",day()));}} /><Button compact label="Move to Recently Deleted" disabled={e.busy} onPress={()=>{setMoreActions(false);confirm("Move to Recently Deleted",store=>store.lifecycle(m.id,"recently_deleted",day()));}} /></View>:null}</>:null}</View>}>


    <View style={{gap:12}}>{edit?<Copy kind="title" accessibilityRole="header">Edit Memory</Copy>:null}{edit?<Field editorial disabled={e.busy} maxLength={200} label="Memory name (Required)" value={edit.title} onChangeText={title=>setEdit({...edit,title})}/>:<View style={{flexDirection:stackedDetailActions?"column":"row",alignItems:stackedDetailActions?"stretch":"center",gap:8}}><View style={{flex:stackedDetailActions?undefined:1,minWidth:0}}><Copy kind="title" accessibilityRole="header">{m?.title??"Memory"}</Copy></View>{editField("name")}</View>}</View>

    {m&&!edit?<>{<DetailField label="Description" value={m.answer||"Photo memory"} onEdit={m.lifecycle==="recently_deleted"?undefined:()=>beginFieldEdit("Description")} />}{e.snapshot?(()=>{const cover=orderedMemoryPhotos(e.snapshot.data,m.id)[0];return cover?<Pressable accessibilityRole="button" accessibilityLabel={`Open cover photo of ${m.title}`} onPress={()=>router.push({pathname:"/photo-viewer",params:{path:cover.path,label:`Photo 1 of ${m.title}`,memoryId:m.id,photoId:cover.id}})} style={{width:"100%",aspectRatio:1,borderRadius:8,overflow:"hidden"}}><Image source={{uri:engPhotoUri(cover.path)}} resizeMode="cover" style={{width:"100%",height:"100%"}}/></Pressable>:null;})():null}</>:null}
    {m?<>
      <View style={{gap:10}}>{(["Space","Categories"] as const).map(label=>{
        const kind=label==="Space"?"space":"category",selected=kind==="space"?(m.spaceId?[m.spaceId]:[]):m.categoryIds;
        const choices=(kind==="space"?e.snapshot?.data.spaces:e.snapshot?.data.categories)??[];
        return <TaxonomyPicker key={label} label={label} noun={kind==="space"?"Space":"Category"} multiple={kind==="category"} choices={choices} selected={selected} disabled={e.busy}
          trigger={!edit?open=><DetailField label={label} value={selected.map(id=>choices.find(c=>c.id===id)?.name).filter(Boolean).join(", ")||"None"} onEdit={open}/>:undefined}
          onSelect={async ids=>{if(edit){setEdit(current=>current?{...current,...(kind==="space"?{spaceId:ids[0]??null}:{categoryIds:ids})}:current);return true;}
            const ok=await e.run(store=>store.updateMemory({...m,...(kind==="space"?{spaceId:ids[0]??null}:{categoryIds:ids})},taxonomyRevision.current??e.snapshot!.revision));if(ok)taxonomyRevision.current=null;return ok;}}
          onCreate={async name=>{let id:string|null=null;await e.run(async store=>{const next=await store.taxonomy(kind,name,edit?revision:(taxonomyRevision.current??e.snapshot!.revision));id=(kind==="space"?next.data.spaces:next.data.categories).at(-1)!.id;if(edit)setRevision(next.revision);else taxonomyRevision.current=next.revision;});return id;}}/>;
      })}</View>
      {edit?<>
        <Field editorial disabled={e.busy} maxLength={1000} label="Description" value={edit.answer} onChangeText={answer=>setEdit({...edit,answer})} multiline />
        <LocationPicker key={edit.spaceId??"unassigned"} data={e.snapshot?.data} spaceId={edit.spaceId} value={edit.location} initiallyOpen={openedEditField==="Location"} disabled={e.busy} onSelect={location=>setEdit(current=>current?{...current,location}:current)} onCreate={async name=>e.run(async store=>{const next=await store.taxonomy("location",name,revision,edit.spaceId);setRevision(next.revision);})}/>
        <MemoryEditOptionalField editorial initiallyOpen={openedEditField==="Notes"} iosTextView={plusFeatureEnforcementEnabled} disabled={e.busy} maxLength={4000} label="Notes" value={edit.notes} onChangeText={notes=>setEdit({...edit,notes})} multiline />
        <MemoryEditOptionalField editorial initiallyOpen={openedEditField==="Reference"} iosTextView={plusFeatureEnforcementEnabled} disabled={e.busy} maxLength={200} label="Reference" value={edit.source} onChangeText={source=>setEdit({...edit,source})} />
        <View style={{gap:10}}><Copy accessibilityRole="header">Photos · {e.snapshot?.data.media.media.filter(p=>p.cardId===edit.id).length??0}/5</Copy>
        <View style={{flexDirection:"row",flexWrap:"wrap",gap:10}}>{e.snapshot?.data.media.media.filter(p=>p.cardId===edit.id).map((p,index)=><Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`View photo ${index+1} full screen`} onPress={()=>router.push({pathname:"/photo-viewer",params:{path:p.path,label:`Photo ${index+1} of ${edit.title}`,memoryId:edit.id,photoId:p.id}})} style={{width:96,height:96,borderRadius:8,overflow:"hidden",borderWidth:1,borderColor:colors.line}}><Image source={{uri:engPhotoUri(p.path)}} resizeMode="cover" style={{width:"100%",height:"100%"}} /></Pressable>)}</View>
        <PhotoSourceButton disabled={e.busy||dirty||(e.snapshot?.data.media.media.filter(p=>p.cardId===edit.id).length??0)>=5} onSelect={source=>void e.run(async store=>{const bytes=await chooseEngPhoto(source);if(bytes)await store.addMemoryPhoto(edit.id,bytes);})}/>
        <Copy kind="small">Up to five photos per memory.</Copy>{dirty?<Copy kind="small">Save or cancel your text changes before adding photos.</Copy>:null}</View>
      </>:<>

        <DetailField label="Location" value={m.location||"None"} onEdit={m.lifecycle==="recently_deleted"?undefined:()=>beginFieldEdit("Location")} />
        {m.location.trim()?<View style={{gap:6}}><Copy kind="small">Location last checked: {m.locationVerifiedAt?new Date(m.locationVerifiedAt).toLocaleString():"Not yet checked"}</Copy>{m.lifecycle==="active"?<Button compact editorial variant="quiet" label="Confirm saved location checked" displayLabel="Mark location checked" disabled={e.busy||editingReference||review} onPress={()=>Alert.alert("Check saved location?", "Confirm you personally checked the saved location. This does not edit the location or confirm the memory answer.",[{text:"Cancel",style:"cancel"},{text:"Confirm check",onPress:()=>void e.run(store=>store.verifyLocation(m.id,e.snapshot!.revision),"Location check recorded. Saved location unchanged.")}])}/>:null}</View>:null}
        <DetailField label="Notes" value={m.notes||"None"} onEdit={m.lifecycle==="recently_deleted"?undefined:()=>beginFieldEdit("Notes")} />
        <View style={{borderColor:colors.line,borderBottomWidth:1,paddingVertical:12,flexDirection:"row",alignItems:"center",gap:10}}><View style={{flex:1,gap:4}}><Copy kind="small" style={{fontWeight:"700",color:colors.ink}}>REFERENCE · OPTIONAL</Copy><Copy style={{color:colors.ink}}>{m.source||"None"}</Copy><Copy kind="small">{referenceHint}</Copy></View>{m.lifecycle!=="recently_deleted"?<Button compact editorial variant="quiet" label={editingReference?"Close Reference editor":"Edit Reference"} displayLabel={editingReference?"Close ▴":"Edit ›"} onPress={()=>{setReferenceDraft(m.source);setEditingReference(!editingReference);}} />:null}</View>
        {m.source.trim()&&m.lifecycle==="active"&&!editingReference?<Button compact editorial variant="quiet" label="Copy reference value" disabled={e.busy} onPress={()=>Alert.alert("Copy reference?", "Only this saved reference is copied. Your device clipboard may be visible to other apps. Do not copy passwords or private codes.",[{text:"Cancel",style:"cancel"},{text:"Copy reference",onPress:()=>{void (async()=>{try{if(Platform.OS==="web"){if(!navigator.clipboard?.writeText)throw Error("Clipboard unavailable.");await navigator.clipboard.writeText(m.source);}else Clipboard.setString(m.source);e.setStatus("Reference copied to clipboard.");}catch{e.setStatus("Reference could not be copied. Nothing changed.");}})();}}])}/>:null}
        {editingReference&&!edit?<View style={s.panel}><Field iosTextView={plusFeatureEnforcementEnabled} disabled={e.busy} maxLength={200} label="Reference" value={referenceDraft} onChangeText={setReferenceDraft} /><Button primary compact label="Save reference" disabled={e.busy} onPress={()=>void e.run(async store=>{await store.updateMemory({...m,source:referenceDraft.trim()},e.snapshot!.revision);setEditingReference(false);})} /><Button compact label="Cancel" onPress={()=>setEditingReference(false)} /></View>:null}
        {m.verifiedAt?<DetailField label="Answer last verified" value={m.verifiedAt} />:null}
        {m.legacyContext?<DetailField label="Original category" value={m.legacyContext} />:null}
        {m.due?<><Copy>Reminder: {m.due}{m.lifecycle!=="active"?" (paused)":""}</Copy>{m.lifecycle==="active"?<><Field disabled={e.busy} maxLength={10} label="Next reminder (YYYY-MM-DD)" value={nextDue} onChangeText={setNextDue} /><Button label={nextDue?"Complete and reschedule reminder":"Complete reminder"} disabled={e.busy} onPress={()=>void e.run(async store=>{await store.completeReminder(m.id,e.snapshot!.revision,nextDue||undefined);setNextDue("");})} /></>:null}</>:null}
        <View style={{borderColor:colors.line,borderBottomWidth:1,paddingVertical:12,flexDirection:"row",alignItems:"center",gap:10}}><View style={{flex:1,gap:4}}><Copy kind="small" style={{fontWeight:"700",color:colors.ink}}>VERIFICATION STATUS</Copy><Copy style={{color:colors.ink}}>{m.confidence}</Copy></View>{m.lifecycle!=="recently_deleted"?<Button compact editorial variant="quiet" label={review?"Close verification choices":"Choose verification status"} displayLabel={review?"Close ▴":"Choose ›"} onPress={()=>{setSource(m.source);setReview(!review);}} />:null}</View>
        {review&&m.lifecycle!=="recently_deleted"?<View style={s.panel}><Copy>Confirm against a reference you checked. Opening a memory does not verify it.</Copy><Field disabled={e.busy} maxLength={200} label="Reference checked" value={source} onChangeText={setSource} />{confidences.map(confidence=><Button key={confidence} label={confidence==="Verified"?"Confirm Verified":`Set ${confidence}`} selected={m.confidence===confidence} disabled={e.busy} onPress={()=>void e.run(async store=>{await store.reviewMemory(m.id,{source,confidence},e.snapshot!.revision);setReview(false);})} />)}<Button compact label="Close ▴" onPress={()=>setReview(false)} /></View>:null}
        <View style={{borderTopWidth:1,borderColor:colors.line,paddingTop:12,gap:10}}><View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center"}}><Copy accessibilityRole="header" style={{fontWeight:"700"}}>PHOTOS</Copy><Copy kind="small">{e.snapshot?.data.media.media.filter(p=>p.cardId===m.id).length??0} saved</Copy></View>
        <View style={{flexDirection:"row",flexWrap:"wrap",gap:10}}>{(e.snapshot?orderedMemoryPhotos(e.snapshot.data,m.id):[]).map((p,index)=><Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`Open photo ${index+1} of ${m.title}`} onPress={()=>router.push({pathname:"/photo-viewer",params:{path:p.path,label:`Photo ${index+1} of ${m.title}`,memoryId:m.id,photoId:p.id}})} style={{width:"31%",aspectRatio:1,borderWidth:1,borderColor:colors.line,borderRadius:8,overflow:"hidden"}}><Image source={{uri:engPhotoUri(p.path)}} resizeMode="cover" style={{width:"100%",height:"100%"}} /></Pressable>)}</View>
        {m.lifecycle!=="recently_deleted"?<>
        <PhotoSourceButton disabled={e.busy||(e.snapshot?.data.media.media.filter(p=>p.cardId===m.id).length??0)>=5} onSelect={source=>void e.run(async store=>{const bytes=await chooseEngPhoto(source);if(bytes)await store.addMemoryPhoto(m.id,bytes);})}/>
        </>:<>
          <Copy>Deleted {m.deletedAt}. Recoverable for at least 30 days. Photos stay with this memory.</Copy>

          <Copy>Deleted memories and photos are kept. Nothing is removed automatically.</Copy>
        </>}
        </View>
        {m.lifecycle!=="recently_deleted"?<Button editorial variant="quiet" label="Set Reminder ›" onPress={()=>router.push({pathname:"/reminders-manage",params:{mode:"new",memoryId:m.id}})}/>:null}<Button editorial variant="quiet" label="Share memory ›" onPress={()=>router.push({pathname:"/share-memory",params:{id:m.id}})}/>
        {m.lifecycle==="recently_deleted"?<Button label={review?"Hide history":"Show history"} onPress={()=>setReview(!review)} />:null}
        {review?<><Copy>History</Copy>{[...m.history.map((h,index)=>({id:`old-${index}-${h.id}`,order:h.date,text:`${h.date}: ${h.action}`})),...(m.events??[]).map(event=>({id:event.id,order:event.at,text:`${new Date(event.at).toLocaleString()}: ${eventText(event)}`}))].sort((a,b)=>a.order.localeCompare(b.order)).map(row=><Copy key={row.id}>{row.text}</Copy>)}
        {m.lifecycle!=="recently_deleted"?<><Field disabled={e.busy} label="History note" value={history} onChangeText={setHistory} />
          <Button label="Record history" disabled={e.busy} onPress={()=>void e.run(async store=>{if(!history.trim())throw Error("Add a history note first");await store.recordHistory(m.id,history.trim(),e.snapshot!.revision);setHistory("");})} />
        </>:null}
        </>:null}

      </>}
    </>:<Copy>{e.snapshot?"This memory is no longer available.":"Reading memory…"}</Copy>}
    <Status text={e.status} />
  </Page>;
}
export type LabelEngine = ReturnType<typeof useEng>;
export function EngMore({initialAction}:{initialAction?:string}={}){
  const plusState=useSyncExternalStore(plusEntitlements.subscribe,plusEntitlements.getSnapshot,plusEntitlements.getSnapshot);
  const [retainedBackups,setRetainedBackups]=useState<string[]|null>(null);
  const [lastBackup,setLastBackup]=useState<string|null>(null);
  const [restoreIntent,setRestoreIntent]=useState(false);
  useEffect(()=>{let active=true;void lastVerifiedEngBackup().then(value=>{if(active)setLastBackup(value)});return()=>{active=false;};},[]);
  const e=useEng(),preferences=useData();const [incoming,setIncoming]=useState<(EngBackup & {review:Awaited<ReturnType<EngStore["reviewRestore"]>>})|null>(null),[conflict,setConflict]=useState<"keep"|"incoming"|null>(null),[confirmRecovery,setConfirmRecovery]=useState<RecoveryReview|null>(null);const activeRestore=useRef(false);const [textReview,setTextReview]=useState<{snapshot:EngSnapshot;token:string}|null>(null);const [section,setSection]=useState<"storage"|"labels"|"backup"|"preferences"|"help"|"privacy"|"recovery"|null>(()=>({storage:"storage",backup:"backup",appearance:"preferences",accessibility:"preferences",help:"help",privacy:"privacy",recovery:"recovery",labels:"labels"} as Record<string,"storage"|"labels"|"backup"|"preferences"|"help"|"privacy"|"recovery">)[initialAction??""]??null);
  useEffect(()=>()=>{if(incoming&&!activeRestore.current)incoming.dispose();},[incoming]);
  useEffect(()=>{if(!section||section==="labels")return;const h=BackHandler.addEventListener("hardwareBackPress",()=>{if(e.busy)return true;setIncoming(null);setRestoreIntent(false);setConflict(null);setConfirmRecovery(null);setSection(null);return true;});return()=>h.remove();},[section,e.busy]);
  if(section==="labels")return <LabelManagement e={e}/>;
  return <Page key={section??"menu"} independent hideHeading title="More" stickyActions={section?<View style={{gap:8}}><Button label="‹ Settings" disabled={e.busy} onPress={()=>router.replace("/more")} />{section==="backup"?<Status text={e.status} />:null}</View>:undefined}>
     {!section?<>
    <Copy>Memories stay on this device. A local save is not a separate backup.</Copy>
    <Copy accessibilityRole="header">Memory management</Copy><Button disclosure label="Storage & Cleanup" onPress={()=>setSection("storage")} />
    <Button disclosure label="Archived memories" onPress={()=>{router.push({pathname:"/answers",params:{lifecycle:"archived"}});}} />
    <Button disclosure label="Recently Deleted memories" onPress={()=>{router.push({pathname:"/answers",params:{lifecycle:"recently_deleted"}});}} />
    <Button disclosure label="Manage Spaces, Categories & Locations" onPress={()=>setSection("labels")} />
    <Copy accessibilityRole="header">Data protection</Copy><Button disclosure label="Backup & Restore" onPress={()=>setSection("backup")} />
    <Copy accessibilityRole="header">Preferences & help</Copy><Button disclosure label="Appearance & Accessibility" onPress={()=>setSection("preferences")} /><Button disclosure label="Help & About" onPress={()=>setSection("help")} />
    </>:null}
    {section==="storage"?<PhotoStoragePanel snapshot={e.snapshot} busy={e.busy} onAudit={()=>void e.run(async store=>{const result=await store.audit();const bad=result.filter(x=>x.verdict!=="verified");e.setStatus(`${result.length} protected photo references checked. ${bad.length} need attention. No files removed.`);},"")}/>:null}
    {section==="recovery"?<><Copy accessibilityRole="header">Recently deleted</Copy><Copy>Recently deleted memories remain recoverable. Open Find to review them.</Copy><Button disclosure label="View archived memories" onPress={()=>router.push({pathname:"/answers",params:{lifecycle:"archived"}})} /><Button disclosure label="View recently deleted memories" onPress={()=>{router.push({pathname:"/answers",params:{lifecycle:"recently_deleted"}});}} /></>:null}
    {section==="privacy"?<><Copy accessibilityRole="header">Privacy & security</Copy><Copy>Memories are stored on this device. Backups and sharing are user-initiated. A local save is not a second backup. Review Data protection before exporting private information.</Copy><Button disclosure label="Open backup protection" onPress={()=>setSection("backup")} /></>:null}

    {section==="backup"?<>
    {plusFeatureEnforcementEnabled?<View><Copy accessibilityRole="header">{plusState.entitlement==="plus"?"CasitaDex Plus":"Backup with CasitaDex Plus"}</Copy><Copy>Plus includes full backup creation and unlimited memories. You can recover an existing compatible full backup even above 20 memories. New additions above 20 and new full backups require Plus. Readable text reports and previous local save recovery remain available.</Copy>{plusState.entitlement!=="plus"?<Button disclosure label="View CasitaDex Plus" onPress={()=>router.push("/plus?origin=backup")} />:null}</View>:null}
    <View style={{flexDirection:"row",alignItems:"center",gap:16}}><BrandArt name="backup" size={80} /><Copy accessibilityRole="header" kind="section" style={{flex:1}}>Back up your memories</Copy></View><Copy>A full backup includes your memories, photos, reminders, labels and unfinished draft. Keep a copy on another device.</Copy>
    <Copy kind="small" testID="last-verified-local-backup">Last verified local backup: {lastBackup?new Date(lastBackup).toLocaleString():"No recorded verification"}. This does not confirm a separate copy. Backups are manual; keep a verified copy on another device.</Copy>
    <Button primary disclosure label="Save full backup (with draft and photos)" disabled={e.busy} onPress={()=>void e.run(async store=>{await requirePlusBackup("full-backup");const b=await store.backupWithReminders();try{e.setStatus(await writeEngBackup(b));}finally{setLastBackup(await lastVerifiedEngBackup());}},"")} />
    {Platform.OS==="ios"?<><Button label="Review saved backups on this device" disabled={e.busy} onPress={()=>void e.run(async()=>{setRetainedBackups(await listRetainedEngBackups());},"")} />
    {retainedBackups!==null?<View><Copy>Saved backups are private snapshots from the dates below, not your current collection. Device backup settings may apply. Each file is checked before sharing. Confirm a separate copy before removing a saved backup.</Copy>
    {retainedBackups.length===0?<Copy>No saved full backups found on this phone.</Copy>:retainedBackups.map(name=><View key={name} style={{gap:8}}><Button disclosure label={"Share backup · "+name.slice(14,-5)} disabled={e.busy} onPress={()=>void e.run(async()=>{await requirePlusBackup("full-backup");e.setStatus(await shareRetainedEngBackup(name));},"")} /><Button compact label={"Remove saved backup · "+name.slice(14,-5)} disabled={e.busy} onPress={()=>Alert.alert("Remove this saved backup?","Only this local archive will be removed. Your memories, photos and other backups are kept. Confirm you have another copy first.",[{text:"Cancel",style:"cancel"},{text:"Remove backup",style:"destructive",onPress:()=>void e.run(async()=>{e.setStatus(await deleteRetainedEngBackup(name));setRetainedBackups(await listRetainedEngBackups());},"")}])} /></View>)}
    <Button label="Close saved backup list" disabled={e.busy} onPress={()=>setRetainedBackups(null)} /></View>:null}</>:null}
    <Button disclosure label="Review limited text backup (photos excluded)" disabled={e.busy} onPress={()=>void e.run(async store=>{await requirePlusBackup("full-backup");const b=await store.backup();setTextReview({snapshot:b.snapshot,token:await store.restoreToken()});},"")} />
    {textReview?<View><Copy>PHOTOS EXCLUDED. Includes {textBackupPreview(textReview.snapshot).included} written-answer memories with lifecycle, labels, notes, source, history and reminders. Omits {textBackupPreview(textReview.snapshot).omitted.length} photo-only saved memories and all {textBackupPreview(textReview.snapshot).savedPhotos} saved / {textBackupPreview(textReview.snapshot).draftPhotos} draft photos. Draft text is retained; it may need a new photo before saving. Use a full backup for complete recovery.</Copy>{textBackupPreview(textReview.snapshot).omitted.map(m=><Copy key={m.id}>Excluded: {m.title} ({m.lifecycle})</Copy>)}<Button primary label="Confirm save limited text backup" disabled={e.busy} onPress={()=>void e.run(async store=>{await requirePlusBackup("full-backup");if(await store.restoreToken()!==textReview.token)throw Error("Collection changed. Review the text backup again.");e.setStatus(await writeEngText(createTextBackup(textReview.snapshot),true));setTextReview(null);},"")} /><Button label="Cancel text backup" onPress={()=>setTextReview(null)} /></View>:null}
    <Copy>A text report includes private notes, history and draft text. Use a full backup to restore memories and photos.</Copy>
    <Button disclosure label="Save text report (no photos; not a backup)" disabled={e.busy} onPress={()=>void e.run(async store=>{const b=await store.backup();const text=JSON.stringify({format:"CasitaDex readable text report — not restorable",exportedAt:new Date().toISOString(),memories:b.snapshot.data.memories,spaces:b.snapshot.data.spaces,categories:b.snapshot.data.categories,draft:b.snapshot.draft?{...b.snapshot.draft,photos:b.snapshot.draft.photos.map(p=>({id:p.id,note:"Photo bytes excluded"}))}:null},null,2);e.setStatus(await writeEngText(text));},"")} />
    <Copy>Before restoring, keep a second verified backup. You’ll review the file before replacing your collection. A full v4 restore also replaces standalone reminders.</Copy>
    <Button disclosure label="Choose backup to review" disabled={e.busy} onPress={()=>void e.run(async store=>{setIncoming(null);setRestoreIntent(false);setConflict(null);const backup=await pickEngBackup();if(!backup){e.setStatus("Backup selection canceled. Current data kept.");return;}try{const review=await store.reviewRestore(backup.snapshot);setIncoming({...backup,review});e.setStatus("Backup checked. Your current data has not been changed.");}catch(error){backup.dispose();throw error;}},"")} />
    {incoming&&!restoreIntent?<BackupReviewReceipt source={incoming.source} memoryCount={incoming.snapshot.data.memories.length} savedPhotoCount={incoming.snapshot.data.media.media.length} draftPhotoCount={incoming.snapshot.draft?.photos.length??0} hasDraft={!!incoming.snapshot.draft} standaloneReminderCount={incoming.reminders?.rows.length??null} busy={e.busy} onDone={()=>{setIncoming(null);setRestoreIntent(false);setConflict(null);e.setStatus("Backup check complete. Current collection and draft kept.");}} onContinue={()=>{setRestoreIntent(true);e.setStatus("Review what will be replaced before confirming restore.");}} />:null}
    {incoming&&restoreIntent?<>
      <Copy accessibilityRole="header" kind="section">Review restore</Copy><Copy>{incoming.source}</Copy>{incoming.reminders?<Copy>Standalone reminders in backup: {incoming.reminders.rows.length}. Confirming replaces all current standalone reminders.</Copy>:<Copy>Legacy archive: current standalone reminders will be kept.</Copy>}<Copy>{incoming.snapshot.data.memories.length} memories, {incoming.snapshot.data.media.media.length} saved photos, {incoming.snapshot.draft?"1 unfinished draft":"no unfinished draft"}, {incoming.snapshot.draft?.photos.length??0} draft photos.</Copy>
      <Copy>Active: {incoming.snapshot.data.memories.filter(m=>m.lifecycle==="active").length}; Archived: {incoming.snapshot.data.memories.filter(m=>m.lifecycle==="archived").length}; Recently Deleted: {incoming.snapshot.data.memories.filter(m=>m.lifecycle==="recently_deleted").length}.</Copy>
      {memoryLimitEnforcementEnabled&&countedMemories(incoming.snapshot.data.memories)>FREE_MEMORY_LIMIT&&plusState.entitlement!=="plus"?<Copy style={{fontWeight:"700"}}>{archiveRecoveryKind(incoming.source)==="full"?"This full backup contains more than 20 active and archived memories. You can recover and edit existing memories. If you delete a recovered active or archived memory, you can restore it within the retained collection size. New additions above 20 require verified Plus. Only restore a backup you trust; its integrity is checked, not its original owner.":"This limited backup contains more than 20 active and archived memories. Use a smaller backup or verified Plus. Your current collection is kept if restoration is blocked."}</Copy>:null}
      <Copy>{REPLACE_ALLOWANCE_COPY}</Copy>
      {incoming.review.draft.hasDraft?<>
        <Copy>You already have an unfinished draft. Choose which one to use.</Copy>
        {incoming.review.draft.space?<Copy>Keeping your draft also keeps Space: {incoming.review.draft.space}.</Copy>:null}
        {incoming.review.draft.categories.length?<Copy>Keeping your draft also keeps categories: {incoming.review.draft.categories.join(", ")}.</Copy>:null}
        {incoming.review.draft.attemptConflict?<Copy>Keeping your draft replaces its conflicting save-attempt record in the backup.</Copy>:null}
        {incoming.review.draft.memoryConflict?<Copy>This draft conflicts with a saved memory in the backup. Use the backed-up draft or cancel.</Copy>:null}
        <Button label="Keep current draft" disabled={e.busy||incoming.review.draft.memoryConflict} selected={conflict==="keep"} onPress={()=>setConflict("keep")} />
        <Button label="Use backed-up draft (previous state recoverable)" disabled={e.busy} selected={conflict==="incoming"} onPress={()=>setConflict("incoming")} />
      </>:null}
      <Button primary label="Confirm replace with reviewed backup" disabled={e.busy||!!(incoming.review.draft.hasDraft&&!conflict)} onPress={()=>void e.run(async store=>{
        activeRestore.current=true;
        try{
          const {collectionToken,reminderToken}=incoming.review;
          if(!collectionToken||(incoming.reminders&&!reminderToken))throw Error("Review this backup again; no data changed.");
          const recoveryKind=archiveRecoveryKind(incoming.source);
          await store.stageRestore(incoming.snapshot,incoming.read,collectionToken,incoming.reminders?reminderToken:undefined,recoveryKind);
          if(incoming.reminders)await store.restoreV4(incoming.snapshot,incoming.reminders,conflict??"incoming",collectionToken,reminderToken,recoveryKind);
          else await store.restore(incoming.snapshot,conflict??"incoming",collectionToken,recoveryKind);
        }finally{activeRestore.current=false;incoming.dispose();setIncoming(null);setRestoreIntent(false);setConflict(null);}
      },"Full collection restored and verified.")} />
      <Button label="Cancel restore" disabled={e.busy} onPress={()=>{setIncoming(null);setRestoreIntent(false);setConflict(null);e.setStatus("Restore canceled. Your collection and draft are kept.");}} />
    </>:null}
    <Button label="Recover previous full save" disabled={e.busy} onPress={()=>void e.run(async store=>{const review=await store.reviewRecovery();if(review.kind==="none"){setConfirmRecovery(null);e.setStatus("No previous save is available. Your current data is kept.");}else setConfirmRecovery(review);},"")} />
    {confirmRecovery?<><Copy>{confirmRecovery.kind==="full"?"Recover the previous collection, draft, photos and standalone reminders? Your current state becomes the recoverable previous save.":"Recover the previous collection, draft and photos? Standalone reminders stay unchanged. Your current collection becomes the recoverable previous save."}</Copy>
      <Button label="Confirm full recovery" disabled={e.busy} onPress={()=>void e.run(async store=>{try{if(confirmRecovery.kind==="full")await store.recoverV4(confirmRecovery.token);else await store.recover(confirmRecovery.token);}finally{setConfirmRecovery(null);}},"Previous full save recovered and verified.")} />
      <Button label="Cancel recovery" onPress={()=>setConfirmRecovery(null)} />
    </>:null}
    </>:null}
    {section==="help"?<><BrandLogo width={180} /><Copy accessibilityRole="header">Help & About</Copy><Copy>CasitaDex Development 0.1.0. Memories and photos stay on this device unless you export or share them. Keep a verified full backup in a second location. Text backups from earlier versions can be reviewed with Choose backup. They cannot contain photos or an unfinished draft.</Copy><Copy>Verification records what you checked against a source. It is not a guarantee of correctness. Editing a description or its source requires checking again. Archive pauses reminders; Recently Deleted keeps recovery available. Cleanup does not run automatically in this build.</Copy>
    </>:null}{section==="preferences"?<><Copy accessibilityRole="header">Appearance & Accessibility</Copy><Button label="Large text" selected={preferences.large} onPress={()=>preferences.setLarge(!preferences.large)} />
    {(["System","Light","Dark"] as const).map(value=><Button key={value} label={value+" appearance"} selected={preferences.appearance===value} onPress={()=>preferences.setAppearance(value)} />)}
    <CasitaMaterialPreferences/>
    <Copy kind="small">Readable text: CasitaDex supports its Large text option and your device text-size setting. Content reflows and remains scrollable at larger sizes.</Copy>
    <Copy kind="small">Screen reader: use iPhone VoiceOver or Android TalkBack in your device Accessibility settings. Buttons and form controls must remain labeled and operable.</Copy>
    <Copy kind="small">Contrast and motion: CasitaDex follows your device accessibility preferences where supported. Separate contrast and reduced-motion switches are not available in this build.</Copy>
    <Copy>{preferences.preferenceError}</Copy></>:null}{section!=="backup"?<Status text={e.status} />:null}
    {!e.snapshot?<Button label="Reload full collection" disabled={e.busy} onPress={()=>void e.refresh()} />:null}
  </Page>;
}

export function EngShareMemory(){
 const e=useEng(),{s,colors}=useTheme(),{id}=useLocalSearchParams<{id:string}>();
 const [fields,setFields]=useState<ShareField[]>([]),[photoIds,setPhotoIds]=useState<string[]>([]),[previewOpen,setPreviewOpen]=useState(false);
 const m=e.snapshot?.data.memories.find(x=>x.id===id);
 const photos=e.snapshot?.data.media.media.filter(p=>p.cardId===id)??[];
 const choices:[ShareField,string][]=[["location","Location"],["notes","Notes"],["source","Reference / source"],["space","Space"],["categories","Categories"],["verification","Verification"],["reminder","Reminder"]];
 const preview=m&&e.snapshot?sharePreview(m,e.snapshot.data,{fields,photoIds}):null;
 const share=()=>{if(!preview)return;void e.run(async()=>{if(photoIds.length){e.setStatus(await shareEngPhotos(preview));}else{const result=await Share.share({message:preview.text});e.setStatus(result.action===Share.dismissedAction?"Sharing canceled.":"Share sheet opened. Delivery is handled by the selected app.");}},"");};
 return <Page independent hideHeading title="Share memory" stickyActions={<View style={{maxWidth:720,width:"100%",alignSelf:"center",gap:8}}><View style={{flexDirection:"row",gap:10}}><View style={{flex:1}}><Button compact label="‹ Memory details" onPress={()=>router.back()} /></View><View style={{flex:1}}><Button compact primary label="Share selected details" disabled={!preview||e.busy} onPress={share} /></View></View><Copy accessibilityRole="header" style={{textAlign:"center",fontWeight:"700",color:colors.ink}}>Share memory</Copy></View>}>
  {m?<><View style={s.panel}><Copy kind="small">SHARING</Copy><Copy accessibilityRole="header">{m.title}</Copy><Copy>Name and description are included by default. Select optional details below. Shared memories and photos are for reading, not restoring a collection.</Copy></View>
  <View style={s.panel}><Copy accessibilityRole="header">Include additional details</Copy>{choices.map(([field,label])=><Pressable key={field} accessibilityRole="checkbox" accessibilityState={{checked:fields.includes(field)}} onPress={()=>setFields(old=>old.includes(field)?old.filter(x=>x!==field):[...old,field])} style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center",minHeight:48,borderBottomWidth:1,borderColor:colors.line,paddingVertical:8}}><Copy>{label}</Copy><Copy style={{fontWeight:"700"}}>{fields.includes(field)?"☑":"☐"}</Copy></Pressable>)}</View>
  {photos.length?<View style={s.panel}><Copy accessibilityRole="header">Photos · {photoIds.length} of {photos.length} selected</Copy><View style={{flexDirection:"row",flexWrap:"wrap",gap:10}}>{photos.map((p,i)=><Pressable key={p.id} accessibilityRole="checkbox" accessibilityLabel={`Include photo ${i+1}`} accessibilityState={{checked:photoIds.includes(p.id)}} onPress={()=>setPhotoIds(old=>old.includes(p.id)?old.filter(x=>x!==p.id):[...old,p.id])} style={{width:"30%",gap:4}}><Image source={{uri:engPhotoUri(p.path)}} style={{width:"100%",aspectRatio:1,borderRadius:10,borderWidth:photoIds.includes(p.id)?3:1,borderColor:photoIds.includes(p.id)?colors.ink:colors.line}} /><Copy kind="small">{photoIds.includes(p.id)?"☑":"☐"} Photo {i+1}</Copy></Pressable>)}</View>{photoIds.length?<Copy kind="small">Original photos may contain embedded metadata, including location. Only selected photos are included.</Copy>:null}</View>:null}
  <View style={s.panel}><Button compact label={previewOpen?"Hide sharing preview ▴":"Review what will be shared ▾"} onPress={()=>setPreviewOpen(!previewOpen)} />{previewOpen?<View style={{gap:12}}><View style={{borderBottomWidth:1,borderColor:colors.line,paddingBottom:10,gap:5}}><Copy kind="small">MEMORY NAME</Copy><Copy accessibilityRole="header" style={{fontWeight:"700"}}>{m.title}</Copy></View><View style={{borderBottomWidth:1,borderColor:colors.line,paddingBottom:10,gap:5}}><Copy kind="small">DESCRIPTION</Copy><Copy selectable>{m.answer||"Photo memory"}</Copy></View>{fields.map(field=>{const line=preview?.text.split("\n").slice(2).find(line=>line.toLowerCase().startsWith((field==="verification"?"user verification":field==="source"?"source":field)+":"));return line?<View key={field} style={{borderWidth:1,borderColor:colors.line,borderRadius:8,padding:12,gap:6}}><Copy kind="small" style={{fontWeight:"700"}}>{field==="source"?"SOURCE":field==="verification"?"VERIFICATION":field.toUpperCase()}</Copy><Copy selectable>{line.slice(line.indexOf(":")+1).trim()}</Copy></View>:null;})}{photoIds.length?<View style={{gap:8}}><Copy accessibilityRole="header">SELECTED PHOTOS · {photoIds.length}</Copy><View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>{photos.filter(p=>photoIds.includes(p.id)).map(p=><Image key={p.id} source={{uri:engPhotoUri(p.path)}} resizeMode="cover" style={{width:"30%",aspectRatio:1,borderRadius:10}} />)}</View></View>:null}</View>:<Copy kind="small">{fields.length} optional details and {photoIds.length} photos selected.</Copy>}</View>
  <Button label="Cancel sharing" onPress={()=>router.back()} /><Status text={e.status}/></>:<Copy>{e.snapshot?"Memory unavailable.":"Loading memory…"}</Copy>}
 </Page>;
}

function CasitaMaterialPreferences(){const {colors,dark}=useTheme();return <MaterialPreferencePanel dark={dark} surface={colors.paper} accent={colors.focus} ink={colors.ink} muted={colors.muted}/>;}
