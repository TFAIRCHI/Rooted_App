param([Parameter(Mandatory=$true)][string]$FrontendImageId)
$ErrorActionPreference='Stop'
$label='member-v2-g03'
$stageDb='gather_g03_stage_29e502b4491d41d195652b97e5199ff7'
$frontend='rooted-frontend:v2-g03-homepage-20261128-5'
if ((docker image inspect $frontend --format '{{.Id}}') -ne $FrontendImageId) { throw 'Wrong final frontend artifact' }
if (-not (Test-Path (Join-Path $PSScriptRoot 'upgrade-050.json'))) { throw 'Verified050 upgrade required' }
docker network create --label "rooted.initiative=$label" rooted-v2-g03-stage-network
if ($LASTEXITCODE -ne 0) { throw 'Stage network create failed' }
$common=@('--detach','--label',"rooted.initiative=$label",'--network','rooted-v2-g03-stage-network','--env','NODE_ENV=test','--env','EXTERNAL_SERVICES_ENABLED=false','--env','ROOTED_MEMBER_V2_ENABLED=true','--env-file',(Join-Path $PSScriptRoot 'stage-rollout.env'),'--env','ROOTED_ENABLE_DEMO_LOGINS=true','--env','APP_ORIGIN=http://127.0.0.1:3333','--env',"DATABASE_URL=postgresql://gather_runtime:v3_runtime_isolated_test_only@host.docker.internal:54350/$stageDb")
docker run @common --name rooted-v2-g03-stage-api --network-alias rooted-api --publish 127.0.0.1:4503:80 --env PORT=80 rooted-backend:v2-g03-homepage-20261128-2
if ($LASTEXITCODE -ne 0) { throw 'G03 API launch failed' }
docker run @common --name rooted-v2-g03-stage-recovery --publish 127.0.0.1:4504:80 --env PORT=80 rooted-backend:v2-g02-foundation-20261127-3
if ($LASTEXITCODE -ne 0) { throw 'G02 API launch failed' }
docker run --detach --name rooted-v2-g03-stage-frontend --label "rooted.initiative=$label" --network rooted-v2-g03-stage-network --publish 127.0.0.1:3333:3000 --env BACKEND_URL=http://rooted-api --env ROOTED_PUBLIC_ORIGIN=http://127.0.0.1:3333 $frontend
if ($LASTEXITCODE -ne 0) { throw 'G03 frontend launch failed' }
