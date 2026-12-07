param(
 [Parameter(Mandatory)][ValidatePattern('^sha256:[a-f0-9]{64}$')][string]$BackendId,
 [Parameter(Mandatory)][ValidatePattern('^sha256:[a-f0-9]{64}$')][string]$FrontendId
)
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$label="member-v2-g04-reader-fix"
$network="rooted-v2-g04-reader-fix"
$origin="http://127.0.0.1:3336"
$source="rooted-v2-g04-stage-api"
if ((docker inspect $source --format '{{index .Config.Labels "rooted.initiative"}}') -ne 'member-v2-g04') { throw 'Expected isolated G04 fixture' }
$prefix='DATABASE_URL='
$entry=docker inspect $source --format '{{range .Config.Env}}{{println .}}{{end}}' | Where-Object { $_.StartsWith($prefix) }
$url=[uri]$entry.Substring($prefix.Length)
if ($url.Host -ne 'host.docker.internal' -or $url.Port -ne 54350 -or $url.AbsolutePath -notmatch '^/gather_g04_stage_[a-f0-9]{32}$') { throw 'Unexpected synthetic database' }
docker network create --label "rooted.initiative=$label" $network | Out-Null
$env:DATABASE_URL=$url.AbsoluteUri
try {
 docker run --detach --pull=never --name "$network-api" --network $network --network-alias rooted-api --label "rooted.initiative=$label" --publish 127.0.0.1:4507:80 --env DATABASE_URL --env 'NODE_ENV=test' --env 'PORT=80' --env "APP_ORIGIN=$origin" --env 'ROOTED_MEMBER_V2_ENABLED=true' --env 'ROOTED_MEMBER_V2_PILOT_CHURCH_IDS=["10000000-0000-4000-8000-000000000001"]' --env 'EXTERNAL_SERVICES_ENABLED=false' --env 'STUDY_SPEECH_ENABLED=false' "$BackendId" | Out-Null
} finally {
 Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
}
docker run --detach --pull=never --name "$network-frontend" --network $network --label "rooted.initiative=$label" --publish 127.0.0.1:3336:3000 --env 'BACKEND_URL=http://rooted-api' --env "ROOTED_PUBLIC_ORIGIN=$origin" "$FrontendId" | Out-Null
$deadline=[datetime]::UtcNow.AddSeconds(45)
do {
 try {
  $health=Invoke-RestMethod -Uri 'http://127.0.0.1:4507/health/ready' -TimeoutSec 5
  $homepage=Invoke-RestMethod -Uri "$origin/api/v1/public/churches/grace/member-v2/homepage" -TimeoutSec 5
  if ($health.status -eq 'ok' -and $health.schema -eq 'current' -and $homepage.homepage.availability.modules.studyReader) { break }
 } catch {}
 Start-Sleep -Seconds 2
} while ([datetime]::UtcNow -lt $deadline)
if ($health.status -ne 'ok' -or -not $homepage.homepage.availability.modules.studyReader) {throw 'G04 stage unavailable'}
[ordered]@{status='PASS'; frontend=$origin; backend='http://127.0.0.1:4507'; backendImage=(docker inspect "$network-api" --format '{{.Image}}'); frontendImage=(docker inspect "$network-frontend" --format '{{.Image}}'); health=$health; publicationVersion=$homepage.homepage.publicationVersion } | ConvertTo-Json -Depth 5 | Set-Content -Encoding utf8 (Join-Path $PSScriptRoot 'stage-health.json')
