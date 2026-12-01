"""Release the exact G04 image pair after approved local staging."""
import copy
import datetime
import hashlib
import importlib.util
import json
import pathlib
import re
import subprocess
from concurrent.futures import ThreadPoolExecutor
import sys

sys.dont_write_bytecode = True
folder = pathlib.Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("release_cloud", folder.parents[1] / "G03/production/cloud.py")
cloud = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cloud)
registry = "rootedtogethercr-dudpd0aebzeqewa2.azurecr.io"
apps = {"backend": "rooted-api", "frontend": "rooted-frontend-centralus"}
suffix = "v2-g04-study-1201"

def write(name, value):
    (folder / name).write_text(json.dumps(value, indent=2) + "\n", encoding="utf-8")

def read(name):
    return json.loads((folder / name).read_text(encoding="utf-8-sig"))

def run(*argv):
    return subprocess.check_output(argv, text=True).strip()

def app_snapshot(name):
    app = cloud.az("containerapp", "show", "-n", name, "-g", cloud.RG, "-o", "json")
    props = app["properties"]
    template = copy.deepcopy(props["template"])
    image = template["containers"][0].pop("image")
    template.pop("revisionSuffix", None)
    latest = props["latestRevisionName"]
    revision = cloud.az("containerapp", "revision", "show", "-n", name, "-g", cloud.RG, "--revision", latest, "-o", "json")
    deployed = revision["properties"]["template"]["containers"][0]
    assert deployed["image"] == image and not deployed.get("volumeMounts"), name
    return {
        "image": image, "latest": latest, "ready": props.get("latestReadyRevisionName"),
        "health": revision["properties"].get("healthState"),
        "traffic": (props["configuration"].get("ingress") or {}).get("traffic"),
        "preservation": cloud.digest([template, props["configuration"], app.get("identity")]),
    }

def snapshot():
    names = (*apps.values(), "rooted-worker")
    with ThreadPoolExecutor(max_workers=4) as executor:
        app_results = executor.map(app_snapshot, names)
        job = executor.submit(cloud.az, "containerapp", "job", "show", "-n", "rooted-migrate", "-g", cloud.RG, "--query", "properties.template", "-o", "json")
        return {
            "apps": dict(zip(names, app_results)),
            "migrationJobHash": cloud.digest(job.result()),
            "checkedAtUtc": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        }

def verify(state, prior, expected):
    assert state["migrationJobHash"] == prior["migrationJobHash"]
    assert state["apps"]["rooted-worker"] == prior["apps"]["rooted-worker"]
    for key, name in apps.items():
        actual = state["apps"][name]
        original = prior["apps"][name]
        assert actual["preservation"] == original["preservation"], name
        assert actual["traffic"] == original["traffic"] == [{"latestRevision": True, "weight": 100}], name
        assert actual["latest"] == actual["ready"] and actual["health"] == "Healthy", name
        if key in expected:
            image, revision = expected[key]
            assert (actual["image"], actual["latest"]) == (image, revision), name
        else:
            assert actual == original, name

def promote(key, image, revision_suffix):
    cloud.az("containerapp", "update", "-n", apps[key], "-g", cloud.RG, "--image", image, "--revision-suffix", revision_suffix, "-o", "json")

def main(mode, *args):
    if mode == "preflight":
        state = snapshot()
        verify(state, state, {})
        assert state["apps"]["rooted-api"]["latest"] == "rooted-api--cwschema-fix-1130"
        assert state["apps"]["rooted-frontend-centralus"]["latest"] == "rooted-frontend-centralus--g03-homepage-r2-1128"
        write("preflight-cloud.json", state)
        print("PASS initial revisions, traffic and configuration fingerprints")
        return
    prior = read("preflight-cloud.json")
    if mode == "push":
        candidate = json.loads((folder.parent / "stage/CANDIDATE.json").read_text(encoding="utf-8"))
        run("git", "merge-base", "--is-ancestor", candidate["sourceCommit"], "HEAD")
        for path, expected_hash in candidate["changedInputSha256"].items():
            assert hashlib.sha256(pathlib.Path(path).read_bytes()).hexdigest() == expected_hash, path
        runtime_diff = run("git", "diff", "--name-only", candidate["sourceCommit"], "--", ".dockerignore", "Dockerfile", "backend", "frontend", "package.json", "package-lock.json")
        assert not runtime_diff, runtime_diff
        assert args == ("--accepted-stage",)
        run(cloud.AZ, "-m", "azure.cli", "acr", "login", "-n", "rootedtogethercr")
        pushed = {}
        for key, info in candidate["images"].items():
            assert run("docker", "image", "inspect", info["tag"], "--format", "{{.Id}}") == info["imageId"]
            remote = f'{registry}/{info["tag"]}'
            run("docker", "tag", info["imageId"], remote)
            run("docker", "push", remote)
            digest = cloud.az("acr", "repository", "show", "-n", "rootedtogethercr", "--image", info["tag"], "--query", "digest", "-o", "json")
            assert re.fullmatch(r"sha256:[a-f0-9]{64}", digest)
            repository = info["tag"].split(":")[0]
            pushed[key] = f"{registry}/{repository}@{digest}"
        write("artifacts.json", pushed)
        print("PASS registry identity for both staged images")
        return
    artifacts = read("artifacts.json")
    expected = {key: (image, f"{apps[key]}--{suffix}") for key, image in artifacts.items()}
    if mode == "deploy":
        key, = args
        before = {} if key == "backend" else {"backend": expected["backend"]}
        initial = snapshot()
        verify(initial, prior, before)
        if key == "frontend":
            write("backend-cloud.json", initial)
        promote(key, artifacts[key], suffix)
        print(f"Submitted {key} revision {suffix}")
    elif mode == "verify":
        status, = args
        checked = {"backend": expected["backend"]} if status == "backend" else expected
        state = snapshot()
        verify(state, prior, checked)
        write(f"{status}-cloud.json", state)
        print(f"PASS {status} revision health, traffic and preservation")
    elif mode == "recover":
        key, = args
        promote(key, prior["apps"][apps[key]]["image"], "g04-recover-1201")
        print(f"Submitted {key} recovery image; verify readiness and baseline smoke")
    else:
        raise ValueError(mode)

if __name__ == "__main__":
    main(*sys.argv[1:])
