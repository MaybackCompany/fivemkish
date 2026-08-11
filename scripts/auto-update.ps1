# Auto-sync this checkout to origin/<branch>, rebuild, restart pm2.
#
# Wired as the Windows Scheduled Task "fivemcoach-auto-update" (polls every 5 min).
# The task ships DISABLED. Enable it only AFTER origin/main holds the code you
# want live (e.g. after merging design/brand-consistency -> main), because the
# first run will hard-reset this checkout to origin/main.
#
#   Enable:   schtasks /Change /TN "fivemcoach-auto-update" /ENABLE
#   Disable:  schtasks /Change /TN "fivemcoach-auto-update" /DISABLE
#   Run now:  powershell -NoProfile -ExecutionPolicy Bypass -File scripts\auto-update.ps1 -Force
#
# Safety:
#   - Untracked infra files (ecosystem.config.js, .env.production, run-cron.ps1,
#     logs/) are NEVER touched: no `git clean`, reset is --hard only.
#   - Dirty TRACKED files are stashed (recoverable via `git stash list`) before reset.
#   - A lock file prevents overlapping runs.

param(
  [string]$Branch  = "main",
  [string]$AppName = "fivemcoach",
  [switch]$Force
)

$ErrorActionPreference = "Stop"
$proj   = Split-Path -Parent $PSScriptRoot
$logDir = Join-Path $proj "logs"
$log    = Join-Path $logDir "auto-update.log"
$lock   = Join-Path $logDir "auto-update.lock"

if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir -Force | Out-Null }
function Log($m) { $line = "[{0}] {1}" -f (Get-Date -Format o), $m; Add-Content $log $line; Write-Output $line }

# Overlap guard: bail if a run started < 30 min ago; clear stale locks.
if (Test-Path $lock) {
  $age = (Get-Date) - (Get-Item $lock).LastWriteTime
  if ($age.TotalMinutes -lt 30) { Log ("SKIP locked (age {0}m)" -f [int]$age.TotalMinutes); exit 0 }
  Log "WARN stale lock removed"
}
New-Item -ItemType File -Path $lock -Force | Out-Null

try {
  Set-Location $proj

  git fetch origin $Branch --quiet
  if ($LASTEXITCODE -ne 0) { throw "git fetch failed (exit $LASTEXITCODE)" }

  $remote = (git rev-parse "origin/$Branch").Trim()
  $local  = (git rev-parse HEAD).Trim()

  if ($remote -eq $local -and -not $Force) { Log ("OK up-to-date @ {0}" -f $remote.Substring(0,8)); exit 0 }

  Log ("UPDATE {0} -> {1}" -f $local.Substring(0,8), $remote.Substring(0,8))

  # Preserve dirty tracked changes (untracked files left alone).
  $dirty = git status --porcelain --untracked-files=no
  if ($dirty) {
    $stash = "auto-update-{0}" -f (Get-Date -Format yyyyMMdd-HHmmss)
    git stash push -m $stash | Out-Null
    Log ("stashed dirty tracked files as '{0}'" -f $stash)
  }

  git checkout $Branch --quiet
  if ($LASTEXITCODE -ne 0) { throw "git checkout $Branch failed" }
  git reset --hard "origin/$Branch" --quiet
  if ($LASTEXITCODE -ne 0) { throw "git reset failed" }
  Log ("checked out {0} @ {1}" -f $Branch, $remote.Substring(0,8))

  pnpm install --frozen-lockfile
  if ($LASTEXITCODE -ne 0) { throw "pnpm install failed" }
  Log "deps installed"

  pnpm run build
  if ($LASTEXITCODE -ne 0) { throw "build failed" }
  Log "build OK"

  pm2 restart $AppName --update-env
  if ($LASTEXITCODE -ne 0) { throw "pm2 restart failed" }
  Log ("DONE restarted {0} @ {1}" -f $AppName, $remote.Substring(0,8))
}
catch {
  Log ("ERROR {0}" -f $_.Exception.Message)
  exit 1
}
finally {
  Remove-Item $lock -Force -ErrorAction SilentlyContinue
}

