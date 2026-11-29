"""Copy compact, synthetic-only benchmark evidence; large logs stay on external SSD."""
from pathlib import Path
import shutil,sys,hashlib,json
src=Path(sys.argv[1]);dst=Path(sys.argv[2]);dst.mkdir(parents=True,exist_ok=True)
def copy(p,q):
    q.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,q)
    if q.name=="android-identity.txt":q.write_bytes(q.read_bytes().replace(b"\r\n",b"\n"))
for n in [20,50,100]:
    copy(src/f'fixture-{n}'/'manifest.json',dst/f'fixture-{n}-manifest.json')
for run in sorted(src.glob('maestro-*-*-r*')):
    target=dst/run.name;target.mkdir(exist_ok=True)
    for name in ['test.txt','result.xml','seed.txt','exit-code.txt','audit.json','audit-error.txt','host-load-before.txt','host-load-after.txt','installed-db-sha.txt']:
        if (run/name).is_file():copy(run/name,target/name)
    for f in run.rglob('commands.json'):copy(f,target/'commands.json')
    for f in run.rglob('manifest.json'):copy(f,target/'maestro-manifest.json')
    for f in run.rglob('step-*.json'):copy(f,target/'failure-hierarchy'/f.name)
    # Screenshot evidence for actual rendered pixels, retained at original size.
    if run.name in ('maestro-ios-100-r1','maestro-ios-20-r3','maestro-android-100-r1','maestro-android-100-r2'):
        for f in run.rglob('*.png'):
            if f.parent.name in ('takeScreenshot','screenshots'):copy(f,target/'screenshots'/f.name)
for n in ['summary.json','summary.tsv','tools-and-identity.txt','claude-prompt.txt','claude-raw.txt','claude-url.txt','claude-peer-prompt.txt','claude-peer-raw.txt','qwen-prompt.txt','qwen-review.txt','qwen-raw.json','qwen-models.txt','qwen-status.txt','ios-20-r3-app-log.txt','android-identity.txt']:
    if (src/n).is_file() and (src/n).stat().st_size>0:copy(src/n,dst/n)
for f in sorted(src.glob('review-*-*.jpg')):copy(f,dst/f.name)
for run in sorted(src.glob('retry-ios-*')):
    for name in ['test.txt','result.xml','exit-code.txt']:
        if (run/name).is_file():copy(run/name,dst/run.name/name)
    for f in run.rglob('commands.json'):copy(f,dst/run.name/'commands.json')
    for f in run.rglob('*.png'):
        if f.parent.name in ('takeScreenshot','screenshots'):copy(f,dst/run.name/'screenshots'/f.name)
entries=[]
for p in sorted(dst.rglob('*')):
    if p.is_file() and p.name!='SHA256SUMS.txt':entries.append(f'{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.relative_to(dst)}')
(dst/'SHA256SUMS.txt').write_text('\n'.join(entries)+'\n')
