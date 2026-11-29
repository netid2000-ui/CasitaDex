import subprocess as s,time,re,xml.etree.ElementTree as ET,pathlib,sys
serial='R5GL83X0K3N'
adb=['adb','-s',serial]
def run(*args):return s.check_output(adb+list(args),stderr=s.STDOUT)
def focus(pkg):return pkg in run('shell','dumpsys','window').decode().split('mCurrentFocus=')[-1].splitlines()[0]
def wait_focus(pkg):
 for _ in range(8):
  if focus(pkg):return
  time.sleep(1)
 raise RuntimeError('Expected isolated QA app is not foreground')
def tree(pkg):
 wait_focus(pkg)
 run('shell','uiautomator','dump','/sdcard/fa-uiux-acceptance.xml')
 raw=run('shell','cat','/sdcard/fa-uiux-acceptance.xml')
 return ET.fromstring(raw),raw
def lookup(pkg,regex):
 root,raw=tree(pkg)
 for n in root.iter('node'):
  if n.get('package')!=pkg:continue
  if re.search(regex,n.get('text',''),re.I) or re.search(regex,n.get('content-desc',''),re.I) or re.search(regex,n.get('resource-id',''),re.I):
   nums=list(map(int,re.findall(r'\d+',n.get('bounds',''))))
   if len(nums)==4 and nums[2]>nums[0] and nums[3]>nums[1]:return n,nums
 return None
def tap(pkg,regex):
 for _ in range(3):
  result=lookup(pkg,regex)
  if result:
   n,b=result;run('shell','input','tap',str((b[0]+b[2])//2),str((b[1]+b[3])//2));time.sleep(1.2);return
  time.sleep(1)
 raise RuntimeError('Control not found: '+regex)
def present(pkg,regex):
 for _ in range(3):
  if lookup(pkg,regex):return
  time.sleep(1)
 raise RuntimeError('Expected control/state not found: '+regex)
def capture(pkg,name):
 wait_focus(pkg)
 pathlib.Path(name+'.png').write_bytes(run('exec-out','screencap','-p'))
 pathlib.Path(name+'.xml').write_bytes(tree(pkg)[1])
def launch(pkg):
 run('shell','monkey','-p',pkg,'1');time.sleep(3);wait_focus(pkg)
app=sys.argv[1];pkg={'CD':'com.designsbyfa.casitadex.platformqa','EC':'com.designsbyfa.eventcommand.researchqa'}[app]
launch(pkg)
capture(pkg,app+'-option-c-samsung-home')
if app=='CD':
 present(pkg,r'^Search Memories$')
 tap(pkg,r'^Search Memories$')
 present(pkg,r'find-query|^Search memories$')
 capture(pkg,'CD-option-c-samsung-find')
 tap(pkg,r'^Home$')
 present(pkg,r'^Search Memories$')
 tap(pkg,r'^Add Reminder$')
 present(pkg,r'Reminder title \(Required\)')
 capture(pkg,'CD-option-c-samsung-reminder')
 tap(pkg,r'^Cancel$')
 present(pkg,r'^Search Memories$')
 tap(pkg,r'^Add Memory$')
 # Do not alter any preexisting physical-device QA draft.
 if lookup(pkg,r'Unfinished memory'):
  capture(pkg,'CD-option-c-samsung-existing-confirmation')
  tap(pkg,r'^Cancel$')
 else:
  present(pkg,r'Memory name \(Required\)')
  capture(pkg,'CD-option-c-samsung-memory')
  tap(pkg,r'^Cancel$')
 present(pkg,r'^Search Memories$')
 print('PASS: actual Samsung Home -> Find -> Home -> Add Reminder -> Home -> Add Memory (or existing draft confirmation) -> Home; no record edited.')
else:
 present(pkg,r'QA Option A Samsung')
 tap(pkg,r'^Preview guest copy$')
 present(pkg,r'Guest (copy|preview)|Preview guest copy')
 capture(pkg,'EC-acceptance-samsung-preview')
 print('PASS: actual Samsung dark QA event Home -> guest preview only; no message sent.')
