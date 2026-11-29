import {requireMemoryCapacity} from './plus-entitlement-runtime';
import {usableNativeSpace,requireNativeCapacity} from "./storage-space.native";
import {protectedStorageReport} from "./storage-safety";
import {sqliteWriteTransaction} from "./sqlite-write-transaction";
import Constants from "expo-constants";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { openDatabaseAsync } from "expo-sqlite";
import { sqliteBootstrap } from "./sqlite-bootstrap-runtime.native";
import { File, FileMode, Paths } from "expo-file-system";
import * as FileSystem from "expo-file-system/legacy";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { Platform } from "react-native";
import { createEngStore, legacyEngSnapshot, validateEngSnapshot } from "./eng-store";
import { sqliteRepository, type Database } from "./sqlite-repository";
import { createNativeMediaStore } from "./media-store.native";
import { mediaFileByPath } from "./media-attachment.native";
import { sha256Media } from "./media-hash.native";
import { stageMedia } from "./media-staging";
import { validateAddDraft } from "./draft-sqlite";
import {assertStreamedBackupSize,backupWorkingSpace} from "./backup-capacity";
import { writeEngStreamV4, openEngStreamCompatible } from "./eng-stream-v4";
import { backupTempName,isPickerCacheCopy,isStaleBackupTemp } from "./backup-temp";
import type { ReminderBackupSection } from "./reminder-backup-v4";
import type { EngSnapshot } from "./eng-types";
const environment=Constants.expoConfig?.extra?.appEnvironment||"development";
export const engEnabled=environment==="development";
let pending:Promise<ReturnType<typeof createEngStore>>|undefined;
export function getEngStore(){
  if(!engEnabled)return Promise.reject(Error("Full ENG is enabled only in Development"));
  pending??=sqliteBootstrap.run("collection",
    ()=>openDatabaseAsync("casitadex-development-v1.db",{useNewConnection:true}),async(raw,step)=>{

    const db:Database={execAsync:raw.execAsync.bind(raw),runAsync:raw.runAsync.bind(raw),getFirstAsync:raw.getFirstAsync.bind(raw),getAllAsync:raw.getAllAsync.bind(raw),
      async withExclusiveTransactionAsync(fn){await sqliteWriteTransaction(raw,fn);}};
    const legacy=sqliteRepository(db,AsyncStorage,"development");
    await step("collection-foreign-keys",()=>db.execAsync("PRAGMA foreign_keys=ON;"));
    await step("collection-synchronous",()=>db.execAsync("PRAGMA synchronous=FULL;"));
    const files={read:async(path:string)=>mediaFileByPath(path).bytes(),hash:sha256Media,
      put:async(entry:import("./media-manifest").MediaEntry,bytes:Uint8Array)=>{
        await requireNativeCapacity(entry.bytes+4_000_000);
        await stageMedia(createNativeMediaStore(),entry,bytes,sha256Media);
      },
      capacity:async(required:number)=>{
        await requireNativeCapacity(required);
      }};
    const store=createEngStore(db,files,async()=>{
      const data=await legacy.load();
      const mediaTable=await db.getFirstAsync("SELECT name FROM sqlite_master WHERE type='table' AND name='media_v2'");
      const rows=mediaTable?await db.getAllAsync<{id:string;card_id:string;relative_path:string;mime:string;byte_count:number;sha256:string}>("SELECT id,card_id,relative_path,mime,byte_count,sha256 FROM media_v2 ORDER BY id"):[];
      const snapshot=legacyEngSnapshot(JSON.stringify(data),{version:2,media:rows.map(r=>({id:r.id,cardId:r.card_id,path:r.relative_path,mime:r.mime,bytes:r.byte_count,sha256:r.sha256}))});
      const draftTable=await db.getFirstAsync("SELECT name FROM sqlite_master WHERE type='table' AND name='add_draft_v1'");
      if(draftTable){
        const row=await db.getFirstAsync<{payload:string}>("SELECT payload FROM add_draft_v1 WHERE slot=1");
        if(row){const d=validateAddDraft(JSON.parse(row.payload));snapshot.draft={id:d.id,attempt:d.attempt,memoryId:d.memoryId,checkpoint:d.checkpoint,title:d.title,answer:d.answer,location:d.location,spaceId:d.spaceId,legacyContext:d.context,categoryIds:[],photos:[]};}
      }
      const attemptTable=await db.getFirstAsync("SELECT name FROM sqlite_master WHERE type='table' AND name='add_attempt_v1'");
      if(attemptTable){const attempts=await db.getAllAsync<{token:string;memory_id:string}>("SELECT token,memory_id FROM add_attempt_v1");snapshot.attempts=Object.fromEntries(attempts.map(a=>[a.token,a.memory_id]));}
      return validateEngSnapshot(snapshot);
    },{requireMemoryCapacity,startupStep:step});
    await step("collection-initialize",()=>store.initialize());
    return store;
  }).catch(e=>{pending=undefined;throw e;});
  return pending;
}
export function engPhotoUri(path:string){return mediaFileByPath(path).uri;}
export async function chooseEngPhoto(camera:boolean|"files"){
  if(camera==="files"){
    const result=await DocumentPicker.getDocumentAsync({type:"image/*",copyToCacheDirectory:true,multiple:false});
    if(result.canceled)return null;const asset=result.assets[0];if(!asset)throw Error("No image selected");
    const file=new File(asset.uri);if(file.size>10_000_000)throw Error("Choose a photo up to 10 MB");return file.bytes();
  }
  if(camera){const permission=await ImagePicker.requestCameraPermissionsAsync();if(!permission.granted)throw Error("Camera permission was not granted. Your draft is kept. You can choose a photo instead.");}
  const options:ImagePicker.ImagePickerOptions={mediaTypes:["images"],allowsEditing:false,quality:1,exif:false};
  const result=camera?await ImagePicker.launchCameraAsync(options):await ImagePicker.launchImageLibraryAsync(options);
  if(result.canceled)return null;
  const asset=result.assets[0];if(!asset)throw Error("No photo selected");
  if(asset.fileSize&&asset.fileSize>10_000_000)throw Error("Choose a photo up to 10 MB");
  const file=new File(asset.uri);
  if(file.size>10_000_000)throw Error("Choose a photo up to 10 MB");
  return file.bytes();
}
export type EngBackupSource={snapshot:EngSnapshot;reminders:ReminderBackupSection;read:(path:string)=>Promise<Uint8Array>;hash:(bytes:Uint8Array)=>Promise<string>};
function reader(file:File){return {size:file.size,read:async(offset:number,length:number)=>{
  const handle=file.open(FileMode.ReadOnly);
  try{handle.offset=offset;return handle.readBytes(length);}finally{handle.close();}
}};}
const activeBackupTemps=new Set<string>();
function cacheUri(){return typeof Paths.cache==="string"?Paths.cache:Paths.cache?.uri??"";}
function disposeCacheFile(file:File){try{if(file.exists)file.delete();}catch{/* A failed temporary cleanup must not alter the restore result. */}}
async function cleanupStaleBackupTemps(){
  const cache=cacheUri();if(!cache)return;
  try{for(const name of await FileSystem.readDirectoryAsync(cache)){
    if(!isStaleBackupTemp(name))continue;
    const file=new File(Paths.cache,name);
    if(!activeBackupTemps.has(file.uri))disposeCacheFile(file);
  }}catch{/* The operating system can reclaim private cache later. */}
}
const LAST_VERIFIED_BACKUP="casitadex:last-verified-local-backup:v1";
export async function lastVerifiedEngBackup():Promise<string|null>{
 try{const value=await AsyncStorage.getItem(LAST_VERIFIED_BACKUP);return value&&Number.isFinite(Date.parse(value))?value:null;}catch{return null;}
}
async function recordVerifiedBackup(){
 try{await AsyncStorage.setItem(LAST_VERIFIED_BACKUP,new Date().toISOString());}catch{/* The verified archive remains valid even if optional status metadata cannot be stored. */}
}
export async function writeEngBackup(source:EngBackupSource){
  await cleanupStaleBackupTemps();
  const reminders=source.reminders;
  const reminderBytes=new TextEncoder().encode(JSON.stringify(reminders)).length;
  const size=10+reminderBytes+10+new TextEncoder().encode(JSON.stringify(source.snapshot)).length+
    [...source.snapshot.data.media.media,...(source.snapshot.draft?.photos??[])].reduce((n,e)=>n+4+e.bytes,0);
  await requireNativeCapacity(backupWorkingSpace(size));
  const iosName="CasitaDex-full-"+new Date().toISOString().replace(/[:.]/g,"-")+".cdxe";
  if(Platform.OS==="ios"){
    // iOS has no Storage Access Framework. Keep a complete, verified Full v4
    // archive in private app Documents, not directly exposed via iOS Files;
    // offer only the selected archive through the system share sheet.
    const localFile=new File(Paths.document,iosName);
    let verified=false;
    try{
      localFile.create();
      const expected=await writeEngStreamV4(source.snapshot,reminders,source.read,source.hash,{
        write:async bytes=>{localFile.write(bytes,{append:true});}
      });
      const checked=await openEngStreamCompatible(reader(localFile),source.hash);
      if(checked.size!==expected.size
        ||checked.headerHash!==await source.hash(new TextEncoder().encode(JSON.stringify(expected.snapshot)))
        ||checked.source!=="Full v4"
        ||JSON.stringify(checked.reminders)!==JSON.stringify(reminders))
        throw Error("Full backup read-back verification failed.");
      verified=true;
      await recordVerifiedBackup();
      const Sharing=await import("expo-sharing");
      if(!await Sharing.isAvailableAsync())throw Error("iOS file sharing is unavailable. Your memories are unchanged.");
      await Sharing.shareAsync(localFile.uri,{mimeType:"application/octet-stream",UTI:"public.data",dialogTitle:"Save verified CasitaDex full backup"});
      // A completed share sheet is not proof that Files saved a second copy.
      return "Verified Full v4 backup retained privately on this device. Use the share sheet to save a separate copy to Files or another destination, then confirm it exists.";
    }catch(error){
      if(verified)throw new Error("Sharing did not complete. Your verified backup is kept privately on this device; a separate copy has not been confirmed.",{cause:error});
      throw error;
    }finally{
      // Keep verified backup in Documents, including if the share sheet is
      // dismissed. An explicit user action is needed to delete this backup.
      if(!verified&&localFile.exists)localFile.delete();
    }
  }
  const permission=await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
  if(!permission.granted)return "Backup canceled. Your memories and draft are kept.";
  const name="CasitaDex-full-"+new Date().toISOString().replace(/[:.]/g,"-")+".cdxe";
  let uri:string|undefined;
  const readback=new File(Paths.cache,backupTempName("check"));
  activeBackupTemps.add(readback.uri);
  try{
    uri=await FileSystem.StorageAccessFramework.createFileAsync(permission.directoryUri,name,"application/octet-stream");
    const file=new File(uri);
    // SAF FileHandle drops its ParcelFileDescriptor owner in this SDK. Each
    // append uses a scoped native stream so GC cannot close a live descriptor.
    const expected=await writeEngStreamV4(source.snapshot,reminders,source.read,source.hash,{write:async bytes=>{file.write(bytes,{append:true});}});
    await requireNativeCapacity(size+4_000_000);
    // Copy through native scoped streams, then index a private local file.
    await file.copy(readback);
    const checked=await openEngStreamCompatible(reader(readback),source.hash);
    if(checked.size!==expected.size||checked.headerHash!==await source.hash(new TextEncoder().encode(JSON.stringify(expected.snapshot)))||checked.source!=="Full v4"||JSON.stringify(checked.reminders)!==JSON.stringify(reminders))throw Error("Backup read-back verification failed");
    await recordVerifiedBackup();
    return "Full v4 backup saved and verified, including standalone reminders, unfinished draft and photos. Keep a second copy.";
  }catch(e){
    if(uri){try{await FileSystem.deleteAsync(uri,{idempotent:true});}catch{throw Error("Backup failed. An incomplete file may remain in the selected folder.");}}
    throw e;
  }finally{activeBackupTemps.delete(readback.uri);disposeCacheFile(readback);}
}
export async function pickEngBackup(){
  await cleanupStaleBackupTemps();
  const result=await DocumentPicker.getDocumentAsync({type:"*/*",copyToCacheDirectory:true,multiple:false});
  if(result.canceled)return null;
  const asset=result.assets[0];if(!asset)throw Error("No backup selected");
  let file=new File(asset.uri);
  let owned=isPickerCacheCopy(asset.uri,cacheUri());
  try{
    if(owned){
      const temporary=new File(Paths.cache,backupTempName("review"));
      await file.move(temporary);file=temporary;
      activeBackupTemps.add(file.uri);
    }
    assertStreamedBackupSize(file.size);
    const opened=await openEngStreamCompatible(reader(file),sha256Media);
    let disposed=false;
    return {...opened,dispose:()=>{if(disposed)return;disposed=true;if(owned){activeBackupTemps.delete(file.uri);disposeCacheFile(file);}}};
  }catch(error){if(owned){activeBackupTemps.delete(file.uri);disposeCacheFile(file);}throw error;}
}
export type EngStore=Awaited<ReturnType<typeof getEngStore>>;
export type EngBackup={snapshot:EngSnapshot;source:string;read:(path:string)=>Promise<Uint8Array>;reminders:import("./reminder-backup-v4").ReminderBackupSection|null;dispose:()=>void};

