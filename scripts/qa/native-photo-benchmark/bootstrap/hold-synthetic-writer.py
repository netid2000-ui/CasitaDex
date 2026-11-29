"""Hold a read/write lock without mutating a dedicated synthetic simulator fixture."""
import json,sqlite3,pathlib,sys,time
db,receipt=map(pathlib.Path,sys.argv[1:3]);seconds=int(sys.argv[3])
assert 'CA587188-F36D-4256-B4E4-AABB9120397E' in str(db.resolve()) and db.name=='casitadex-development-v1.db'
assert 1<=seconds<=10
c=sqlite3.connect(db,timeout=1)
try:
 s=json.loads(c.execute('SELECT payload FROM eng_state_v2 WHERE slot=1').fetchone()[0])
 assert len(s['data']['memories'])==20 and all(x['id'].startswith('bench_') for x in s['data']['memories'])
 assert c.execute('PRAGMA journal_mode').fetchone()[0]=='delete'
 c.execute('BEGIN IMMEDIATE')
 receipt.write_text('synthetic lock held; no row changes\n')
 time.sleep(seconds)
 c.rollback()
finally:c.close()
