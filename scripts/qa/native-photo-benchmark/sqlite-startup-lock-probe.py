"""Benign synthetic SQLite concurrency experiment, not a native Expo reproduction."""
import pathlib,sys,sqlite3,threading,time,json
root=pathlib.Path(sys.argv[1]);root.mkdir()
out=[]
for mode in ('DELETE','WAL'):
 for order in ('timeout-last','timeout-first','serialized'):
  f=root/(mode+'-'+order+'.sqlite')
  c=sqlite3.connect(f);assert c.execute('PRAGMA journal_mode='+mode).fetchone()[0]==mode.lower()
  c.execute('CREATE TABLE sample(id INTEGER PRIMARY KEY)');c.commit();c.close()
  acquired=threading.Event();release=threading.Event()
  def writer():
   d=sqlite3.connect(f);d.execute('BEGIN IMMEDIATE');d.execute('INSERT INTO sample VALUES(1)');acquired.set();release.wait(3);d.commit();d.close()
  t=threading.Thread(target=writer);t.start();assert acquired.wait(2)
  timer=threading.Timer(.25,release.set);timer.start()
  if order=='serialized':
   release.set();t.join()
  d=sqlite3.connect(f,timeout=0);start=time.monotonic();error=None;step=None
  seq=['PRAGMA foreign_keys=ON','PRAGMA journal_mode=WAL','PRAGMA synchronous=FULL','PRAGMA busy_timeout=3000']
  if order in ('timeout-first','serialized'):seq=['PRAGMA busy_timeout=3000']+seq[:-1]
  try:
   for step in seq:d.execute(step).fetchall()
   step='CREATE TABLE IF NOT EXISTS reminders(id INTEGER PRIMARY KEY)';d.execute(step)
   d.commit()
  except sqlite3.Error as exc:error=str(exc)
  finally:
   d.close();release.set();t.join();timer.cancel()
  verify=sqlite3.connect(f);assert verify.execute('SELECT count(*) FROM sample').fetchone()[0]==1;verify.close()
  out.append({'initial_mode':mode,'order':order,'failed_at':step if error else None,'error':error,'elapsed_s':round(time.monotonic()-start,3),'preserved_row':True})
print(json.dumps({'sqlite_version':sqlite3.sqlite_version,'scope':'Mac host harness only; synthetic database, competing writer, no Expo/native inference','cases':out},indent=2))