export async function getEngStorage(){
  const references=await(await getEngStore()).audit();
  const report=protectedStorageReport(references);
  return {free:await usableNativeSpace(),total:Paths.totalDiskSpace,thumbnailBytes:await (await import("./photo-thumbnail.native")).thumbnailStorageBytes(),...report};
}

export async function shareEngPhotos(preview:{text:string;photos:import('./media-manifest').MediaEntry[]}){
  const Sharing=await import('expo-sharing');
  if(!await Sharing.isAvailableAsync())throw Error('No sharing app is available. Your memory is kept.');
  const bytes=preview.photos.reduce((n,p)=>n+p.bytes,0)+new TextEncoder().encode(preview.text).length+4096;
  await requireNativeCapacity(bytes+4_000_000);
  const file=new File(Paths.cache,'CasitaDex-share-'+Date.now()+'.zip');file.create();
  try{const {writeShareZip}=await import('./eng-share');await writeShareZip(preview.text,preview.photos,async path=>mediaFileByPath(path).bytes(),sha256Media,async chunk=>file.write(chunk,{append:true}));await Sharing.shareAsync(file.uri,{mimeType:'application/zip',dialogTitle:'Share reviewed memory'});return 'Share sheet opened. Delivery is handled by the selected app.';}
  catch(e){if(file.exists)file.delete();throw e;}
  // Keep successful cache file available to the selected receiving app; Android may reclaim cache later.
}
export async function writeEngText(text:string,backup=false){
  const size=new TextEncoder().encode(text).length;await requireNativeCapacity(size*2+4_000_000);
  if(Platform.OS==="ios"){
    const name='CasitaDex-text-'+(backup?'backup-':'report-')+Date.now()+(backup?'.json':'.txt');
    const file=new File(Paths.document,name);
    let verified=false;
    try{
      file.create();file.write(text);
      if(await file.text()!==text)throw Error('Text export read-back failed');
      verified=true;
      const Sharing=await import('expo-sharing');
      if(!await Sharing.isAvailableAsync())throw Error('Sharing is unavailable');
      await Sharing.shareAsync(file.uri,{mimeType:backup?'application/json':'text/plain',UTI:backup?'public.json':'public.plain-text',dialogTitle:backup?'Save limited text backup':'Save readable text report'});
      return backup
        ?'Verified limited text backup retained on this device. Photos and reviewed photo-only memories are excluded. Confirm a separate copy exists at your chosen destination.'
        :'Verified text report retained on this device. It contains no photos and cannot restore your collection. Confirm a separate copy exists at your chosen destination.';
    }catch(error){
      if(verified)throw new Error('Sharing did not complete. Your verified text file is kept on this device; a separate copy has not been confirmed.',{cause:error});
      throw error;
    }finally{if(!verified&&file.exists)file.delete();}
  }
  const permission=await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();if(!permission.granted)return 'Text export canceled.';
  const uri=await FileSystem.StorageAccessFramework.createFileAsync(permission.directoryUri,'CasitaDex-text-'+(backup?'backup-':'report-')+Date.now()+(backup?'.json':'.txt'),backup?'application/json':'text/plain');
  try{await FileSystem.writeAsStringAsync(uri,text);if(await FileSystem.readAsStringAsync(uri)!==text)throw Error('Text export read-back failed');return backup?'Limited text backup saved and verified. Photos and the reviewed photo-only memories are excluded.':'Text report saved and verified. It contains no photos and cannot restore your collection.';}
  catch(e){await FileSystem.deleteAsync(uri,{idempotent:true});throw e;}
}

