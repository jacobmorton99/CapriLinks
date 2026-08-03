[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$DatabaseUrl,
  [Parameter(Mandatory)][string]$ExpectedHost,
  [string]$ChangeTicket,
  [string]$RecoveryPointId,
  [string]$ApprovalToken,
  [switch]$PublicSignupDisabled,
  [switch]$CheckoutFeatureFlagDisabled,
  [switch]$StripeEnvironmentCleared,
  [switch]$BillingMaintenanceDeployed,
  [switch]$Execute
)

$ErrorActionPreference = "Stop"
$requiredApprovalToken = "APPROVED-CAPRILINKS-MIGRATION-20260728"
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$migrationsRoot = Join-Path $projectRoot "supabase\migrations"
$manifestPath = Join-Path $PSScriptRoot "migration-order.sha256"
$predeployPath = Join-Path $PSScriptRoot "predeploy-checks.sql"
$postdeployPath = Join-Path $PSScriptRoot "postdeploy-assertions.sql"
$twoLocationTestsPath = Join-Path $PSScriptRoot "standard-pro-two-location-tests.sql"
$fenceInstalled = $false

& (Join-Path $PSScriptRoot "Test-MigrationPackage.ps1") -ProjectRoot $projectRoot

function Invoke-Psql {
  param([Parameter(Mandatory)][string[]]$PsqlArguments)
  & psql @PsqlArguments
  if ($LASTEXITCODE -ne 0) {
    throw "psql failed with exit code $LASTEXITCODE"
  }
}

$targetUri = [Uri]$DatabaseUrl
if ($targetUri.Scheme -notin @("postgres", "postgresql")) {
  throw "DatabaseUrl must use postgres:// or postgresql://"
}
if ($targetUri.DnsSafeHost -ne $ExpectedHost) {
  throw "Database host mismatch; expected '$ExpectedHost'"
}

$manifest = @(
  Get-Content -LiteralPath $manifestPath |
    Where-Object { $_ -and -not $_.StartsWith("#") } |
    ForEach-Object {
      $parts = $_ -split "\|", 2
      if ($parts.Count -ne 2) {
        throw "Invalid manifest line: $_"
      }
      [pscustomobject]@{ Name = $parts[0]; Hash = $parts[1].ToLowerInvariant() }
    }
)
if ($manifest.Count -ne 49) {
  throw "Expected 49 package migrations, found $($manifest.Count)"
}

foreach ($item in $manifest) {
  $path = Join-Path $migrationsRoot $item.Name
  if (-not (Test-Path -LiteralPath $path)) {
    throw "Manifest migration is missing: $($item.Name)"
  }
  $actualHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $path).Hash.ToLowerInvariant()
  if ($actualHash -ne $item.Hash) {
    throw "SHA-256 mismatch for $($item.Name)"
  }
}

Write-Host "MANIFEST_OK package=49 historical=45 corrective=4"

if (-not $Execute) {
  Write-Host "VALIDATION_ONLY no database changes were made"
  return
}

$psqlCommand = Get-Command psql -ErrorAction SilentlyContinue
if (-not $psqlCommand) {
  throw "psql is required for execution"
}

if ($ApprovalToken -ne $requiredApprovalToken) {
  throw "The explicit approval token is missing or incorrect"
}
if ([string]::IsNullOrWhiteSpace($ChangeTicket)) {
  throw "ChangeTicket is required for execution"
}
if ([string]::IsNullOrWhiteSpace($RecoveryPointId)) {
  throw "RecoveryPointId is required for execution"
}
if (-not $PublicSignupDisabled) {
  throw "PublicSignupDisabled confirmation is required"
}
if (-not $CheckoutFeatureFlagDisabled) {
  throw "CheckoutFeatureFlagDisabled confirmation is required"
}
if (-not $StripeEnvironmentCleared) {
  throw "StripeEnvironmentCleared confirmation is required"
}
if (-not $BillingMaintenanceDeployed) {
  throw "BillingMaintenanceDeployed confirmation is required"
}

Invoke-Psql -PsqlArguments @(
  "-X", "-v", "ON_ERROR_STOP=1", "-d", $DatabaseUrl, "-f", $predeployPath
)

try {
  # Hard API fence for the entire migration window. Historical GRANT statements
  # cannot bypass missing schema USAGE. The database owner remains able to apply
  # and test migrations.
  Invoke-Psql -PsqlArguments @(
    "-X", "-v", "ON_ERROR_STOP=1", "-d", $DatabaseUrl,
    "-c", "revoke usage on schema public from anon, authenticated, service_role;"
  )
  $fenceInstalled = $true
  Write-Host "PUBLIC_SCHEMA_FENCE_INSTALLED"

  foreach ($item in $manifest) {
    $path = Join-Path $migrationsRoot $item.Name
    $stem = [System.IO.Path]::GetFileNameWithoutExtension($item.Name)
    $parts = $stem -split "_", 2
    if ($parts.Count -ne 2 -or $parts[0] -notmatch "^\d+$") {
      throw "Invalid migration filename: $($item.Name)"
    }

    $historySql = @"
insert into supabase_migrations.schema_migrations(version, name, statements)
values ('$($parts[0])', '$($parts[1])', array[]::text[]);
"@

    Write-Host "APPLY $($item.Name)"
    Invoke-Psql -PsqlArguments @(
      "-X", "-v", "ON_ERROR_STOP=1", "--single-transaction",
      "-d", $DatabaseUrl, "-f", $path, "-c", $historySql
    )
  }

  Invoke-Psql -PsqlArguments @(
    "-X", "-v", "ON_ERROR_STOP=1", "-d", $DatabaseUrl, "-f", $postdeployPath
  )
  Invoke-Psql -PsqlArguments @(
    "-X", "-v", "ON_ERROR_STOP=1", "-d", $DatabaseUrl,
    "-f", $twoLocationTestsPath
  )

  # General authenticated/service API access can return after the final
  # migration has separately revoked all subscription and billing write paths.
  Invoke-Psql -PsqlArguments @(
    "-X", "-v", "ON_ERROR_STOP=1", "-d", $DatabaseUrl,
    "-c", "grant usage on schema public to authenticated, service_role;"
  )
  $fenceInstalled = $false

  Invoke-Psql -PsqlArguments @(
    "-X", "-v", "ON_ERROR_STOP=1", "-d", $DatabaseUrl, "-f", $postdeployPath
  )
  Write-Host "DEPLOYMENT_OK change_ticket=$ChangeTicket recovery_point=$RecoveryPointId"
  Write-Host "BILLING_WRITES_REMAIN_DISABLED Pro_catalog_active=false"
}
catch {
  if ($fenceInstalled) {
    Write-Error `
      "Migration stopped with the public schema fence still installed. Keep writes disabled and follow the recovery runbook. $($_.Exception.Message)"
  }
  throw
}
