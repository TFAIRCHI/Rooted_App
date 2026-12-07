param([Parameter(Mandatory)][ValidatePattern('^sha256:[a-f0-9]{64}$')][string]$FrontendId,[switch]$ShortDesktop)
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$network='rooted-v2-g04-reader-fix'
$name="$network-frontend"
$label='member-v2-g04-reader-fix'
$origin='http://127.0.0.1:3336'
$priorName=if ($ShortDesktop) { 'stage-focus-repair.json' } else { 'stage-health.json' }
$previousName=if ($ShortDesktop) { "$name-before-short-desktop-repair" } else { "$name-before-focus-repair" }
$evidenceName=if ($ShortDesktop) { 'stage-short-desktop-repair.json' } else { 'stage-focus-repair.json' }
$prior=Get-Content (Join-Path $PSScriptRoot $priorName) -Raw | ConvertFrom-Json
if ((docker inspect $name --format '{{index .Config.Labels "rooted.initiative"}} {{.Image}}') -ne "$label $($prior.frontendImage)") { throw 'Wrong stage frontend' }
if ((docker inspect "$network-api" --format '{{.Image}}') -ne $prior.backendImage) { throw 'Unexpected backend artifact' }
docker stop $name | Out-Null
docker rename $name $previousName
docker run --detach --pull=never --name $name --network $network --label "rooted.initiative=$label" --publish 127.0.0.1:3336:3000 --env 'BACKEND_URL=http://rooted-api' --env "ROOTED_PUBLIC_ORIGIN=$origin" $FrontendId | Out-Null
$deadline=[datetime]::UtcNow.AddSeconds(45)
do {
  try {
    $homepage=Invoke-RestMethod -Uri "$origin/api/v1/public/churches/grace/member-v2/homepage" -TimeoutSec 5
    if ($homepage.homepage.availability.modules.studyReader) {break}
  } catch {}
  Start-Sleep -Seconds 2
} while ([datetime]::UtcNow -lt $deadline)
if ($homepage.homepage.publicationVersion -ne $prior.publicationVersion -or (docker inspect $name --format '{{.Image}}') -ne $FrontendId) {throw 'Exact stage frontend unavailable'}
[ordered]@{status='PASS';frontend=$origin;backendImage=$prior.backendImage;frontendImage=$FrontendId;publicationVersion=$homepage.homepage.publicationVersion} | ConvertTo-Json | Set-Content -Encoding utf8 (Join-Path $PSScriptRoot $evidenceName)
