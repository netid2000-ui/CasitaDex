"""QA17 draft native screening; scoped to dedicated synthetic emulator only."""
import pathlib, subprocess, sys, time, re, xml.etree.ElementTree as ET, json
out=pathlib.Path(sys.argv[1]); assert str(out).startswith('/Volumes/FA-Development/Designs-by-FA/QA-Evidence/next-team-superbatch-')
serial='emulator-5584'; bid='com.designsbyfa.casitadex.platformqa'
def adb(*args, binary=False):
 p=subprocess.run(['adb','-P','5038','-s',serial,*args],capture_output=True,timeout=30)
 assert p.returncode==0,(p.stdout+p.stderr).decode(errors='replace')
 return p.stdout if binary else p.stdout.decode(errors='replace').strip()
assert adb('emu','avd','name').splitlines()[0]=='CDNativePhotoBenchmarkQA'
apk=adb('shell','pm','path',bid).splitlines()[0].removeprefix('package:')
assert adb('shell','sha256sum',apk).split()[0]=='7c13271385d903a81490d3f4f2618c5ef1dba5a59d662e6030fbd5df4a82123c'
def nodes():
 adb('shell','uiautomator','dump','/sdcard/cd-next-draft.xml')
 return list(ET.fromstring(adb('shell','cat','/sdcard/cd-next-draft.xml')).iter('node'))
def bounds(x):return list(map(int,re.findall(r'\d+',x.get('bounds',''))))
def find(pat,cls=None,timeout=20,scroll=False):
 t=time.monotonic()+timeout
 while time.monotonic()<t:
  try: current=nodes()
  except (AssertionError,ET.ParseError):
   time.sleep(.7);continue
  for n in current:
   if cls and n.get('class')!=cls:continue
   if not any(re.fullmatch(pat,n.get(k,''),re.IGNORECASE) for k in ('text','content-desc')):continue
   a,b,c,d=bounds(n)
   if c>a and d>b and n.get('enabled')=='true':return n
  if scroll:adb('shell','input','swipe','500','1640','500','850','380')
  time.sleep(.7)
 raise RuntimeError('Not visible: '+pat+' '+str(cls))
def tap(pat,cls=None,scroll=False):
 a,b,c,d=bounds(find(pat,cls,scroll=scroll));adb('shell','input','tap',str((a+c)//2),str((b+d)//2))
def shot(n):(out/(n+'.png')).write_bytes(adb('exec-out','screencap','-p',binary=True))
def step(name,fn):
 try:fn();res={'step':name,'status':'PASS'}
 except Exception as ex:res={'step':name,'status':'FAIL','detail':str(ex)}
 with (out/'steps.jsonl').open('a') as f:f.write(json.dumps(res)+'\n')
 print(res,flush=True)
 if res['status']!='PASS':shot('failure');sys.exit(2)
if '--resume-existing' in sys.argv:
 step('Resume persisted draft after previous restart',lambda:(tap('Resume draft'),find('QA Next Synthetic Draft','android.widget.EditText',scroll=True),shot('resumed')))
 step('Cancel without modifying saved records',lambda:(tap('Cancel'),find('Search Memories'),shot('home-after')))
 sys.exit(0)
adb('shell','am','force-stop',bid); adb('shell','am','start','-n',bid+'/.MainActivity')
step('Home',lambda:find('Search Memories'))
step('Synthetic collection',lambda:(tap('Search Memories'),find('(20|50|100) results'),shot('fixture-count'),tap('Home')))
step('Open Add Memory',lambda:(tap('Add Memory'),find('Memory name.*'),shot('before-scroll')))
step('Reach actual Android EditText',lambda:(tap('Memory name.*','android.widget.EditText',scroll=True),shot('focused-input')))
step('Type synthetic draft',lambda:(adb('shell','input','text','QA%sNext%sSynthetic%sDraft'),find('QA Next Synthetic Draft','android.widget.EditText'),shot('entered')))
step('Cancel and keep draft',lambda:(adb('shell','input','keyevent','4'),tap('Cancel'),find('Search Memories')))
step('Resume persisted draft',lambda:(adb('shell','am','force-stop',bid),adb('shell','am','start','-n',bid+'/.MainActivity'),find('Search Memories'),tap('Add Memory'),tap('Resume draft'),find('QA Next Synthetic Draft','android.widget.EditText',scroll=True),shot('resumed')))
step('Cancel without changing saved records',lambda:(tap('Cancel'),find('Search Memories')))
