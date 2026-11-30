"""Benign QA17 native UI screening, only disposable benchmark AVD. No physical device."""
import json, subprocess, sys, time, re, pathlib, xml.etree.ElementTree as ET
root=pathlib.Path(sys.argv[1]); n=int(sys.argv[2]); out=root/f'manual-android-{n}'
assert n in (20,50,100) and str(root).startswith('/Volumes/FA-Development/Designs-by-FA/QA-Evidence/')
out.mkdir(exist_ok=False); serial='emulator-5584'; bid='com.designsbyfa.casitadex.platformqa'
def adb(*args, binary=False):
    p=subprocess.run(['adb','-s',serial,*args],capture_output=True,timeout=20)
    if p.returncode:
        subprocess.run(['adb','--one-device',serial,'start-server'],capture_output=True,timeout=10)
        identity=subprocess.check_output(['adb','-s',serial,'emu','avd','name'],text=True,timeout=10).splitlines()[0]
        assert identity=='CDNativePhotoBenchmarkQA'
        p=subprocess.run(['adb','-s',serial,*args],capture_output=True,timeout=20)
    assert p.returncode==0,p.stderr.decode(errors='replace')
    return p.stdout if binary else p.stdout.decode(errors='replace').strip()
assert adb('emu','avd','name').splitlines()[0]=='CDNativePhotoBenchmarkQA'
apk=adb('shell','pm','path',bid).splitlines()[0].removeprefix('package:')
assert adb('shell','sha256sum',apk).split()[0]=='7c13271385d903a81490d3f4f2618c5ef1dba5a59d662e6030fbd5df4a82123c'
def tree():
    for _ in range(3):
        try:
            adb('shell','uiautomator','dump','/sdcard/cd-team-bench.xml')
            return list(ET.fromstring(adb('shell','cat','/sdcard/cd-team-bench.xml')).iter('node'))
        except Exception: time.sleep(.5)
    raise RuntimeError('Hierarchy unavailable')
def labels(ns): return [x for node in ns for x in (node.get('text',''),node.get('content-desc','')) if x]
def find(ns,pat):
    return next((node for node in ns if any(re.fullmatch(pat,x) for x in (node.get('text',''),node.get('content-desc','')) if x)),None)
def wait(pat, absent=None, timeout=30):
    end=time.monotonic()+timeout
    while time.monotonic()<end:
        ns=tree()
        if find(ns,pat) is not None and (not absent or find(ns,absent) is None):return ns
        time.sleep(.5)
    raise RuntimeError(f'Not found {pat} / absent {absent}')
def tap(pat):
    node=find(wait(pat),pat); a,b,c,d=map(int,re.findall(r'\d+',node.get('bounds','')))
    adb('shell','input','tap',str((a+c)//2),str((b+d)//2))
def shot(name): (out/(name+'.png')).write_bytes(adb('exec-out','screencap','-p',binary=True))
def case(name,fn):
    start=time.monotonic()
    try:
        fn(); status='PASS'; detail=''
    except Exception as ex:
        status='FAIL';detail=str(ex)
    with (out/'samples.jsonl').open('a') as f:
        f.write(json.dumps({'case':name,'status':status,'ms':round(1000*(time.monotonic()-start)),'detail':detail})+'\n')
    print(n,name,status,detail,flush=True)
    if status!='PASS':
        try:shot('failure-'+re.sub(r'[^a-z0-9]','-',name.lower()))
        except Exception: pass
        raise RuntimeError(name)
quiet=lambda:wait('Search Memories',absent='Loading saved memories.*|Retry loading memories')
try:
    adb('shell','am','force-stop',bid)
    case('process-cold home visible',lambda:(adb('shell','am','start','-n',bid+'/.MainActivity'),wait('Search Memories')))
    case('quiet home sampled',quiet)
    case('Add Reminder cancel return',lambda:(tap('Add Reminder'),wait('Reminder title.*'),tap('Cancel'),quiet()))
    case('Find verified count',lambda:(tap('Search Memories'),wait(str(n)+' results'),shot('full-find')))
    case('Find selective query',lambda:(tap('Search memories.*'),adb('shell','input','text','Benchmark%sitem%s001'),wait('1 result'),adb('shell','input','keyevent','4'),shot('find-one')))
    case('Home quiet refocus',lambda:(tap('Home'),quiet()))
    case('photo gallery',lambda:(tap('Photos'),wait('View photo 1 of Benchmark item 001 full screen'),shot('gallery')))
    case('photo viewer first',lambda:(tap('View photo 1 of Benchmark item 001 full screen'),wait('Photo 1 of 2.*',absent='Unable to display this photo.*'),shot('photo-one')))
    case('photo viewer next',lambda:(tap('Next photo'),wait('Photo 2 of 2.*',absent='Unable to display this photo.*'),shot('photo-two')))
    case('photo viewer close',lambda:(tap('Close photo'),wait('View photo 1 of Benchmark item 001 full screen')))
    case('Add Memory draft',lambda:(tap('Home'),quiet(),tap('Add Memory'),wait('Memory name.*'),tap('Memory name.*'),adb('shell','input','text','Benchmark%ssynthetic%sdraft'),wait('.*Benchmark synthetic draft.*'),shot('draft')))
    case('draft cancel and resume',lambda:(tap('Cancel'),quiet(),tap('Add Memory'),tap('Resume draft'),wait('.*Benchmark synthetic draft.*'),shot('draft-resumed')))
    case('cancel draft back',lambda:(tap('Cancel'),quiet()))
    case('discard only synthetic draft',lambda:(tap('Add Photo Memory'),tap('Discard draft and start new'),wait('Memory name.*',absent='.*Benchmark synthetic draft.*'),tap('Cancel'),quiet()))
except Exception:
    sys.exit(2)
