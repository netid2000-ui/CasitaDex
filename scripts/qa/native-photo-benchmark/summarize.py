"""Extract native automation-observed bounds, never app-only timings."""
import json, sys, pathlib
root=pathlib.Path(sys.argv[1])
rows=[]
for f in sorted(root.glob('maestro-*-*-r*/**/commands.json')):
    run=f.relative_to(root).parts[0]
    commands=json.loads(f.read_text())
    c=[x for x in commands if next(iter(x['command'])) not in ('defineVariablesCommand','applyConfigurationCommand')]
    def val(x):
        d=next(iter(x['metadata'].get('evaluatedCommand',x['command']).values()))
        selector=d.get('selector',{})
        condition=d.get('condition',{})
        return selector.get('textRegex') or next(iter(condition.values()),{}).get('textRegex') or selector.get('idRegex') or next(iter(condition.values()),{}).get('idRegex') or d.get('text') or d.get('point') or ''
    def kind(x): return next(iter(x['command']))
    def record(name,start,end):
        span=c[start:end+1];status='PASS' if all(x['metadata']['status']=='COMPLETED' for x in span) else 'FAIL'
        a,b=span[0]['metadata'],span[-1]['metadata']
        rows.append(dict(run=run,case=name,status=status,ms=b['timestamp']+b.get('duration',0)-a['timestamp'] if status=='PASS' else None,first=a['sequenceNumber'],last=b['sequenceNumber'],source=str(f.relative_to(root))))
    # Every actionable step gets a timing to its first assertion, with an explicit
    # exception for cold launch (first visible + separate load-row/error checks).
    seen={}
    for i,x in enumerate(c):
        k=kind(x);v=val(x)
        if k=='launchAppCommand':
            for name,j in [('cold-launch-home-visible',i+1),('cold-launch-no-loading-or-retry',i+3)]:
                if j<len(c):record(name,i,j)
        elif k in ('tapOnElement','inputTextCommand'):
            j=i+1
            if j>=len(c) or kind(c[j])!='assertConditionCommand':continue
            while j+1<len(c) and kind(c[j+1])=='assertConditionCommand':j+=1
            destination=val(c[j]);name=(v or 'find-query')+' -> '+destination
            if v=='Home' and 'Loading saved memories' in destination:name='quiet-home-return (sampled)'
            if v=='Search Memories':name='Find open to verified result count'
            if v=='Add Photo Memory' and 'Resume draft' in destination:name='Add Photo Memory -> draft alert'
            if v=='Discard draft and start new':name='Discard exact draft -> photo editor'
            if v.startswith('View photo 1 of'):name='Photo viewer first with no sampled error'
            if v=='Next photo':name='Photo viewer next with no sampled error'
            if v=='Cancel' and 'Loading saved memories' in destination:name='Cancel -> quiet Home (sampled)'
            seen[name]=seen.get(name,0)+1
            record(name+' #'+str(seen[name]),i,j)
out=root/'summary.json';out.write_text(json.dumps(rows,indent=2)+'\n')
print('run\tcase\tstatus\tms')
for x in rows:print(x['run'],x['case'],x['status'],x['ms'],sep='\t')
