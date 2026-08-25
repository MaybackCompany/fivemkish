# DEPRECATED AND FAIL-CLOSED.
#
# This script previously reset the checkout, built into `.next`, and restarted
# PM2 without a schema gate, post-restart health check, or rollback. It also
# bypassed the rotated-build pointer used by production, so a successful run
# could restart the stale build while reporting that the update was live.
#
# The only supported production release path is:
#
#   bash scripts/deploy.sh
#
# That command must be run from a clean, already-reviewed, committed checkout.
# It synchronizes Prisma, packages a fresh `.next-build<N>/release` with its
# matching public snapshot, promotes an ignored runtime pointer, verifies app,
# database, and search-surface identity, and restores the previous known-good
# release if promotion fails.
#
# Disable and remove any Windows Scheduled Task still invoking this file:
#
#   schtasks /Change /TN "fivemcoach-auto-update" /DISABLE
#
# Automatic reset/pull/deploy is intentionally not retained. Source update and
# production promotion are separate operator decisions.

$ErrorActionPreference = "Stop"

Write-Error @"
scripts/auto-update.ps1 is disabled because it bypasses the production release gates.
Disable the fivemcoach-auto-update Scheduled Task and run bash scripts/deploy.sh
from the clean committed revision you intend to release.
"@

exit 1
