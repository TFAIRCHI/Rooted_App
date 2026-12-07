param(
    [Parameter(Mandatory)][ValidatePattern('^sha256:[a-f0-9]{64}$')][string]$BackendImageId,
    [Parameter(Mandatory)][ValidatePattern('^sha256:[a-f0-9]{64}$')][string]$FrontendImageId
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$label = 'member-v2-g04'
$network = 'rooted-v2-g04-stage-network'
$api = 'rooted-v2-g04-stage-api'
$frontend = 'rooted-v2-g04-stage-frontend'
$origin = 'http://127.0.0.1:3335'
$ports = @{ $api = @('80/tcp', '4506'); $frontend = @('3000/tcp', '3335') }
$images = @{ $api = $BackendImageId; $frontend = $FrontendImageId }
$database = Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot 'database-preflight.json') | ConvertFrom-Json
if ($database.stageDatabase -notmatch '^gather_g04_stage_[a-f0-9]{32}$' -or $database.canonicalMigrationsMatched -ne 50) {
    throw 'Missing verified G04 fixture database'
}

foreach ($name in $api, $frontend) {
    $artifact = docker image inspect $images[$name] --format '{{.Id}} {{.Os}}/{{.Architecture}}'
    if ($artifact -ne "$($images[$name]) linux/amd64") { throw "Wrong immutable artifact or platform for $name" }
    if (docker ps --all --filter "name=^/$name$" --format '{{.Names}}') { throw "Stage container already exists: $name" }
}
if (docker network ls --filter "name=^$network$" --format '{{.Name}}') { throw 'G04 stage network already exists' }
foreach ($port in 3335, 4506) {
    $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $port)
    try { $listener.Start() } finally { $listener.Stop() }
}

$g03Api = 'rooted-v2-g03-stage-api'
if ((docker inspect $g03Api --format '{{index .Config.Labels "rooted.initiative"}}') -ne 'member-v2-g03') {
    throw 'Expected labelled source fixture API'
}
$fixtureDatabasePrefix = 'DATABASE_URL='
$fixtureDatabaseEntry = docker inspect $g03Api --format '{{range .Config.Env}}{{println .}}{{end}}' |
    Where-Object { $_.StartsWith($fixtureDatabasePrefix) }
$fixtureUrl = [uri]$fixtureDatabaseEntry.Substring($fixtureDatabasePrefix.Length)
if ($fixtureUrl.Scheme -ne 'postgresql' -or $fixtureUrl.Host -ne 'host.docker.internal' -or
    $fixtureUrl.Port -ne 54350 -or $fixtureUrl.AbsolutePath -ne "/$($database.sourceDatabase)" -or
    $fixtureUrl.UserInfo -notmatch '^gather_runtime:[^:]+$') { throw 'Unexpected fixture database connection target' }

$pilot = 'ROOTED_MEMBER_V2_PILOT_CHURCH_IDS=["10000000-0000-4000-8000-000000000001"]'
$apiEnvironment = @(
    'NODE_ENV=test', 'PORT=80', "APP_ORIGIN=$origin", 'ROOTED_ENABLE_DEMO_LOGINS=true',
    'EXTERNAL_SERVICES_ENABLED=false', 'STUDY_SPEECH_ENABLED=false', 'STUDY_IMAGE_ENABLED=false',
    'STUDY_COWRITER_ENABLED=false', 'ROOTED_MEMBER_V2_ENABLED=true', $pilot
)
$apiEnvironmentArguments = foreach ($setting in $apiEnvironment) { '--env'; $setting }

docker network create --label "rooted.initiative=$label" $network | Out-Null
$previousDatabaseUrl = [Environment]::GetEnvironmentVariable('DATABASE_URL')
try {
    $env:DATABASE_URL = "postgresql://$($fixtureUrl.UserInfo)@$($fixtureUrl.Authority)/$($database.stageDatabase)"
    docker run --detach --pull=never --name $api --label "rooted.initiative=$label" --network $network `
        --network-alias rooted-api --publish 127.0.0.1:4506:80 @apiEnvironmentArguments --env DATABASE_URL $BackendImageId | Out-Null
} finally {
    [Environment]::SetEnvironmentVariable('DATABASE_URL', $previousDatabaseUrl)
}
docker run --detach --pull=never --name $frontend --label "rooted.initiative=$label" --network $network `
    --publish 127.0.0.1:3335:3000 --env BACKEND_URL=http://rooted-api --env "ROOTED_PUBLIC_ORIGIN=$origin" $FrontendImageId | Out-Null

$recorded = foreach ($name in $api, $frontend) {
    $container = (docker inspect $name | ConvertFrom-Json)[0]
    $containerPort, $hostPort = $ports[$name]
    $bindings = @($container.HostConfig.PortBindings.PSObject.Properties)
    $namespace = @($container.NetworkSettings.Networks.PSObject.Properties.Name)
    if ($container.Image -ne $images[$name] -or $container.Config.Labels.'rooted.initiative' -ne $label -or
        $namespace.Count -ne 1 -or $namespace[0] -ne $network -or
        $bindings.Count -ne 1 -or $bindings[0].Name -ne $containerPort -or $bindings[0].Value.Count -ne 1 -or
        $bindings[0].Value[0].HostIp -ne '127.0.0.1' -or $bindings[0].Value[0].HostPort -ne $hostPort) {
        throw "Stage container did not match identity and loopback expectations: $name"
    }
    if ($name -eq $api) {
        foreach ($setting in $apiEnvironment) {
            if ($container.Config.Env -cnotcontains $setting) { throw 'G04 API runtime configuration differs' }
        }
        $providerCredential = $container.Config.Env | Where-Object {
            $_ -match '^(AZURE_|OIDC_|OPENAI_|TWILIO_|PCO_|GATHER_E2E)' -and $_ -notmatch '=$'
        }
        if ($providerCredential) { throw 'Unexpected provider configuration in the G04 API environment' }
    }
    [ordered]@{ name = $name; image = $container.Image; binding = "127.0.0.1:${hostPort}->${containerPort}"; network = $network }
}
[ordered]@{
    launchedAtUtc = [datetime]::UtcNow.ToString('o')
    label = $label
    database = $database.stageDatabase
    containers = $recorded
    providerSettings = @($apiEnvironment | Where-Object { $_ -match 'EXTERNAL_SERVICES|STUDY_(SPEECH|IMAGE|COWRITER)' })
    allowlist = @('10000000-0000-4000-8000-000000000001')
    worker = $false
} | ConvertTo-Json -Depth 5 | Set-Content -Encoding utf8 -LiteralPath (Join-Path $PSScriptRoot 'stack-state.json')
Write-Output "Started verified local stage at $origin; run verify-stage.mjs for readiness and fixture checks."
