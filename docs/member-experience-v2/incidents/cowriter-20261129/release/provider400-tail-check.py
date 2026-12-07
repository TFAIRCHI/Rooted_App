"""Read only worker console tail; print technical metadata and exact known-message booleans only."""
import datetime, json, subprocess
AZ=r'C:\Program Files\Microsoft SDKs\Azure\CLI2\python.exe'
p=subprocess.run([AZ,'-m','azure.cli','containerapp','logs','show','-n','rooted-worker','-g','rooted_study_app','--type','console','--tail','100','--format','json'],capture_output=True,text=True,timeout=40)
out={'checkedAtUtc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'exitCode':p.returncode,'recordsInspected':0,'matches':[]}
for line in p.stdout.splitlines():
    try: row=json.loads(line)
    except json.JSONDecodeError: continue
    out['recordsInspected']+=1
    body=row.get('Log',row.get('log',''))
    if not isinstance(body,str): continue
    if 'Provider returned HTTP 400' in body or 'IntegrationError' in body:
        safe={'timestamp':row.get('TimeStamp',row.get('timeStamp')),'knownProviderHttp400': 'Provider returned HTTP 400' in body,'containsIntegrationError':'IntegrationError' in body}
        out['matches'].append(safe)
print(json.dumps(out,indent=2))
