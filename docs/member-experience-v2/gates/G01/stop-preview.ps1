$previewProcesses = Get-CimInstance Win32_Process -Filter "Name='node.exe'"
$previewRoots = @($previewProcesses | Where-Object { $_.CommandLine -like '*gates/G01/serve-preview.mjs*' })
$previewIds = @($previewRoots.ProcessId)
foreach ($level in 1..2) {
  $previewIds += @($previewProcesses | Where-Object { $_.ParentProcessId -in $previewIds } | Select-Object -ExpandProperty ProcessId)
}
$previewIds | Sort-Object -Unique | ForEach-Object { Stop-Process -Id $_ -ErrorAction SilentlyContinue }
Write-Output 'Stopped owned G01 local fixture process tree.'
