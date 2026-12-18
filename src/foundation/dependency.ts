type Part = { id:string; version:string; requires:Readonly<Record<string,string>> };

export function dependencyStatus(parts:readonly Part[]):string {
  const index = new Map(parts.map(part=>[part.id,part]));
  if(index.size!==parts.length)return 'Duplicate part';
  const ready = new Set<string>();
  for(const part of parts){
    for(const [id,version] of Object.entries(part.requires)){
      const dep=index.get(id);
      if(!dep)return 'Missing dependency';
      if(dep.version!==version)return 'Version mismatch';
    }
  }
  while(ready.size<index.size){
    const previous=ready.size;
    for(const part of parts){
      if(Object.keys(part.requires).every(id=>ready.has(id)))ready.add(part.id);
    }
    if(previous===ready.size)return 'Dependency cycle';
  }
  return 'Compatible';
}
