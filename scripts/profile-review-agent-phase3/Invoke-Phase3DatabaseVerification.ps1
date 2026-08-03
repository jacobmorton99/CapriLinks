[CmdletBinding()]
param(
  [string]$ContainerName = "caprilinks-profile-review-phase3-$PID",
  [string]$Image = "public.ecr.aws/supabase/postgres@sha256:9faa7279bcf1fd6834e65dc876b11e39cb53030bcb3d653beb7e5668200acbb5",
  [string]$EvidencePath = ""
)

$ErrorActionPreference = "Stop"
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$migrationsRoot = Join-Path $projectRoot "supabase\migrations"
$phase2Root = Join-Path $projectRoot "scripts\profile-review-agent-phase2"
$phase2TestPath = Join-Path $projectRoot `
  "supabase\tests\profile_review_agent_phase2.sql"
$frozenManifestPath = Join-Path $phase2Root `
  "frozen-68-migration-order.sha256"
$phase2ManifestPath = Join-Path $phase2Root `
  "phase2-migration-order.sha256"
$containerCreated = $false
$ephemeralPassword = [Guid]::NewGuid().ToString("N")

if ($ContainerName -notmatch
  '^caprilinks-profile-review-phase3-[A-Za-z0-9_.-]+$') {
  throw "ContainerName must use the caprilinks-profile-review-phase3- prefix and safe characters"
}

if ([string]::IsNullOrWhiteSpace($EvidencePath)) {
  $EvidencePath = Join-Path $projectRoot `
    "artifacts\profile-review-agent-phase3\postgres17-verification-result.json"
}

function Invoke-Docker {
  param(
    [Parameter(Mandatory)][string[]]$DockerArguments,
    [switch]$Quiet
  )

  $output = & docker @DockerArguments
  if ($LASTEXITCODE -ne 0) {
    throw "docker $($DockerArguments -join ' ') failed with exit code $LASTEXITCODE"
  }
  if (-not $Quiet) {
    $output | ForEach-Object { Write-Host $_ }
  }
  return @($output)
}

function Read-MigrationManifest {
  param(
    [Parameter(Mandatory)][string]$Path,
    [Parameter(Mandatory)][int]$ExpectedCount
  )

  if (-not (Test-Path -LiteralPath $Path)) {
    throw "Migration manifest is missing: $Path"
  }

  $items = @(
    Get-Content -LiteralPath $Path |
      Where-Object { $_ -and -not $_.StartsWith("#") } |
      ForEach-Object {
        $parts = $_ -split "\|", 2
        if ($parts.Count -ne 2) {
          throw "Invalid migration manifest line in ${Path}: $_"
        }
        [pscustomobject]@{
          Name = $parts[0]
          Hash = $parts[1].ToLowerInvariant()
        }
      }
  )

  if ($items.Count -ne $ExpectedCount) {
    throw "Expected $ExpectedCount entries in $Path; found $($items.Count)"
  }
  return $items
}

