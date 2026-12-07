param(
    [Parameter(Mandatory)][ValidatePattern('^sha256:[a-f0-9]{64}$')][string]$FrontendImageId,
    [Parameter(Mandatory)][ValidatePattern('^[a-f0-9]{40}$')][string]$SourceCommit,
    [ValidateSet(2, 3)][int]$Revision = 2
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$label = 'member-v2-g04'
$network = 'rooted-v2-g04-stage-network'
$apiName = 'rooted-v2-g04-stage-api'
$frontendName = 'rooted-v2-g04-stage-frontend'
$priorName = 'rooted-v2-g04-stage-frontend-previous'
$origin = 'http://127.0.0.1:3335'
$apiOrigin = 'http://127.0.0.1:4506'
$backendUrl = 'http://rooted-api'
$homePath = '/v1/public/churches/grace/member-v2/homepage'
$archivePath = '/v1/public/churches/grace/studies'
$priorReplacementPath = Join-Path $PSScriptRoot 'frontend-replacement.json'
$evidencePath = $priorReplacementPath
if ($Revision -eq 3) {
    $priorName = 'rooted-v2-g04-stage-frontend-previous-v2'
    $evidencePath = Join-Path $PSScriptRoot 'frontend-replacement-v3.json'
}
$stack = Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot 'stack-state.json') | ConvertFrom-Json
$fixture = Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot 'archive-fixture.json') | ConvertFrom-Json
if ($stack.label -ne $label -or $stack.database -notmatch '^gather_g04_stage_[a-f0-9]{32}$') {
    throw 'Missing verified G04 stack evidence'
}
if (Test-Path -LiteralPath $evidencePath) { throw 'A frontend replacement is already recorded' }
if ((git rev-parse HEAD) -ne $SourceCommit) { throw 'Checked-out commit differs from the authorized candidate' }
if ((docker image inspect $FrontendImageId --format '{{.Id}} {{.Os}}/{{.Architecture}}') -ne "$FrontendImageId linux/amd64") {
    throw 'Wrong immutable frontend artifact or platform'
}
if ((docker network inspect $network --format '{{index .Labels "rooted.initiative"}}') -ne $label) {
    throw 'Stage network identity differs from G04'
}
if (docker ps -a --filter "name=^/$priorName$" --format '{{.Names}}') { throw 'Previous frontend container already exists' }

function Read-StageContainer($name, $image, $containerPort, $hostPort) {
    $container = (docker inspect $name | ConvertFrom-Json)[0]
    $bindings = @($container.HostConfig.PortBindings.PSObject.Properties)
    $attachedTo = @($container.NetworkSettings.Networks.PSObject.Properties.Name)
    if ($container.Image -ne $image -or $container.Config.Labels.'rooted.initiative' -ne $label -or
        -not $container.State.Running -or $attachedTo.Count -ne 1 -or $attachedTo[0] -ne $network -or
        $bindings.Count -ne 1 -or $bindings[0].Name -ne $containerPort -or $bindings[0].Value.Count -ne 1 -or
        $bindings[0].Value[0].HostIp -ne '127.0.0.1' -or $bindings[0].Value[0].HostPort -ne $hostPort) {
        throw "G04 container identity or network settings differ for $name"
    }
    return $container
}

function Confirm-FrontendSettings($container) {
    if ($container.Config.Env -cnotcontains "BACKEND_URL=$backendUrl" -or
        $container.Config.Env -cnotcontains "ROOTED_PUBLIC_ORIGIN=$origin") {
        throw 'Frontend API or public origin differs from the staged configuration'
    }
}

function Read-Response($url) {
    return Invoke-WebRequest -Uri $url -TimeoutSec 6 -MaximumRedirection 0
}

function Wait-GraceHomepage {
    $deadline = [datetime]::UtcNow.AddSeconds(35)
    do {
        try { return Read-Response "$origin/c/grace" } catch {
            if ([datetime]::UtcNow -ge $deadline) { throw }
            Start-Sleep -Seconds 1
        }
    } while ($true)
}

