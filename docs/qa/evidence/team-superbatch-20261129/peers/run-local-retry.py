import json, pathlib, sys, urllib.request, time
e=pathlib.Path(sys.argv[1])
for label,model,filename in [('deepseek-retry','deepseek-r1-14b-balanced:trial','deepseek-retry-prompt.txt'),('qwen-challenge','fa-qwen-coder-baseline:20261128','qwen-challenge-prompt.txt')]:
    prompt=(e/filename).read_text()
    request={'model':model,'prompt':prompt,'stream':True,'keep_alive':0,'options':{'num_ctx':2048,'num_predict':280,'temperature':0.1}}
    (e/(label+'-request.json')).write_text(json.dumps(request))
    output=[]; done=False
    try:
        with urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:11434/api/generate',data=json.dumps(request).encode(),headers={'Content-Type':'application/json'}),timeout=80) as r, (e/(label+'-raw.jsonl')).open('wb') as f:
            start=time.monotonic()
            for row in r:
                f.write(row);f.flush()
                obj=json.loads(row);output.append(obj.get('response',''))
                if obj.get('done'):done=True;break
                if time.monotonic()-start>95:break
    except Exception as ex:
        (e/(label+'-error.txt')).write_text(str(ex))
    (e/(label+'-raw.md')).write_text(''.join(output))
    (e/(label+'-status.txt')).write_text('completed='+str(done)+'\n')
    print(label,done,flush=True)