function Assert-MigrationInventory {
  param(
    [Parameter(Mandatory)][object[]]$FrozenItems,
    [Parameter(Mandatory)][object[]]$Phase2Items
  )

  $repositoryNames = [string[]](
    Get-ChildItem -LiteralPath $migrationsRoot -Filter "*.sql" |
      ForEach-Object { $_.Name }
  )
  [Array]::Sort($repositoryNames, [StringComparer]::Ordinal)

  $expectedNames = [string[]]@(
    @($FrozenItems | ForEach-Object { $_.Name }) +
    @($Phase2Items | ForEach-Object { $_.Name })
  )

  if ($repositoryNames.Count -ne 72) {
    throw "Expected exactly 72 migrations; found $($repositoryNames.Count)"
  }

  for ($index = 0; $index -lt 72; $index++) {
    if (-not [StringComparer]::Ordinal.Equals(
      $repositoryNames[$index],
      $expectedNames[$index]
    )) {
      throw "Migration order mismatch at position $($index + 1): expected $($expectedNames[$index]), found $($repositoryNames[$index])"
    }
  }

  $versions = @(
    $repositoryNames | ForEach-Object {
      $stem = [IO.Path]::GetFileNameWithoutExtension($_)
      $parts = $stem -split "_", 2
      if ($parts.Count -ne 2 -or $parts[0] -notmatch '^\d+$') {
        throw "Invalid migration filename: $_"
      }
      $parts[0]
    }
  )
  if (($versions | Sort-Object -Unique).Count -ne 72) {
    throw "Migration versions are not unique"
  }

  if ($repositoryNames[20] -ne
    "202606150002_subscription_status_preflight_values.sql") {
    throw "Subscription-status preflight is not at ordinal position 21"
  }
  if ($repositoryNames[24] -ne
    "2026061600040_email_billing_lifecycle_preflight_values.sql") {
    throw "Unusual 0040 email preflight is not at ordinal position 25"
  }
  if ($repositoryNames[25] -ne
    "202606160004_observability_foundation.sql") {
    throw "Observability foundation is not at ordinal position 26"
  }
  if ($repositoryNames[67] -ne
    "202607280002_disable_subscription_and_billing_writes.sql") {
    throw "Frozen 68-migration prefix no longer ends with the billing lock"
  }
  if ($repositoryNames[68] -ne
    "202607280003_profile_review_agent_capability.sql" -or
    $repositoryNames[71] -ne
    "202607280006_legacy_ai_prescreen_archive_execute.sql") {
    throw "Phase 2 four-migration suffix is not at positions 69 through 72"
  }

  foreach ($item in @($FrozenItems) + @($Phase2Items)) {
    $path = Join-Path $migrationsRoot $item.Name
    if (-not (Test-Path -LiteralPath $path)) {
      throw "Manifest migration is missing: $($item.Name)"
    }
    $actualHash = (
      Get-FileHash -Algorithm SHA256 -LiteralPath $path
    ).Hash.ToLowerInvariant()
    if ($actualHash -ne $item.Hash) {
      throw "SHA-256 mismatch for $($item.Name): expected $($item.Hash), found $actualHash"
    }
  }

  return $repositoryNames
}

function Initialize-Database {
  param([Parameter(Mandatory)][string]$Database)

  Invoke-Docker -Quiet -DockerArguments @(
    "exec", $ContainerName, "createdb", "-U", "postgres",
    "-T", "template0", $Database
  ) | Out-Null
  Invoke-Docker -Quiet -DockerArguments @(
    "exec", $ContainerName, "pg_restore", "-U", "postgres",
    "-d", $Database, "--no-owner", "--no-privileges",
    "/tmp/supabase-system-schema.dump"
  ) | Out-Null

  $historySql = @"
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (
  version text primary key,
  statements text[],
  name text
);
"@
  Invoke-Docker -Quiet -DockerArguments @(
    "exec", $ContainerName, "psql", "-X", "-q",
    "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", $Database,
    "-c", $historySql
  ) | Out-Null
}

function Invoke-MigrationAtomic {
  param(
    [Parameter(Mandatory)][string]$Database,
    [Parameter(Mandatory)][string]$FileName
  )

  $stem = [IO.Path]::GetFileNameWithoutExtension($FileName)
  $parts = $stem -split "_", 2
  if ($parts.Count -ne 2 -or $parts[0] -notmatch '^\d+$') {
    throw "Invalid migration filename: $FileName"
  }
  $historySql = @"
insert into supabase_migrations.schema_migrations(version, name, statements)
values ('$($parts[0])', '$($parts[1])', array[]::text[]);
"@

  Write-Host "APPLY database=$Database file=$FileName"
  Invoke-Docker -Quiet -DockerArguments @(
    "exec", $ContainerName, "psql", "-X", "-q",
    "-v", "ON_ERROR_STOP=1", "--single-transaction",
    "-U", "postgres", "-d", $Database,
    "-f", "/rehearsal/migrations/$FileName",
    "-c", $historySql
  ) | Out-Null
}

function Invoke-SqlFile {
  param(
    [Parameter(Mandatory)][string]$Database,
    [Parameter(Mandatory)][string]$ContainerPath,
    [switch]$TuplesOnly,
    [switch]$Quiet
  )

  Write-Host "SQL database=$Database file=$ContainerPath"
  $arguments = @(
    "exec", $ContainerName, "psql", "-X",
    "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", $Database
  )
  if ($TuplesOnly) {
    $arguments += @("-qAt")
  }
  $arguments += @("-f", $ContainerPath)
  return Invoke-Docker -DockerArguments $arguments -Quiet:$Quiet
}

function Get-Fingerprint {
  param([Parameter(Mandatory)][string]$Database)

  $output = Invoke-SqlFile -Database $Database `
    -ContainerPath "/rehearsal/phase3/sql/fingerprint.sql" `
    -TuplesOnly -Quiet
  $fingerprint = @(
    $output | Where-Object { $_ -match '^[0-9a-f]{64}$' }
  ) | Select-Object -Last 1
  if (-not $fingerprint) {
    throw "Could not obtain the Phase 3 side-effect fingerprint"
  }
  return $fingerprint
}

