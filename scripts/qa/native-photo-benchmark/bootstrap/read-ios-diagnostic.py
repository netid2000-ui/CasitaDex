"""Read only the fixed diagnostic key in dedicated synthetic iOS QA sandbox."""
import pathlib,sys,json,hashlib
p=pathlib.Path(sys.argv[1]);assert "CA587188-F36D-4256-B4E4-AABB9120397E" in str(p.resolve())
key="casitadex:sqlite-startup-diagnostics:v1"
for f in p.rglob("RCTAsyncLocalStorage_V1/manifest.json"):
 m=json.loads(f.read_text())
 if key not in m:continue
 v=m[key]
 if v is None:v=(f.parent/hashlib.md5(key.encode()).hexdigest()).read_text()
 j=json.loads(v);assert j["version"]==1 and 1<=len(j["events"])<=8
 for row in j["events"]:assert set(row)<= {"owner","phase","kind","code","queuedMs","elapsedMs"}
 print(json.dumps(j,indent=2));break
else:raise SystemExit("Diagnostic key not found")
