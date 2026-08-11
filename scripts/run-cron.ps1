param([Parameter(Mandatory=$true)][string]$Endpoint)
$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $projectRoot ".env.production"
$logDir  = Join-Path $projectRoot "logs"
$logFile = Join-Path $logDir "cron.log"
if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir -Force | Out-Null }

$line = Get-Content $envFile | Where-Object { $_ -match '^\s*CRON_SECRET\s*=' } | Select-Object -First 1
if (-not $line) { Add-Content $logFile ("[{0}] {1} -> ERROR no CRON_SECRET" -f (Get-Date -Format o), $Endpoint); exit 1 }
$secret = ($line -replace '^\s*CRON_SECRET\s*=\s*', '').Trim().Trim('"').Trim("'")

$url = "http://localhost:3001/api/cron/$Endpoint"
try {
  $resp = Invoke-WebRequest -Uri $url -Headers @{ Authorization = "Bearer $secret" } -Method GET -UseBasicParsing -TimeoutSec 300
  $msg = "[{0}] {1} -> {2}" -f (Get-Date -Format o), $Endpoint, $resp.StatusCode
  Add-Content $logFile $msg
  Write-Output $msg
} catch {
  $code = $null
  if ($_.Exception.Response) { $code = [int]$_.Exception.Response.StatusCode }
  $msg = "[{0}] {1} -> ERROR {2} {3}" -f (Get-Date -Format o), $Endpoint, $code, $_.Exception.Message
  Add-Content $logFile $msg
  Write-Output $msg
  exit 1
}

