param([ValidateSet('unit','unit-baseline','focused','editorial','baseline','browser')][string]$Batch='focused',[string]$BrowserPattern='')
$ErrorActionPreference='Stop'
$taskContainer = docker inspect rooted-v2-g02-postgres --format '{{index .Config.Labels "rooted.initiative"}}'
if ($LASTEXITCODE -ne 0 -or $taskContainer -ne 'member-v2-g02') { throw 'Expected dedicated G02 PostgreSQL fixture unavailable' }
$env:NODE_ENV='test'
$env:EXTERNAL_SERVICES_ENABLED='false'
$env:DATABASE_URL='postgresql://gather_runtime:v2_runtime_isolated_test_only@127.0.0.1:54349/gather_test'
$env:TEST_DATABASE_URL=$env:DATABASE_URL
$env:MIGRATION_DATABASE_URL='postgresql://postgres:v2_isolated_test_only@127.0.0.1:54349/gather_test'
$env:TEST_MIGRATION_DATABASE_URL=$env:MIGRATION_DATABASE_URL
$env:RUNTIME_DATABASE_PASSWORD='v2_runtime_isolated_test_only'
$env:ROOTED_MEMBER_V2_ENABLED='false'
$guardUri=([uri](Join-Path $PSScriptRoot 'isolated-env.mjs')).AbsoluteUri
$guard="--import=$guardUri"
if ($Batch -eq 'unit') {
  node $guard --import tsx --test backend/tests/unit/member-v2-contracts.test.ts backend/tests/unit/member-v2-settings.test.ts
} elseif ($Batch -eq 'unit-baseline') {
  $env:NODE_OPTIONS=$guard
  npm run test:unit
} elseif ($Batch -eq 'focused') {
  node $guard --import tsx --test --test-concurrency=1 backend/tests/integration/migrations.test.ts backend/tests/integration/runtime-boundary.test.ts backend/tests/integration/member-v2-foundation.test.ts
} elseif ($Batch -eq 'editorial') {
  node $guard --import tsx --test --test-concurrency=1 backend/tests/integration/editorial.test.ts
} elseif ($Batch -eq 'baseline') {
  $env:NODE_OPTIONS=$guard
  npm run test:integration
} else {
  $env:NODE_OPTIONS=$guard
  $env:GATHER_DATABASE_MODE='external'
  if ($BrowserPattern) { npm run test:e2e -- --grep $BrowserPattern } else { npm run test:e2e }
}
if ($LASTEXITCODE -ne 0) { throw "G02 isolated $Batch batch failed" }
