// Only search fields explicitly selected by the host after domain filtering.
export function matchField(fields: readonly (readonly string[])[], term:string, mode:'model'|'substring'){
 const needle=term.normalize('NFC');
 return fields.findIndex(field=>field.some(value=>{
  const word=value.normalize('NFC');
  if(mode==='substring')return word.includes(needle);
  return /\d/.test(needle)?word===needle:word.startsWith(needle);
 }));
}
