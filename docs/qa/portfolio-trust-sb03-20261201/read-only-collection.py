import sqlite3,sys,hashlib,json
from pathlib import Path
p=Path(sys.argv[1]); c=sqlite3.connect(p.resolve().as_uri()+'?mode=ro',uri=True); names=[r[0] for r in c.execute("select name from sqlite_master where type='table' order by name")];out={}
for name in names:
 if name=='eng_state_v2' or 'reminder' in name.lower():
  q='"'+name.replace('"','""')+'"'; rows=c.execute('select * from '+q).fetchall(); out[name]={'rows':len(rows),'sha256':hashlib.sha256(json.dumps(rows,sort_keys=True,default=str).encode()).hexdigest()}
print(json.dumps(out,sort_keys=True))
