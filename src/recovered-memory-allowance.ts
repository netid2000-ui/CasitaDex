import { FREE_MEMORY_LIMIT, countedMemories, type ArchiveRecoveryKind } from "./plus-memory-limit.ts";
import type { EngSnapshot } from "./eng-types.ts";

/** Local policy metadata, never exported or imported as entitlement. Only previously
 * counted identities from the reviewed full replacement are eligible. */
export function initialRecoveredIds(snapshot:EngSnapshot,kind:ArchiveRecoveryKind):string[]{
  if(kind!=="full"||countedMemories(snapshot.data.memories)<=FREE_MEMORY_LIMIT)return [];
  return snapshot.data.memories.filter(m=>m.lifecycle!=="recently_deleted").map(m=>m.id);
}
export function retainedRecoveredIds(snapshot:EngSnapshot,ids:readonly string[]):string[]{
  const retained=new Set(snapshot.data.memories.map(m=>m.id));
  return [...new Set(ids)].filter(id=>retained.has(id));
}
/** Ordinary slots are used first for any noneligible restores; above the Free
 * limit only recorded recovered identities may return within the retained ceiling. */
export function withinRecoveredAllowance(snapshot:EngSnapshot,additions:readonly string[],ids:readonly string[]):boolean{
  const current=countedMemories(snapshot.data.memories);
  const eligible=new Set(retainedRecoveredIds(snapshot,ids));
  const ordinary=additions.filter(id=>!eligible.has(id)).length;
  return eligible.size>FREE_MEMORY_LIMIT&&
    current+ordinary<=Math.max(current,FREE_MEMORY_LIMIT)&&
    current+additions.length<=eligible.size;
}
