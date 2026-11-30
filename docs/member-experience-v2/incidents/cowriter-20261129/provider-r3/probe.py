import datetime, hashlib, json, pathlib, re, subprocess, sys, urllib.parse, urllib.request, urllib.error
root=pathlib.Path(__file__).parent
label=sys.argv[1]
assert label in ['initial','fixed']
result_path=root/(label+'-result.json')
assert not result_path.exists(), 'Never repeat a consumed provider probe'
budget_path=root/'budget.json'
budget=json.loads(budget_path.read_text(encoding='utf-8')) if budget_path.exists() else {'maxRequests':2,'maxRequestBytes':25000,'maxOutputTokensEach':32,'calls':[]}
assert len(budget['calls'])<2 and label not in budget['calls']
azure=r'C:\Program Files\Microsoft SDKs\Azure\CLI2\python.exe'
def az(*args):
    p=subprocess.run([azure,'-m','azure.cli',*args],capture_output=True,text=True)
    if p.returncode: raise RuntimeError('Existing authorized Azure configuration lookup failed; no secret output')
    return json.loads(p.stdout)
app=az('containerapp','show','-n','rooted-api','-g','rooted_study_app','-o','json')
entries={e['name']:e for e in app['properties']['template']['containers'][0]['env']}
def setting(name):
    entry=entries.get(name,{})
    ref=entry.get('secretRef')
    if not ref:return entry.get('value')
    assert re.fullmatch('[a-z0-9-]+',ref)
    values=az('containerapp','secret','list','-n','rooted-api','-g','rooted_study_app','--show-values','--query',"[?name=='"+ref+"'].{value:value}",'-o','json')
    assert len(values)==1 and values[0].get('value')
    return values[0]['value']
endpoint=urllib.parse.urlparse(setting('AZURE_OPENAI_ENDPOINT'))
assert endpoint.scheme=='https' and re.fullmatch(r'[a-z0-9-]+\.(openai\.azure\.com|cognitiveservices\.azure\.com|services\.ai\.azure\.com)',endpoint.hostname)
assert not endpoint.username and not endpoint.password and not endpoint.port and not endpoint.query and not endpoint.fragment
assert endpoint.path in ['','/','/openai/v1','/openai/v1/']
model=setting('AZURE_OPENAI_ROUTINE_DEPLOYMENT') or setting('AZURE_OPENAI_DEPLOYMENT')
assert model and re.fullmatch(r'[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}',model)
key=setting('AZURE_OPENAI_API_KEY');assert key
body=json.loads((root/(label+'-request.json')).read_text(encoding='utf-8'))
body['model']=model
assert body['store'] is False and body['tools']==[] and body['max_output_tokens']==32
data=json.dumps(body,ensure_ascii=False,separators=(',',':')).encode()
assert len(data)<=25000
budget['calls'].append(label);budget_path.write_text(json.dumps(budget,indent=2)+'\n',encoding='utf-8')
result={'startedAtUtc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'probe':label,'syntheticOnly':True,'requestBytes':len(data),'maxOutputTokens':32,'productionDatabaseWrites':0,'store':False,'requestSha256':hashlib.sha256(data).hexdigest()}
try:
    request=urllib.request.Request(endpoint.scheme+'://'+endpoint.netloc+'/openai/v1/responses',data=data,headers={'api-key':key,'Content-Type':'application/json'},method='POST')
    try:response=urllib.request.urlopen(request,timeout=60)
    except urllib.error.HTTPError as error:response=error
    result['httpStatus']=response.code
    raw=response.read(1000001)
    assert len(raw)<=1000000
    parsed=json.loads(raw)
    if response.code>=400:
        error=parsed.get('error',{})
        result['error']={k:str(error.get(k,'' )).replace(key,'[redacted]')[:1800] for k in ['code','param','message']}
    else:
        result['responseStatus']=parsed.get('status')
        result['usage']=parsed.get('usage')
        result['outputContentSaved']=False
except Exception as error:
    result['transportOrValidationFailure']=type(error).__name__
finally:
    result['endedAtUtc']=datetime.datetime.now(datetime.timezone.utc).isoformat()
    result_path.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(result))
