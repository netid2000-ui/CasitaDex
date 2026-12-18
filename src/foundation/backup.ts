// Framing only. Hosts must still validate schema, attachments and restore intent.
export function encodeRecord(value:unknown,limit:number,message:string,pretty=false){
 const text=JSON.stringify(value,null,pretty?2:undefined);
 if(!text||!Number.isSafeInteger(limit)||limit<1||text.length>limit)throw Error(message);
 const bytes=new TextEncoder().encode(text);
 if(bytes.length>limit)throw Error(message);
 return {text,bytes};
}
export function decodeRecord(bytes:Uint8Array,length:number,limit:number):unknown{
 if(!Number.isSafeInteger(limit)||!Number.isSafeInteger(length)||length<1||length>limit||bytes.length!==length)
  throw Error('Incomplete or oversized backup');
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