export async function listRetainedEngBackups():Promise<string[]>{
  if(Platform.OS!=="ios")return [];
  const names=await FileSystem.readDirectoryAsync(Paths.document.uri);
  return names.filter(name=>/^CasitaDex-full-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z\.cdxe$/.test(name)).sort().reverse();
}
export async function shareRetainedEngBackup(name:string):Promise<string>{
  if(Platform.OS!=="ios")throw Error("Retained backup sharing is available on iPhone.");
  if(!(await listRetainedEngBackups()).includes(name))throw Error("Saved backup is unavailable. Refresh the list.");
  const file=new File(Paths.document,name);
  // Reverify the entire archive before handing it to another app.
  await openEngStreamCompatible(reader(file),sha256Media);
  const Sharing=await import("expo-sharing");
  if(!await Sharing.isAvailableAsync())throw Error("Sharing is unavailable. Your saved backup is kept.");
  try{await Sharing.shareAsync(file.uri,{mimeType:"application/octet-stream",UTI:"public.data",dialogTitle:"Save retained CasitaDex backup"});}
  catch(error){throw new Error("Sharing did not complete. Your saved backup is kept. Try again.",{cause:error});}
  return "Share sheet opened for the selected backup. Your saved copy is kept; confirm a separate copy exists at your chosen destination.";
}

/** Only a named, explicitly confirmed private iOS archive may be removed. */
export async function deleteRetainedEngBackup(name:string):Promise<string>{
  if(Platform.OS!=="ios"||!(await listRetainedEngBackups()).includes(name))throw Error("Saved backup is unavailable. Refresh the list.");
  const file=new File(Paths.document,name);
  if(!file.exists)throw Error("Saved backup is unavailable. Refresh the list.");
  file.delete();
  return "Selected saved backup removed. Your current memories, photos and other backups are unchanged.";
}
