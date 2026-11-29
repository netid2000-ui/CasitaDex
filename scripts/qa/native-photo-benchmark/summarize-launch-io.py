"""Summarize Xcode Instruments target-only FsSyscall XML, not end-to-end UI latency."""
import collections,json,pathlib,sys,xml.etree.ElementTree as ET
root=ET.parse(sys.argv[1]).getroot()
ids={x.get('id'):x for x in root.iter() if x.get('id')}
def resolve(x): return ids.get(x.get('ref'),x)
def v(x):return resolve(x).text or ''
def f(x):
 x=resolve(x);return x.get('fmt') or x.text or ''
rows=root.findall('.//row')
media=[r for r in rows if len(r)>22 and '/casitadex-media-v2/media/' in f(r[17])]
reads=[r for r in media if f(r[3])=='read']
expected=json.loads(pathlib.Path(sys.argv[2]).read_text())
hashfiles={pathlib.Path(x['path']).name for x in expected['media']}
observed={pathlib.Path(f(x[17])).name for x in reads}
o={'target_fs_rows':len(rows),'media_syscalls':dict(collections.Counter(f(x[3]) for x in media)),'logical_read_bytes':sum(int(v(x[22])) for x in reads),'unique_media_files_read':len(observed),'expected_files':len(hashfiles),'exact_filename_set':observed==hashfiles,'expected_media_bytes':expected['bytes'],'first_media_operation_trace_s':min(int(v(x[0])) for x in media)/1e9 if media else None,'last_media_operation_trace_s':max(int(v(x[0]))+int(v(x[1])) for x in media)/1e9 if media else None,'sum_read_syscall_durations_s':sum(int(v(x[1])) for x in reads)/1e9,'sqlite_path_rows':sum(len(r)>17 and 'casitadex-development-v1.db' in f(r[17]) for r in rows)}
print(json.dumps(o,indent=2))
