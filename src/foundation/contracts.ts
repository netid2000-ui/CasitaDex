/** Form policy (length in UTF-16 units) stays with each caller. */
export function requiredText(value:unknown,max=Number.MAX_SAFE_INTEGER){
 if(typeof value!=='string'||!Number.isSafeInteger(max))return false;
 const size=value.trim().length;
 return size>0&&size<=max;
}
export function wholeInput(value:unknown,min:number,max:number){
 if(typeof value!=='string'||!/^\d+$/.test(value.trim()))return null;
 const n=Number(value);
 return [n,min,max].every(Number.isSafeInteger)&&n>=min&&n<=max?n:null;
}
/** Unsigned network-order framing. Hosts own schema and payload checks. */
export function frameSize(length:number){
 if(!Number.isSafeInteger(length)||length<0||length>0xffffffff)throw Error('Invalid export size');
 const bytes=new Uint8Array(4);
 new DataView(bytes.buffer).setUint32(0,length,false);
 return bytes;
}
export function frameFits(length:number,limit:number,available:number,min=0){
 return [length,limit,available,min].every(Number.isSafeInteger)&&min>=0&&length>=min&&
  length<=0xffffffff&&length<=limit&&length<=available;
}
