$ErrorActionPreference='Stop'
$label='member-v2-g02'
$stageDb='gather_g02_stage_533b4d91337548a9ae8aa8a23a26c840'
if ((docker inspect rooted-v2-g02-postgres --format '{{index .Config.Labels "rooted.initiative"}}') -ne $label) { throw 'Dedicated fixture missing' }
if ((docker network inspect rooted-v2-g02-network --format '{{index .Labels "rooted.initiative"}}') -ne $label) { throw 'Dedicated network missing' }
$common=@('--detach','--label',"rooted.initiative=$label",'--network','rooted-v2-g02-network','--env','NODE_ENV=test','--env','EXTERNAL_SERVICES_ENABLED=false','--env','ROOTED_MEMBER_V2_ENABLED=false','--env','ROOTED_ENABLE_DEMO_LOGINS=true','--env','APP_ORIGIN=http://127.0.0.1:3322','--env',"DATABASE_URL=postgresql://gather_runtime:v2_runtime_isolated_test_only@host.docker.internal:54349/$stageDb")
docker run @common --name rooted-v2-g02-api --network-alias rooted-api --publish 127.0.0.1:4402:80 --env PORT=80 rooted-backend:v2-g02-foundation-20261127-3
if ($LASTEXITCODE -ne 0) { throw 'Candidate failed' }
docker run @common --name rooted-v2-g02-recovery --publish 127.0.0.1:4403:4000 --env PORT=4000 rooted-backend:v2-g01-gallery-20261127-1
if ($LASTEXITCODE -ne 0) { throw 'Recovery failed' }
$gate=(Join-Path $PSScriptRoot 'synthetic-preview-gate.mjs')
docker run --detach --name rooted-v2-g02-preview-gate --label rooted.initiative=member-v2-g02 --network rooted-v2-g02-network --network-alias rooted-g02-gate --mount "type=bind,source=$gate,target=/app/backend/synthetic-preview-gate.mjs,readonly" --entrypoint node rooted-backend:v2-g02-foundation-20261127-3 synthetic-preview-gate.mjs
if ($LASTEXITCODE -ne 0) { throw 'Gate failed' }
docker run --detach --name rooted-v2-g02-frontend --label rooted.initiative=member-v2-g02 --network rooted-v2-g02-network --publish 127.0.0.1:3322:3000 --env BACKEND_URL=http://rooted-g02-gate:4080 --env ROOTED_PUBLIC_ORIGIN=http://127.0.0.1:3322 rooted-frontend:v2-g02-foundation-20261127-3
if ($LASTEXITCODE -ne 0) { throw 'Frontend failed' }
