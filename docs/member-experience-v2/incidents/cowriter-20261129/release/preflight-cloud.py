import importlib.util,pathlib,sys
sys.dont_write_bytecode=True
out=pathlib.Path(__file__).parent
source=out.parents[2]/'gates'/'G03'/'production'/'cloud.py'
spec=importlib.util.spec_from_file_location('g03_release_cloud',source)
cloud=importlib.util.module_from_spec(spec);spec.loader.exec_module(cloud)
cloud.ROOT=out
cloud.snapshot('production-preflight-cloud.json')
