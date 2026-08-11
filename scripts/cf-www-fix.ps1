# One-shot: create www DNS record + www->apex 301 redirect rule on Cloudflare.
# Owner-approved 2026-07-24 (production audit: www.fivemcoach.com was NXDOMAIN).
# Reads CLOUDFLARE_API_TOKEN from .env.production; never prints it.
$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)

$line = Get-Content ".env.production" | Where-Object { $_ -match "^CLOUDFLARE_API_TOKEN=" } | Select-Object -First 1
if (-not $line) { throw "CLOUDFLARE_API_TOKEN not found in .env.production" }
$tok = ($line -split "=", 2)[1].Trim()
$h = @{ Authorization = "Bearer $tok"; "Content-Type" = "application/json" }

$zid = (Invoke-RestMethod -Uri "https://api.cloudflare.com/client/v4/zones?name=fivemcoach.com" -Headers $h).result[0].id
Write-Output "zone id prefix: $($zid.Substring(0,6))..."

# 1. DNS record (skip if exists)
$existing = Invoke-RestMethod -Uri "https://api.cloudflare.com/client/v4/zones/$zid/dns_records?name=www.fivemcoach.com" -Headers $h
if ($existing.result.Count -eq 0) {
  $body = @{ type = "CNAME"; name = "www"; content = "fivemcoach.com"; proxied = $true; comment = "www to apex; redirect rule handles 301 (owner-approved 2026-07-24)" } | ConvertTo-Json
  $r = Invoke-RestMethod -Method Post -Uri "https://api.cloudflare.com/client/v4/zones/$zid/dns_records" -Headers $h -Body $body
  Write-Output "DNS: created www CNAME -> fivemcoach.com proxied=$($r.result.proxied)"
} else {
  Write-Output "DNS: www record already exists ($($existing.result[0].type) -> $($existing.result[0].content))"
}

# 2. Redirect rule in the zone's dynamic-redirect ruleset (create ruleset if absent)
$rs = Invoke-RestMethod -Uri "https://api.cloudflare.com/client/v4/zones/$zid/rulesets" -Headers $h
$redirRs = $rs.result | Where-Object { $_.phase -eq "http_request_dynamic_redirect" } | Select-Object -First 1
$rule = @{
  description = "www to apex 301 (owner-approved 2026-07-24)"
  expression  = "(http.host eq `"www.fivemcoach.com`")"
  action      = "redirect"
  action_parameters = @{
    from_value = @{
      status_code = 301
      preserve_query_string = $true
      target_url = @{ expression = "concat(`"https://fivemcoach.com`", http.request.uri.path)" }
    }
  }
}
if ($redirRs) {
  $full = Invoke-RestMethod -Uri "https://api.cloudflare.com/client/v4/zones/$zid/rulesets/$($redirRs.id)" -Headers $h
  $already = $full.result.rules | Where-Object { $_.expression -match "www\.fivemcoach\.com" }
  if ($already) {
    Write-Output "RULE: www redirect already present"
  } else {
    $r2 = Invoke-RestMethod -Method Post -Uri "https://api.cloudflare.com/client/v4/zones/$zid/rulesets/$($redirRs.id)/rules" -Headers $h -Body ($rule | ConvertTo-Json -Depth 8)
    Write-Output "RULE: added to existing ruleset (rules now: $($r2.result.rules.Count))"
  }
} else {
  $newRs = @{ name = "default"; kind = "zone"; phase = "http_request_dynamic_redirect"; rules = @($rule) }
  $r2 = Invoke-RestMethod -Method Post -Uri "https://api.cloudflare.com/client/v4/zones/$zid/rulesets" -Headers $h -Body ($newRs | ConvertTo-Json -Depth 9)
  Write-Output "RULE: created dynamic-redirect ruleset with www rule"
}
Write-Output "DONE. Verify: curl -sI https://www.fivemcoach.com/en/pricing (expect 301 -> apex; DNS may take ~1-2 min)"

