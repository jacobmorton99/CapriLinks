[CmdletBinding()]
param(
  [string]$ProjectRoot
)

$ErrorActionPreference = "Stop"
if ([string]::IsNullOrWhiteSpace($ProjectRoot)) {
  $ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
}
$migrationsRoot = Join-Path $ProjectRoot "supabase\migrations"
$manifestPath = Join-Path $PSScriptRoot "migration-order.sha256"

$baselineNames = @(
  "202606120001_extensions_and_enums.sql",
  "202606120002_identity_and_tenancy.sql",
  "202606120003_profiles_subscriptions_and_activation.sql",
  "202606120004_customer_operations.sql",
  "202606120005_platform_operations.sql",
  "202606120006_functions_and_rls.sql",
  "202606120007_api_privileges.sql",
  "202606120008_profile_status_enums.sql",
  "202606120009_profile_vertical_slice.sql",
  "202606120010_profile_runtime_separation.sql",
  "202606120011_restore_api_access.sql",
  "202606130001_harden_anonymous_api_access.sql",
  "202606130002_communications_runtime_phase1.sql",
  "202606130003_communications_runtime_phase2.sql",
  "202606130004_communications_runtime_phase3.sql",
  "202606130005_communications_runtime_hardening.sql",
  "202606130006_sms_outbound_safety_gate.sql",
  "202606140001_portal_data_authorization_hardening.sql",
  "202606140002_communication_hub_operations.sql"
)

$manifest = @(
  Get-Content -LiteralPath $manifestPath |
    Where-Object { $_ -and -not $_.StartsWith("#") } |
    ForEach-Object {
      $parts = $_ -split "\|", 2
      if ($parts.Count -ne 2) {
        throw "Invalid manifest line: $_"
      }
      [pscustomobject]@{
        Name = $parts[0]
        Hash = $parts[1].ToLowerInvariant()
      }
    }
)

if ($baselineNames.Count -ne 19) {
  throw "Expected 19 production baseline migrations"
}
if ($manifest.Count -ne 49) {
  throw "Expected 49 package migrations, found $($manifest.Count)"
}

$correctiveNames = @(
  "202606150002_subscription_status_preflight_values.sql",
  "2026061600040_email_billing_lifecycle_preflight_values.sql",
  "202607280001_location_scoped_pro_catalog_and_cardinality.sql",
  "202607280002_disable_subscription_and_billing_writes.sql"
)
$manifestCorrective = @($manifest | Where-Object { $_.Name -in $correctiveNames })
if ($manifestCorrective.Count -ne 4) {
  throw "The manifest must contain exactly four named corrective migrations"
}
if (($manifest.Count - $manifestCorrective.Count) -ne 45) {
  throw "The manifest must contain exactly 45 historical migrations"
}

$expectedOrder = @($baselineNames + @($manifest.Name))
$actualNames = @(
  Get-ChildItem -LiteralPath $migrationsRoot -Filter "*.sql" |
    ForEach-Object { $_.Name }
)
if ($actualNames.Count -ne 68) {
  throw "Expected exactly 68 repository migrations, found $($actualNames.Count)"
}

$missing = @($expectedOrder | Where-Object { $_ -notin $actualNames })
$unexpected = @($actualNames | Where-Object { $_ -notin $expectedOrder })
if ($missing.Count -gt 0 -or $unexpected.Count -gt 0) {
  throw "Migration inventory mismatch. Missing=[$($missing -join ', ')] Unexpected=[$($unexpected -join ', ')]"
}

$versions = @(
  $expectedOrder | ForEach-Object {
    $parts = $_ -split "_", 2
    if ($parts.Count -ne 2 -or $parts[0] -notmatch "^\d+$") {
      throw "Invalid migration filename: $_"
    }
    $parts[0]
  }
)
$duplicates = @(
  $versions |
    Group-Object |
    Where-Object { $_.Count -ne 1 } |
    ForEach-Object { $_.Name }
)
if ($duplicates.Count -gt 0) {
  throw "Duplicate migration versions: $($duplicates -join ', ')"
}

$ordinalOrder = [string[]]$actualNames.Clone()
[Array]::Sort($ordinalOrder, [StringComparer]::Ordinal)
if (($ordinalOrder -join "`n") -cne ($expectedOrder -join "`n")) {
  throw "Repository filenames do not sort into the manifest's intended execution order"
}

if ("2026061600080_email_billing_lifecycle_preflight_values.sql" -in $actualNames) {
  throw "Unsafe superseded corrective filename remains in the repository"
}

$expectedPositions = @{
  "202606150002_subscription_status_preflight_values.sql" = 21
  "2026061600040_email_billing_lifecycle_preflight_values.sql" = 25
  "202607280001_location_scoped_pro_catalog_and_cardinality.sql" = 67
  "202607280002_disable_subscription_and_billing_writes.sql" = 68
}
foreach ($entry in $expectedPositions.GetEnumerator()) {
  $actualPosition = [Array]::IndexOf($expectedOrder, $entry.Key) + 1
  if ($actualPosition -ne $entry.Value) {
    throw "Incorrect position for $($entry.Key): expected $($entry.Value), found $actualPosition"
  }
}

foreach ($item in $manifest) {
  $path = Join-Path $migrationsRoot $item.Name
  $actualHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $path).Hash.ToLowerInvariant()
  if ($actualHash -ne $item.Hash) {
    throw "SHA-256 mismatch for $($item.Name)"
  }
}

Write-Host "MIGRATION_INVENTORY_OK total=68 baseline=19 historical=45 corrective=4 versions_unique=68"
Write-Host "MIGRATION_ORDER_OK subscription_preflight=21 email_preflight=25 location_pro=67 billing_lock=68"
Write-Host "MIGRATION_HASHES_OK package=49"
