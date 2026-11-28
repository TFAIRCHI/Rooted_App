param([switch]$ExecuteSchema)
$ErrorActionPreference='Stop'
if (-not $ExecuteSchema) { throw 'Explicit parent schema-go is required; pass -ExecuteSchema only after that message.' }
$label='member-v2-g03'
$stageDb='gather_g03_stage_29e502b4491d41d195652b97e5199ff7'
$backend='rooted-backend:v2-g03-homepage-20261128-1'
$old='rooted-backend:v2-g02-foundation-20261127-3'
if ((docker inspect rooted-v2-g03-postgres --format '{{index .Config.Labels "rooted.initiative"}}') -ne $label) { throw 'Wrong PostgreSQL label' }
$binding=docker inspect rooted-v2-g03-postgres --format '{{json .HostConfig.PortBindings}}'
if ($binding -notmatch '127.0.0.1' -or $binding -notmatch '54350') { throw 'Wrong isolated database binding' }
if ((docker image inspect $backend --format '{{.Id}}') -ne 'sha256:b6aaec227e2a8475fd5b5c2a7279db276f83029735fdb581be196be9ecd4b869') { throw 'Wrong G03 artifact' }
if ((docker image inspect $old --format '{{.Id}}') -ne 'sha256:61f4da166db9db9e3b047e8dafb913fea6a0d56920f3b1dbbb9f846848ce4506') { throw 'Wrong G02 artifact' }
docker exec rooted-v2-g03-postgres psql -U postgres -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE $stageDb"
if ($LASTEXITCODE -ne 0) { throw 'New database creation failed; never reuse existing database' }
$fixture=@('--rm','--label',"rooted.initiative=$label",'--env','NODE_ENV=test','--env','EXTERNAL_SERVICES_ENABLED=false','--env','ROOTED_ENABLE_DEMO_LOGINS=true','--env',"MIGRATION_DATABASE_URL=postgresql://postgres:v3_isolated_test_only@host.docker.internal:54350/$stageDb",'--env','RUNTIME_DATABASE_PASSWORD=v3_runtime_isolated_test_only','--mount',"type=bind,source=$PSScriptRoot,target=/stage",'--mount',"type=bind,source=$PSScriptRoot/bootstrap.mjs,target=/app/backend/stage-bootstrap.mjs,readonly",'--entrypoint','node')
docker run @fixture $old stage-bootstrap.mjs baseline
if ($LASTEXITCODE -ne 0) { throw 'Canonical049 baseline failed' }
docker run @fixture $backend dist/src/infrastructure/migrate.js
if ($LASTEXITCODE -ne 0) { throw 'Normal050 migration failed' }
docker run @fixture $backend stage-bootstrap.mjs verify
if ($LASTEXITCODE -ne 0) { throw '050 preservation verification failed' }
