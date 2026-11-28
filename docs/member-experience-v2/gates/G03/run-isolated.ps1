param([ValidateSet('unit','integration','browser')][string]$Batch='unit',[string]$TestNamePattern='')
$ErrorActionPreference='Stop'
$taskLabel=docker inspect rooted-v2-g03-postgres --format '{{index .Config.Labels "rooted.initiative"}}'
if ($LASTEXITCODE -ne 0 -or $taskLabel -ne 'member-v2-g03') { throw 'Expected dedicated G03 cluster unavailable' }
$env:NODE_ENV='test'
$env:EXTERNAL_SERVICES_ENABLED='false'
$env:DATABASE_URL='postgresql://gather_runtime:v3_runtime_isolated_test_only@127.0.0.1:54350/gather_test'
$env:TEST_DATABASE_URL=$env:DATABASE_URL
$env:MIGRATION_DATABASE_URL='postgresql://postgres:v3_isolated_test_only@127.0.0.1:54350/gather_test'
$env:TEST_MIGRATION_DATABASE_URL=$env:MIGRATION_DATABASE_URL
$env:RUNTIME_DATABASE_PASSWORD='v3_runtime_isolated_test_only'
$env:ROOTED_MEMBER_V2_ENABLED='true'
$env:ROOTED_MEMBER_V2_PILOT_CHURCH_IDS='["10000000-0000-4000-8000-000000000001"]'
$guardUri=([uri](Join-Path $PSScriptRoot 'isolated-env.mjs')).AbsoluteUri
$guard="--import=$guardUri"
$taskNameArgs=@()
if ($TestNamePattern) { $taskNameArgs=@("--test-name-pattern=$TestNamePattern") }
if ($Batch -eq 'unit') {
  node $guard --import tsx --test @taskNameArgs backend/tests/unit/member-v2-homepage.test.ts
} elseif ($Batch -eq 'integration') {
  node $guard --import tsx --test --test-concurrency=1 @taskNameArgs backend/tests/integration/member-v2-homepage.test.ts backend/tests/integration/runtime-boundary.test.ts
} else {
  $env:NODE_OPTIONS=$guard
  $env:GATHER_DATABASE_MODE='external'
  npm run test:e2e -- member-homepage-v2.spec.ts
}
if ($LASTEXITCODE -ne 0) { throw "G03 $Batch batch failed" }