$apiImage = ($stack.containers | Where-Object name -eq $apiName).image
$priorImageId = ($stack.containers | Where-Object name -eq $frontendName).image
$priorReplacement = $null
if ($Revision -eq 3) {
    $priorReplacement = Get-Content -Raw -LiteralPath $priorReplacementPath | ConvertFrom-Json
    $v1Backup = 'rooted-v2-g04-stage-frontend-previous'
    if ($priorReplacement.backendImage -ne $apiImage -or $priorReplacement.database -ne $stack.database -or
        $priorReplacement.origin -ne $origin -or $priorReplacement.frontendPreviousContainer -ne $v1Backup -or
        $priorReplacement.frontendPreviousImage -ne $priorImageId -or
        $priorReplacement.frontendImage -notmatch '^sha256:[a-f0-9]{64}$') {
        throw 'Previous frontend replacement evidence differs from G04 staging'
    }
    $retained = (docker inspect $v1Backup | ConvertFrom-Json)[0]
    if ($retained.Image -ne $priorImageId -or $retained.State.Running -or
        $retained.Config.Labels.'rooted.initiative' -ne $label) { throw 'Expected the stopped v1 frontend backup' }
    $priorImageId = $priorReplacement.frontendImage
}
if ($priorImageId -eq $FrontendImageId) { throw 'Expected a newer frontend image' }
$api = Read-StageContainer $apiName $apiImage '80/tcp' '4506'
$prior = Read-StageContainer $frontendName $priorImageId '3000/tcp' '3335'
Confirm-FrontendSettings $prior
$databasePrefix = 'DATABASE_URL='
$databaseEnv = $api.Config.Env | Where-Object { $_.StartsWith($databasePrefix) }
$dbUri = [uri]$databaseEnv.Substring($databasePrefix.Length)
if ($dbUri.Host -ne 'host.docker.internal' -or $dbUri.Port -ne 54350 -or
    $dbUri.AbsolutePath -ne "/$($stack.database)" -or $api.Config.Env -cnotcontains "APP_ORIGIN=$origin" -or
    $api.Config.Env -cnotcontains 'EXTERNAL_SERVICES_ENABLED=false') {
    throw 'Backend, database, or external provider configuration differs'
}

$beforeHome = Read-Response "$apiOrigin$homePath"
$published = ($beforeHome.Content | ConvertFrom-Json).homepage
if (-not $published.published -or -not $published.availability.modules.studyReader -or $published.publicationVersion -lt 2) {
    throw 'Expected the existing reviewed Grace snapshot with Study Reader enabled'
}
if ($priorReplacement -and $published.publicationVersion -ne $priorReplacement.reviewedGraceHomepageVersion) {
    throw 'The reviewed Grace snapshot version differs from the prior replacement'
}
$beforeArchive = Read-Response "$apiOrigin$archivePath"
$expectedPublicationIds = @($fixture.archive.publicationId)
$actualPublicationIds = @(($beforeArchive.Content | ConvertFrom-Json).items.id)
if (($expectedPublicationIds -join ',') -ne ($actualPublicationIds -join ',')) {
    throw 'Published archive has changed from the verified G04 fixtures'
}

$replacementId = $null
docker rename $prior.Id $priorName
try {
    docker stop --time 8 $prior.Id | Out-Null
    $replacementId = docker create --pull=never --name $frontendName --label "rooted.initiative=$label" --network $network `
        --publish 127.0.0.1:3335:3000 --env "BACKEND_URL=$backendUrl" --env "ROOTED_PUBLIC_ORIGIN=$origin" $FrontendImageId
    docker start $replacementId | Out-Null
    $homepage = Wait-GraceHomepage
    $replacement = Read-StageContainer $frontendName $FrontendImageId '3000/tcp' '3335'
    Confirm-FrontendSettings $replacement
    $afterApi = Read-StageContainer $apiName $apiImage '80/tcp' '4506'
    if ($afterApi.Id -ne $api.Id) { throw 'G04 backend container changed during frontend replacement' }

    $afterHome = Read-Response "$origin/api$homePath"
    $afterArchive = Read-Response "$origin/api$archivePath"
    if ($afterHome.Content -cne $beforeHome.Content -or $afterArchive.Content -cne $beforeArchive.Content) {
        throw 'The reviewed homepage or reading archive changed during frontend replacement'
    }
    $ready = Read-Response "$apiOrigin/health/ready"
    $studyChecks = foreach ($id in $expectedPublicationIds) {
        $page = Read-Response "$origin/c/grace/studies/$id"
        $experience = Read-Response "$origin/api$archivePath/$id/experience"
        [ordered]@{ id = $id; reader = $page.StatusCode; experience = $experience.StatusCode }
    }
    [ordered]@{
        replacedAtUtc = [datetime]::UtcNow.ToString('o')
        revision = $Revision
        sourceCommit = $SourceCommit
        backendImage = $afterApi.Image
        backendContainerUnchanged = $true
        backendReady = $ready.StatusCode
        database = $stack.database
        reviewedGraceHomepageVersion = $published.publicationVersion
        reviewedHomepageAndArchiveResponsesUnchanged = $true
        frontendPreviousImage = $priorImageId
        frontendPreviousContainer = $priorName
        frontendImage = $replacement.Image
        frontendContainer = $frontendName
        frontendBinding = '127.0.0.1:3335->3000/tcp'
        homepageStatus = $homepage.StatusCode
        origin = $origin
        studies = $studyChecks
    } | ConvertTo-Json -Depth 5 | Set-Content -Encoding utf8 -LiteralPath $evidencePath
} catch {
    if ($replacementId) { docker rm --force $replacementId | Out-Null }
    docker rename $prior.Id $frontendName
    $state = docker inspect $prior.Id --format '{{.State.Running}}'
    if ($state -ne 'true') { docker start $prior.Id | Out-Null }
    $null = Wait-GraceHomepage
    throw
}

Write-Output "Verified G04 stage frontend $FrontendImageId and preserved the reviewed Grace homepage and both study fixtures."
