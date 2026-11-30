param([Parameter(Mandatory=$true)][string]$Image,[Parameter(Mandatory=$true)][string]$ImageId)
$ErrorActionPreference='Stop'
if ((docker image inspect $Image --format '{{.Id}}') -ne $ImageId) { throw 'Wrong R3 artifact' }
if ((docker network inspect rooted-cowriter-20261129 --format '{{index .Labels "rooted.initiative"}}') -ne 'cowriter-20261129') { throw 'Wrong incident network' }
$api=docker inspect rooted-cowriter-20261129-api | ConvertFrom-Json
$worker=docker inspect rooted-cowriter-20261129-worker | ConvertFrom-Json
foreach($container in @($api,$worker)) {
 if ($container.Config.Labels.'rooted.initiative' -ne 'cowriter-20261129') { throw 'Wrong incident container label' }
 if ($container.Config.Env -notcontains 'NODE_ENV=test' -or $container.Config.Env -notcontains 'EXTERNAL_SERVICES_ENABLED=false' -or $container.Config.Env -notcontains 'ROOTED_WORKFLOW_FIXTURE=true') { throw 'Unsafe stage fixture flags' }
 if ($container.Config.Env -notcontains 'DATABASE_URL=postgresql://gather_runtime:v3_runtime_isolated_test_only@host.docker.internal:54350/gather_cowriter_20261129_1af3dc60213e4a6e83975a4d24a85123') { throw 'Wrong synthetic fixture database' }
}
if ((docker inspect rooted-cowriter-20261129-frontend --format '{{.Image}}') -ne 'sha256:bb64021ca8fa85037b66874bda5fd2b89b2b9ab83da1b1c697852d76a4e7dec3') { throw 'Wrong unchanged frontend' }
docker rm -f rooted-cowriter-20261129-worker rooted-cowriter-20261129-api
if ($LASTEXITCODE -ne 0) { throw 'Incident stage replacement removal failed' }
$common=@('--detach','--label','rooted.initiative=cowriter-20261129','--network','rooted-cowriter-20261129')
$apiArgs=@($common);foreach($value in $api.Config.Env){$apiArgs+=@('--env',$value)}
docker run @apiArgs --name rooted-cowriter-20261129-api --network-alias rooted-api --publish 127.0.0.1:4505:80 $Image
if ($LASTEXITCODE -ne 0) { throw 'R3 stage API launch failed' }
$workerArgs=@($common);foreach($value in $worker.Config.Env){$workerArgs+=@('--env',$value)}
docker run @workerArgs --name rooted-cowriter-20261129-worker $Image node dist/src/workers/worker.js
if ($LASTEXITCODE -ne 0) { throw 'R3 stage worker launch failed' }
