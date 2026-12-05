import type {DataV2,MemoryV2} from './sb20-contract';
import type {FindContext} from './find-context';
type Lifecycle=MemoryV2['lifecycle'];
export type SessionPin={lifecycle:Lifecycle;query:string;photosOnly:boolean;spaceId:string;categoryId:string;locationId:string};
let current:SessionPin|null=null;
// Module memory only. No file, database, backup, or entitlement changes.
export function readSessionPin():SessionPin|null{return current?{...current}:null;}
export function setSessionPin(pin:SessionPin):SessionPin{current={...pin};return {...current};}
export function clearSessionPin():void{current=null;}
export function pinPatch(pin:SessionPin,data:DataV2):Partial<FindContext>|null{
 if(pin.spaceId&&!data.spaces.some(x=>x.id===pin.spaceId))return null;
 if(pin.categoryId&&!data.categories.some(x=>x.id===pin.categoryId))return null;
 if(pin.locationId&&!(data.locations??[]).some(x=>x.id===pin.locationId&&(!pin.spaceId||x.spaceId===pin.spaceId)))return null;
 return {query:pin.query,photosOnly:pin.photosOnly,spaceId:pin.spaceId,categoryId:pin.categoryId,locationId:pin.locationId,page:0,y:0};
}
