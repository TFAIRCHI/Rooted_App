import importlib.util,pathlib,sys,base64,zlib,subprocess,json,re
sys.dont_write_bytecode=True
out=pathlib.Path(__file__).parent
source=out.parents[2]/'gates'/'G03'/'production'/'cloud.py'
spec=importlib.util.spec_from_file_location('g03_release_cloud',source)
cloud=importlib.util.module_from_spec(spec);spec.loader.exec_module(cloud)
code=(out/'runtime-read.cjs').read_text()
encoded=base64.b64encode(zlib.compress(code.encode())).decode()
command='node -e "eval(require(\'zlib\').inflateSync(Buffer.from(\''+encoded+'\',\'base64\')).toString())"'
args=[cloud.AZ,'-m','azure.cli','containerapp','exec','-n','rooted-api','-g',cloud.RG]
if sys.argv[1]=='production-postdeploy':
 revision='rooted-api--cw-kjv-fix-1129'
 replicas=cloud.az('containerapp','replica','list','-n','rooted-api','-g',cloud.RG,'--revision',revision,'-o','json')
 assert len(replicas)==1
 args+=['--revision',revision,'--replica',replicas[0]['name'],'--container','rooted-api']
p=subprocess.run([*args,'--command',command],capture_output=True,text=True)
text=p.stdout+p.stderr
match=re.search(r'COWRITER_RUNTIME (\{[^\r\n]*\})',text)
if p.returncode or not match:
 failure=re.search(r'COWRITER_RUNTIME failed code=([A-Za-z0-9_]+)',text)
 diagnostic={'returncode':p.returncode,'runtimeCode':failure.group(1) if failure else None,'runtimeMarkerPresent':'COWRITER_RUNTIME' in text,'stdoutLength':len(p.stdout),'stderrLength':len(p.stderr),'azureMissingReplica':'replica' in text.lower(),'azureConnectionError':'connection' in text.lower(),'webSocketHandshake404':'Handshake status 404 Not Found' in text,'failureBeforeRuntimeCode':not failure and not match}
 (out/(sys.argv[1]+'-exec-diagnostic.json')).write_text(json.dumps(diagnostic,indent=2))
 raise RuntimeError('Read-only runtime metadata exec failed; sanitized diagnostic='+json.dumps(diagnostic))
report=json.loads(match.group(1))
(out/(sys.argv[1]+'-runtime.json')).write_text(json.dumps(report,indent=2))
print(json.dumps(report,indent=2))