function Invoke-ConcurrentClaimProof {
  param([Parameter(Mandatory)][string]$Database)

  $claimJob = Start-Job -ArgumentList $ContainerName, $Database -ScriptBlock {
    param($JobContainer, $JobDatabase)
    $jobOutput = & docker exec $JobContainer psql -X -qAt `
      -v ON_ERROR_STOP=1 -U postgres -d $JobDatabase `
      -f "/rehearsal/phase3/sql/concurrency-claim-a.sql" 2>&1
    if ($LASTEXITCODE -ne 0) {
      throw ($jobOutput -join "`n")
    }
    return @($jobOutput)
  }

  try {
    $claimAReady = $false
    for ($attempt = 0; $attempt -lt 40; $attempt++) {
      $activity = Invoke-Docker -Quiet -DockerArguments @(
        "exec", $ContainerName, "psql", "-X", "-qAt",
        "-U", "postgres", "-d", $Database,
        "-c", @"
select count(*)
from pg_stat_activity
where application_name = 'phase3-concurrency-claim-a'
  and state = 'active'
  and query ilike '%pg_sleep%';
"@
      )
      if ((@($activity) | Select-Object -Last 1) -eq "1") {
        $claimAReady = $true
        break
      }
      Start-Sleep -Milliseconds 200
    }
    if (-not $claimAReady) {
      $earlyOutput = @(
        Receive-Job -Job $claimJob -Keep -ErrorAction SilentlyContinue
      )
      throw "Phase 3 claim session A did not reach its lock-holding wait; state=$($claimJob.State); output=$($earlyOutput -join ' ')"
    }

    $stopwatch = [Diagnostics.Stopwatch]::StartNew()
    Invoke-Docker -Quiet -DockerArguments @(
      "exec", $ContainerName, "psql", "-X", "-qAt",
      "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", $Database,
      "-f", "/rehearsal/phase3/sql/concurrency-claim-b.sql"
    ) | Out-Null
    $stopwatch.Stop()

    if ($stopwatch.ElapsedMilliseconds -ge 5000) {
      throw "Session B blocked for $($stopwatch.ElapsedMilliseconds) ms instead of skipping the locked run"
    }

    $completedJob = Wait-Job -Job $claimJob -Timeout 30
    if (-not $completedJob -or $claimJob.State -ne "Completed") {
      throw "Phase 3 claim session A did not complete"
    }
    Receive-Job -Job $claimJob -ErrorAction Stop | ForEach-Object {
      Write-Host $_
    }

    $claimState = Invoke-Docker -Quiet -DockerArguments @(
      "exec", $ContainerName, "psql", "-X", "-qAt",
      "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", $Database,
      "-c", @"
select
  count(*)::text || '|' || count(distinct value)::text
from phase3_rehearsal.state
where key like 'lease:93400000-%';
"@
    )
    if ((@($claimState) | Select-Object -Last 1) -ne "2|2") {
      throw "Concurrent sessions did not retain two distinct lease tokens"
    }

    return $stopwatch.ElapsedMilliseconds
  }
  finally {
    if ($claimJob.State -eq "Running") {
      Stop-Job -Job $claimJob
    }
    Remove-Job -Job $claimJob -Force -ErrorAction SilentlyContinue
  }
}

$frozenItems = @(Read-MigrationManifest `
  -Path $frozenManifestPath -ExpectedCount 68)
$phase2Items = @(Read-MigrationManifest `
  -Path $phase2ManifestPath -ExpectedCount 4)
$migrationNames = [string[]](
  Assert-MigrationInventory `
    -FrozenItems $frozenItems `
    -Phase2Items $phase2Items
)

$scenarioResults = [ordered]@{}
$postgresVersion = $null
$fingerprintBefore = $null
$fingerprintAfter = $null
$skipLockedElapsedMs = $null
$finalSummary = $null

