# Auto-push the CURRENT branch to origin whenever it is ahead.
#
# Backup-only automation: it PUSHES local commits to GitHub and does nothing
# else. It never touches the working tree, never builds, never restarts pm2, so
# it CANNOT break production. The counterpart to auto-update.ps1 (which pulls);
# this one only ever writes commits you already made up to origin.
#
# Wire as a Scheduled Task (mirror the fivemcoach-auto-update task's RU/trigger
# so it shares the same stored git credential):
#   schtasks /Create /TN "fivemcoach-auto-push" /SC MINUTE /MO 10 ^
#     /TR "powershell -NoProfile -ExecutionPolicy Bypass -File <repo>\scripts\auto-push.ps1" ^
#     /RU Administrator /F
#   Run now:  powershell -NoProfile -ExecutionPolicy Bypass -File scripts\auto-push.ps1
#
# Requires a valid git credential (see the one-time GitHub token setup). Until
# that exists the push fails loudly and the task shows an error — which is the
# signal that the token still needs provisioning.

param(
  [switch]$Force
)

$ErrorActionPreference = "Stop"
$proj   = Split-Path -Parent $PSScriptRoot
$logDir = Join-Path $proj "logs"
$log    = Join-Path $logDir "auto-push.log"
$lock   = Join-Path $logDir "auto-push.lock"

if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir -Force | Out-Null }
function Log($m) { $line = "[{0}] {1}" -f (Get-Date -Format o), $m; Add-Content $log $line; Write-Output $line }

# Overlap guard: bail if a run started < 15 min ago; clear stale locks.
if (Test-Path $lock) {
  $age = (Get-Date) - (Get-Item $lock).LastWriteTime
  if ($age.TotalMinutes -lt 15) { Log ("SKIP locked (age {0}m)" -f [int]$age.TotalMinutes); exit 0 }
  Log "WARN stale lock removed"
}
New-Item -ItemType File -Path $lock -Force | Out-Null

try {
  Set-Location $proj

  # Never block on an interactive credential prompt: if git has no valid stored
  # credential the push must fail fast (and log ERROR) rather than hang this
  # unattended task waiting on stdin.
  $env:GIT_TERMINAL_PROMPT = "0"

  $branch = (git rev-parse --abbrev-ref HEAD).Trim()
  if ($branch -eq "HEAD") { Log "SKIP detached HEAD (nothing to push)"; exit 0 }

  # Refresh remote tracking so the ahead-count is accurate. A fetch failure
  # (e.g. token not yet provisioned) is non-fatal: fall through and let the push
  # attempt below surface the real error.
  git fetch origin $branch --quiet 2>$null

  $upstream = "origin/$branch"
  git rev-parse --verify --quiet $upstream *> $null
  $hasUpstream = ($LASTEXITCODE -eq 0)

  if ($hasUpstream) {
    $ahead = (git rev-list "$upstream..HEAD" --count).Trim()
    if ($ahead -eq "0" -and -not $Force) { Log ("OK nothing to push ({0})" -f $branch); exit 0 }
    Log ("PUSH {0} commit(s) on {1}" -f $ahead, $branch)
    git push origin $branch --quiet
  } else {
    Log ("PUSH new branch {0} (set upstream)" -f $branch)
    git push -u origin $branch --quiet
  }

  if ($LASTEXITCODE -ne 0) { throw "git push failed (exit $LASTEXITCODE) - is the GitHub token valid?" }
  Log ("DONE pushed {0}" -f $branch)
}
catch {
  Log ("ERROR {0}" -f $_.Exception.Message)
  exit 1
}
finally {
  Remove-Item $lock -Force -ErrorAction SilentlyContinue
}

