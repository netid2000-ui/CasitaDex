/** Focus-scoped read publication and command ownership for Home. */
export type HomeRead = {focus:number; sequence:number};
export type HomeCommand = {focus:number; sequence:number};
export type DraftIdentity = {id:string; checkpoint:number};
export function sameHomeDraft(a:DraftIdentity|null|undefined,b:DraftIdentity|null|undefined){
 return !!a&&!!b&&a.id===b.id&&a.checkpoint===b.checkpoint;
}
export function createHomeRefreshGate(){
 let focus=0,active=false,readSequence=0,commandSequence=0,command:HomeCommand|null=null;
 return {
  enter(){active=true;focus++;command=null;return focus;},
  leave(owner:number){if(active&&focus===owner){active=false;command=null;}},
  isFocused(owner:number){return active&&focus===owner;},
  beginRead(owner:number):HomeRead{return {focus:owner,sequence:active&&focus===owner?++readSequence:-1};},
  isCurrentRead(read:HomeRead){return active&&read.focus===focus&&read.sequence===readSequence;},
  beginCommand():HomeCommand|null{if(!active||command)return null;command={focus,sequence:++commandSequence};return command;},
  ownsCommand(owner:HomeCommand){return active&&command===owner&&focus===owner.focus;},
  finishCommand(owner:HomeCommand){if(active&&command===owner&&focus===owner.focus){command=null;return true;}return false;},
  hasCommand(){return active&&command!==null;},
 };
}
