import json, pathlib, sys, urllib.request, time
e=pathlib.Path(sys.argv[1])
for label,model in [('qwen','fa-qwen-coder-baseline:20261128'),('deepseek','deepseek-r1-14b-balanced:trial')]:
    prompt=(e/'local-independent-prompt.txt').read_text()
    request={'model':model,'prompt':prompt,'stream':False,'keep_alive':0,'options':{'num_ctx':4096,'num_predict':1200,'temperature':0.2}}
    (e/(label+'-request.json')).write_text(json.dumps(request))
    t=time.monotonic()
    try:
        with urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:11434/api/generate',data=json.dumps(request).encode(),headers={'Content-Type':'application/json'}),timeout=240) as r: raw=r.read()
        (e/(label+'-raw.json')).write_bytes(raw)
        obj=json.loads(raw)
        (e/(label+'-raw.md')).write_text(obj.get('response',''))
        print(label,'done_reason',obj.get('done_reason'),'seconds',round(time.monotonic()-t,1),flush=True)
    except Exception as ex:
        (e/(label+'-error.txt')).write_text(str(ex))
        print(label,str(ex),flush=True)
