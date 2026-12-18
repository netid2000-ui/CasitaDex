// Each host supplies its own full ownership boundary before reconciliation.
export function belongsTo(data:unknown, expected:Record<string,string|number>):data is Record<string,unknown>{
 if(!data||typeof data!=='object'||Array.isArray(data))return false;
 const fields=Object.entries(expected);
 return fields.length>0&&fields.every(([key,value])=>
  (typeof value==='string'?value.trim().length>0:Number.isSafeInteger(value))&&
  Object.prototype.hasOwnProperty.call(data,key)&&(data as Record<string,unknown>)[key]===value);
}
