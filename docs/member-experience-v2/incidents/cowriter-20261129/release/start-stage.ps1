$ErrorActionPreference='Stop'
$label='cowriter-20261129'
$db='gather_cowriter_20261129_1af3dc60213e4a6e83975a4d24a85123'
$image='rooted-backend:fix-kjv-corpus-20261129-1'
$imageId='sha256:2a428ae27b6ca371dd8ed2edb00baa3d7992bbc556797d971de820c315a3f018'
if ((docker image inspect $image --format '{{.Id}}') -ne $imageId) { throw 'Wrong candidate' }
if ((docker image inspect rooted-frontend:v2-g03-homepage-20261128-5 --format '{{.Id}}') -ne 'sha256:bb64021ca8fa85037b66874bda5fd2b89b2b9ab83da1b1c697852d76a4e7dec3') { throw 'Wrong unchanged frontend' }
if ((docker inspect rooted-v2-g03-postgres --format '{{index .Config.Labels "rooted.initiative"}}') -ne 'member-v2-g03') { throw 'Wrong PostgreSQL label' }
$bindings=docker inspect rooted-v2-g03-postgres --format '{{json .HostConfig.PortBindings}}' | ConvertFrom-Json
if ($bindings.'5432/tcp'.Count -ne 1 -or $bindings.'5432/tcp'[0].HostIp -ne '127.0.0.1' -or $bindings.'5432/tcp'[0].HostPort -ne '54350') { throw 'Wrong loopback PostgreSQL binding' }
if ($db -notmatch '^gather_cowriter_20261129_[a-f0-9]{32}$') { throw 'Unsafe fixture database name' }
docker exec rooted-v2-g03-postgres psql -U postgres -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE $db"
if ($LASTEXITCODE -ne 0) { throw 'Fresh database creation failed; never reuse, reset, or drop an existing database' }
docker run --rm --label "rooted.initiative=$label" --env NODE_ENV=test --env EXTERNAL_SERVICES_ENABLED=false --env ROOTED_ENABLE_DEMO_LOGINS=true --env "MIGRATION_DATABASE_URL=postgresql://postgres:v3_isolated_test_only@host.docker.internal:54350/$db" --env RUNTIME_DATABASE_PASSWORD=v3_runtime_isolated_test_only --mount "type=bind,source=$PSScriptRoot,target=/release" $image node /release/prepare-fixture.mjs
if ($LASTEXITCODE -ne 0) { throw 'Fresh fixture preparation failed' }
docker network create --label "rooted.initiative=$label" rooted-cowriter-20261129
if ($LASTEXITCODE -ne 0) { throw 'Network creation failed' }
$common=@('--detach','--label',"rooted.initiative=$label",'--network','rooted-cowriter-20261129','--env','NODE_ENV=test','--env','GATHER_E2E=true','--env','EXTERNAL_SERVICES_ENABLED=false','--env','ROOTED_WORKFLOW_FIXTURE=true','--env','ROOTED_ENABLE_DEMO_LOGINS=true','--env','ROOTED_MEMBER_V2_ENABLED=false','--env','ROOTED_MEMBER_V2_PILOT_CHURCH_IDS=[]','--env','APP_ORIGIN=http://127.0.0.1:3334','--env',"DATABASE_URL=postgresql://gather_runtime:v3_runtime_isolated_test_only@host.docker.internal:54350/$db")
docker run @common --name rooted-cowriter-20261129-api --network-alias rooted-api --publish 127.0.0.1:4505:80 --env PORT=80 $image
if ($LASTEXITCODE -ne 0) { throw 'API launch failed' }
docker run @common --name rooted-cowriter-20261129-worker $image node dist/src/workers/worker.js
if ($LASTEXITCODE -ne 0) { throw 'Fixture worker launch failed' }
docker run --detach --name rooted-cowriter-20261129-frontend --label "rooted.initiative=$label" --network rooted-cowriter-20261129 --publish 127.0.0.1:3334:3000 --env BACKEND_URL=http://rooted-api --env ROOTED_PUBLIC_ORIGIN=http://127.0.0.1:3334 rooted-frontend:v2-g03-homepage-20261128-5
if ($LASTEXITCODE -ne 0) { throw 'Frontend launch failed' }