try {
  & docker info --format "{{.ServerVersion}}" | Out-Null
  if ($LASTEXITCODE -ne 0) {
    throw "Docker is unavailable"
  }

  $existing = & docker ps -a `
    --filter "name=^/$ContainerName$" `
    --format "{{.Names}}"
  if ($LASTEXITCODE -ne 0) {
    throw "Could not inspect the exact Phase 3 container name"
  }
  if ($existing) {
    throw "Container '$ContainerName' already exists; choose a unique name"
  }

  Invoke-Docker -Quiet -DockerArguments @(
    "run", "--detach", "--pull", "never", "--network", "none",
    "--name", $ContainerName,
    "--label", "caprilinks.scope=profile-review-phase3-verification",
    "-e", "POSTGRES_PASSWORD=$ephemeralPassword",
    $Image
  ) | Out-Null
  $containerCreated = $true

  $health = ""
  for ($attempt = 0; $attempt -lt 45; $attempt++) {
    $healthOutput = Invoke-Docker -Quiet -DockerArguments @(
      "inspect", "--format",
      "{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}",
      $ContainerName
    )
    $health = @($healthOutput) | Select-Object -Last 1
    if ($health -eq "healthy") {
      break
    }
    Start-Sleep -Seconds 1
  }
  if ($health -ne "healthy") {
    throw "Disposable PostgreSQL 17 container did not become healthy"
  }

  Invoke-Docker -Quiet -DockerArguments @(
    "exec", $ContainerName, "mkdir", "-p",
    "/rehearsal/migrations", "/rehearsal/phase2",
    "/rehearsal/phase3", "/rehearsal/tests"
  ) | Out-Null
  Invoke-Docker -Quiet -DockerArguments @(
    "cp", "$migrationsRoot\.", "${ContainerName}:/rehearsal/migrations"
  ) | Out-Null
  Invoke-Docker -Quiet -DockerArguments @(
    "cp", "$phase2Root\.", "${ContainerName}:/rehearsal/phase2"
  ) | Out-Null
  Invoke-Docker -Quiet -DockerArguments @(
    "cp", "$PSScriptRoot\.", "${ContainerName}:/rehearsal/phase3"
  ) | Out-Null
  Invoke-Docker -Quiet -DockerArguments @(
    "cp", $phase2TestPath,
    "${ContainerName}:/rehearsal/tests/profile_review_agent_phase2.sql"
  ) | Out-Null

  Invoke-Docker -Quiet -DockerArguments @(
    "exec", $ContainerName, "pg_dump", "-U", "postgres",
    "-d", "postgres", "--schema-only", "-Fc",
    "-f", "/tmp/supabase-system-schema.dump"
  ) | Out-Null

  $versionOutput = Invoke-Docker -Quiet -DockerArguments @(
    "exec", $ContainerName, "psql", "-X", "-qAt",
    "-U", "postgres", "-d", "postgres",
    "-c", "select current_setting('server_version');"
  )
  $postgresVersion = @($versionOutput) | Select-Object -Last 1
  if ($postgresVersion -notmatch '^17\.') {
    throw "Pinned container is not PostgreSQL 17: $postgresVersion"
  }

  $database = "phase3_profile_review"
  Write-Host "SCENARIO exact_72_migration_apply"
  Initialize-Database -Database $database
  foreach ($name in $migrationNames) {
    Invoke-MigrationAtomic -Database $database -FileName $name
  }
  $historyCount = Invoke-Docker -Quiet -DockerArguments @(
    "exec", $ContainerName, "psql", "-X", "-qAt",
    "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", $database,
    "-c", "select count(*) from supabase_migrations.schema_migrations;"
  )
  if ((@($historyCount) | Select-Object -Last 1) -ne "72") {
    throw "Disposable database did not record exactly 72 migrations"
  }
  Invoke-SqlFile -Database $database `
    -ContainerPath "/rehearsal/phase2/sql/postdeploy-assertions.sql" `
    -Quiet | Out-Null
  $scenarioResults.exact_72_migration_apply = "passed"

  Write-Host "SCENARIO phase2_contract_regression"
  $phase2Tap = Invoke-SqlFile -Database $database `
    -ContainerPath "/rehearsal/tests/profile_review_agent_phase2.sql" `
    -Quiet
  $phase2TapText = $phase2Tap -join "`n"
  if ($phase2TapText -match '(?m)^not ok\b' -or
    $phase2TapText -match 'Looks like you failed' -or
    $phase2TapText -notmatch '1\.\.102') {
    throw "Phase 2 pgTAP regression suite did not pass all 102 assertions"
  }
  $scenarioResults.phase2_contract_regression = "passed"

  Write-Host "SCENARIO phase3_providerless_runtime_lifecycle"
  Invoke-SqlFile -Database $database `
    -ContainerPath "/rehearsal/phase3/sql/fixture.sql" `
    -Quiet | Out-Null
  $fingerprintBefore = Get-Fingerprint -Database $database
  Invoke-SqlFile -Database $database `
    -ContainerPath "/rehearsal/phase3/sql/queue-fixture.sql" `
    -Quiet | Out-Null
  $skipLockedElapsedMs = Invoke-ConcurrentClaimProof -Database $database
  Invoke-SqlFile -Database $database `
    -ContainerPath "/rehearsal/phase3/sql/runtime-lifecycle.sql" `
    -Quiet | Out-Null
  $fingerprintAfter = Get-Fingerprint -Database $database
  if ($fingerprintAfter -ne $fingerprintBefore) {
    throw "Phase 3 changed an out-of-scope public/auth table"
  }
  $finalOutput = Invoke-SqlFile -Database $database `
    -ContainerPath "/rehearsal/phase3/sql/final-assertions.sql" `
    -TuplesOnly -Quiet
  $summaryLine = @(
    $finalOutput |
      ForEach-Object { $_.Trim() } |
      Where-Object { $_ -match '^\{' }
  ) | Select-Object -First 1
  if (-not $summaryLine) {
    throw "Phase 3 final assertions did not return a JSON summary"
  }
  $finalSummary = $summaryLine | ConvertFrom-Json
  $scenarioResults.concurrent_claim_skip_locked = "passed"
  $scenarioResults.queue_lease_gate_failure_recovery = "passed"
  $scenarioResults.tenant_denial_and_stale_read = "passed"
  $scenarioResults.out_of_scope_side_effect_fingerprint = "passed"

  $evidence = [ordered]@{
    generated_at_utc = [DateTime]::UtcNow.ToString("o")
    scope = "disposable-local-only"
    production_accessed = $false
    staging_accessed = $false
    persistent_supabase_project_accessed = $false
    provider_requested = $false
    provider_calls = 0
    container_network = "none"
    image = $Image
    postgres_version = $postgresVersion
    migration_count = 72
    frozen_prefix_count = 68
    phase2_suffix_count = 4
    versions_unique = $true
    manifests_reused_without_modification = $true
    frozen_manifest_sha256 = (
      Get-FileHash -Algorithm SHA256 -LiteralPath $frozenManifestPath
    ).Hash.ToLowerInvariant()
    phase2_manifest_sha256 = (
      Get-FileHash -Algorithm SHA256 -LiteralPath $phase2ManifestPath
    ).Hash.ToLowerInvariant()
    phase2_pgtap_assertions = 102
    public_table_inventory_count = 76
    permitted_agent_table_count = 8
    fingerprinted_out_of_scope_public_table_count = 68
    auth_tables_fingerprinted = "all auth base tables present in the controlled clone"
    side_effect_fingerprint_before_sha256 = $fingerprintBefore
    side_effect_fingerprint_after_sha256 = $fingerprintAfter
    side_effect_fingerprint_matched = ($fingerprintBefore -eq $fingerprintAfter)
    skip_locked_session_b_elapsed_ms = $skipLockedElapsedMs
    synthetic_runs = [int]$finalSummary.synthetic_runs
    succeeded_runs = [int]$finalSummary.succeeded
    failed_runs = [int]$finalSummary.failed
    cancelled_runs = [int]$finalSummary.cancelled
    database_shadow_gates_enabled_after_verification = [int]$finalSummary.enabled_database_gates
    application_shadow_gate_changed = $false
    checkout_or_billing_flags_changed = $false
    billing_writes_remained_locked = $true
    pro_catalog_active_rows = [int]$finalSummary.active_pro_rows
    manual_rerun_grant_present_in_exact_72_baseline = $false
    scenarios = $scenarioResults
    result = "passed"
  }

  $evidenceDirectory = Split-Path -Parent $EvidencePath
  if (-not (Test-Path -LiteralPath $evidenceDirectory)) {
    [IO.Directory]::CreateDirectory($evidenceDirectory) | Out-Null
  }
  [IO.File]::WriteAllText(
    $EvidencePath,
    ($evidence | ConvertTo-Json -Depth 8) + [Environment]::NewLine,
    [Text.UTF8Encoding]::new($false)
  )

  Write-Host "PHASE3_DATABASE_VERIFICATION_OK postgres=$postgresVersion migrations=72 phase2_assertions=102 provider_calls=0"
  Write-Host "EVIDENCE $EvidencePath"
}
finally {
  if ($containerCreated) {
    & docker rm -f $ContainerName | Out-Null
    if ($LASTEXITCODE -ne 0) {
      Write-Warning "Could not remove exact disposable container '$ContainerName'"
    }
  }
}
