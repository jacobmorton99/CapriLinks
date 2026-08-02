[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$DatabaseUrl,
  [Parameter(Mandatory)][string]$ExpectedHost,
  [string]$ChangeTicket,
  [string]$RecoveryPointId,
  [string]$ApprovalToken,
  [switch]$PostDeploymentVerificationPassed,
  [switch]$PublicSignupDisabled,
  [switch]$CheckoutFeatureFlagDisabled,
  [switch]$StripeEnvironmentCleared,
  [switch]$ProRemainsInactive,
  [switch]$Execute
)

$ErrorActionPreference = "Stop"
$requiredApprovalToken = "APPROVED-CAPRILINKS-BILLING-UNLOCK-20260728"
$postdeployPath = Join-Path $PSScriptRoot "postdeploy-assertions.sql"
$unlockPath = Join-Path $PSScriptRoot "billing-unlock.sql"
$unlockAssertionsPath = Join-Path $PSScriptRoot "billing-unlock-assertions.sql"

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

foreach ($requiredFile in @($postdeployPath, $unlockPath, $unlockAssertionsPath)) {
  if (-not (Test-Path -LiteralPath $requiredFile)) {
    throw "Required billing-unlock package file is missing: $requiredFile"
  }
}

Write-Host "BILLING_UNLOCK_PACKAGE_OK"

if (-not $Execute) {
  Write-Host "VALIDATION_ONLY no database changes were made"
  return
}

if (-not (Get-Command psql -ErrorAction SilentlyContinue)) {
  throw "psql is required for execution"
}
if ($ApprovalToken -ne $requiredApprovalToken) {
  throw "The explicit billing-unlock approval token is missing or incorrect"
}
if ([string]::IsNullOrWhiteSpace($ChangeTicket)) {
  throw "ChangeTicket is required for execution"
}
if ([string]::IsNullOrWhiteSpace($RecoveryPointId)) {
  throw "RecoveryPointId is required for execution"
}
if (-not $PostDeploymentVerificationPassed) {
  throw "PostDeploymentVerificationPassed confirmation is required"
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
if (-not $ProRemainsInactive) {
  throw "ProRemainsInactive confirmation is required"
}

# This assertion must pass while the final migration's database lock is still
# installed. It also proves all 68 migration versions and the final schema.
Invoke-Psql -PsqlArguments @(
  "-X", "-v", "ON_ERROR_STOP=1", "-d", $DatabaseUrl, "-f", $postdeployPath
)

# The grants and their exact assertions commit together. If any assertion
# fails, psql rolls the transaction back and billing remains locked.
Invoke-Psql -PsqlArguments @(
  "-X", "-v", "ON_ERROR_STOP=1", "--single-transaction",
  "-d", $DatabaseUrl, "-f", $unlockPath, "-f", $unlockAssertionsPath
)

Write-Host "BILLING_UNLOCK_OK change_ticket=$ChangeTicket recovery_point=$RecoveryPointId"
Write-Host "CHECKOUT_REMAINS_DISABLED public_signup=false Pro_catalog_active=false"
Write-Host "DIRECT_BILLING_TABLE_DML_REMAINS_DISABLED"
