[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$DatabaseUrl,
  [Parameter(Mandatory)][string]$ExpectedHost,
  [string]$ChangeTicket,
  [string]$ApprovalToken,
  [switch]$Execute
)

$ErrorActionPreference = "Stop"
$requiredApprovalToken = "APPROVED-CAPRILINKS-BILLING-RELOCK-20260728"
$relockPath = Join-Path $PSScriptRoot "billing-relock.sql"
$postdeployPath = Join-Path $PSScriptRoot "postdeploy-assertions.sql"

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

foreach ($requiredFile in @($relockPath, $postdeployPath)) {
  if (-not (Test-Path -LiteralPath $requiredFile)) {
    throw "Required billing-relock package file is missing: $requiredFile"
  }
}

Write-Host "BILLING_RELOCK_PACKAGE_OK"

if (-not $Execute) {
  Write-Host "VALIDATION_ONLY no database changes were made"
  return
}

if (-not (Get-Command psql -ErrorAction SilentlyContinue)) {
  throw "psql is required for execution"
}
if ($ApprovalToken -ne $requiredApprovalToken) {
  throw "The explicit billing-relock approval token is missing or incorrect"
}
if ([string]::IsNullOrWhiteSpace($ChangeTicket)) {
  throw "ChangeTicket is required for execution"
}

Invoke-Psql -PsqlArguments @(
  "-X", "-v", "ON_ERROR_STOP=1", "--single-transaction",
  "-d", $DatabaseUrl, "-f", $relockPath, "-f", $postdeployPath
)

Write-Host "BILLING_RELOCK_OK change_ticket=$ChangeTicket"
Write-Host "BILLING_WRITES_DISABLED Checkout_disabled Pro_catalog_active=false"
