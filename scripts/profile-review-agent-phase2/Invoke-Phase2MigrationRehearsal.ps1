[CmdletBinding()]
param(
  [string]$ContainerName = "caprilinks-profile-review-phase2-$PID",
  [string]$Image = "public.ecr.aws/supabase/postgres@sha256:9faa7279bcf1fd6834e65dc876b11e39cb53030bcb3d653beb7e5668200acbb5",
  [string]$EvidencePath = ""
)

$ErrorActionPreference = "Stop"
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$migrationsRoot = Join-Path $projectRoot "supabase\migrations"
$testsRoot = Join-Path $projectRoot "supabase\tests"
$frozenManifestPath = Join-Path $PSScriptRoot "frozen-68-migration-order.sha256"
$phase2ManifestPath = Join-Path $PSScriptRoot "phase2-migration-order.sha256"
$sqlRoot = Join-Path $PSScriptRoot "sql"
$containerCreated = $false
$ephemeralPassword = [Guid]::NewGuid().ToString("N")

if ($ContainerName -notmatch '^caprilinks-profile-review-phase2-[A-Za-z0-9_.-]+$') {
  throw "ContainerName must begin with caprilinks-profile-review-phase2- and contain only safe name characters"
}

if ([string]::IsNullOrWhiteSpace($EvidencePath)) {
  $EvidencePath = Join-Path $projectRoot `
    "artifacts\profile-review-agent-phase2\postgres17-rehearsal-result.json"
}

function Invoke-Docker {
  param(
    [Parameter(Mandatory)]
    [string[]]$DockerArguments,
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
          throw "Invalid manifest line in ${Path}: $_"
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
      throw "Ordinal migration mismatch at position $($index + 1): expected $($expectedNames[$index]), found $($repositoryNames[$index])"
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
    throw "The unusual 0040 email preflight is not at ordinal position 25"
  }
  if ($repositoryNames[25] -ne
    "202606160004_observability_foundation.sql") {
    throw "Observability foundation is not at ordinal position 26"
  }
  if ($repositoryNames[67] -ne
    "202607280002_disable_subscription_and_billing_writes.sql") {
    throw "The frozen 68-file prefix no longer ends with the billing lock"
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

function Clone-Database {
  param(
    [Parameter(Mandatory)][string]$Template,
    [Parameter(Mandatory)][string]$Database
  )

  Invoke-Docker -Quiet -DockerArguments @(
    "exec", $ContainerName, "createdb", "-U", "postgres",
    "-T", $Template, $Database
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

function Invoke-RawMigration {
  param(
    [Parameter(Mandatory)][string]$Database,
    [Parameter(Mandatory)][string]$FileName
  )

  Write-Host "REPEAT_RAW database=$Database file=$FileName"
  Invoke-Docker -Quiet -DockerArguments @(
    "exec", $ContainerName, "psql", "-X", "-q",
    "-v", "ON_ERROR_STOP=1", "--single-transaction",
    "-U", "postgres", "-d", $Database,
    "-f", "/rehearsal/migrations/$FileName"
  ) | Out-Null
}

function Invoke-MigrationRange {
  param(
    [Parameter(Mandatory)][string]$Database,
    [Parameter(Mandatory)][string[]]$Names
  )
  foreach ($name in $Names) {
    Invoke-MigrationAtomic -Database $Database -FileName $name
  }
}

function Invoke-PendingMigrations {
  param(
    [Parameter(Mandatory)][string]$Database,
    [Parameter(Mandatory)][string[]]$Names
  )

  $appliedOutput = Invoke-Docker -Quiet -DockerArguments @(
    "exec", $ContainerName, "psql", "-X", "-qAt",
    "-U", "postgres", "-d", $Database,
    "-c", "select version from supabase_migrations.schema_migrations;"
  )
  $applied = @{}
  foreach ($version in @($appliedOutput)) {
    if (-not [string]::IsNullOrWhiteSpace($version)) {
      $applied[$version.Trim()] = $true
    }
  }

  $pending = @()
  foreach ($name in $Names) {
    $version = ([IO.Path]::GetFileNameWithoutExtension($name) -split "_", 2)[0]
    if (-not $applied.ContainsKey($version)) {
      $pending += $name
    }
  }
  foreach ($name in $pending) {
    Invoke-MigrationAtomic -Database $Database -FileName $name
  }
  Write-Host "PENDING database=$Database count=$($pending.Count)"
  return $pending.Count
}

function Invoke-SqlFile {
  param(
    [Parameter(Mandatory)][string]$Database,
    [Parameter(Mandatory)][string]$ContainerPath,
    [switch]$Quiet
  )

  Write-Host "SQL database=$Database file=$ContainerPath"
  $arguments = @(
    "exec", $ContainerName, "psql", "-X",
    "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", $Database,
    "-f", $ContainerPath
  )
  Invoke-Docker -DockerArguments $arguments -Quiet:$Quiet
}

function Get-SideEffectFingerprint {
  param([Parameter(Mandatory)][string]$Database)

  $output = Invoke-Docker -Quiet -DockerArguments @(
    "exec", $ContainerName, "psql", "-X", "-qAt",
    "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", $Database,
    "-f", "/rehearsal/package/sql/side-effect-fingerprint.sql"
  )
  $fingerprint = @(
    $output | Where-Object { $_ -match '^[0-9a-f]{64}$' }
  ) | Select-Object -Last 1
  if (-not $fingerprint) {
    throw "Could not obtain side-effect fingerprint for $Database"
  }
  return $fingerprint
}

function Assert-Equal {
  param(
    [Parameter(Mandatory)][object]$Actual,
    [Parameter(Mandatory)][object]$Expected,
    [Parameter(Mandatory)][string]$Message
  )
  if ($Actual -ne $Expected) {
    throw "${Message}: expected '$Expected', found '$Actual'"
  }
}

function Invoke-ExpectedArchiveFailure {
  param([Parameter(Mandatory)][string]$Database)

  $fileName = "202607280006_legacy_ai_prescreen_archive_execute.sql"
  $historySql = @"
insert into supabase_migrations.schema_migrations(version, name, statements)
values ('202607280006', 'legacy_ai_prescreen_archive_execute', array[]::text[]);
"@
  Write-Host "EXPECT_FAILURE database=$Database file=$fileName"
  $previousErrorActionPreference = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try {
    $output = & docker exec $ContainerName psql -X -q `
      -v ON_ERROR_STOP=1 --single-transaction `
      -U postgres -d $Database `
      -f "/rehearsal/migrations/$fileName" `
      -c $historySql 2>&1
    $exitCode = $LASTEXITCODE
  }
  finally {
    $ErrorActionPreference = $previousErrorActionPreference
  }
  $output | ForEach-Object { Write-Host $_ }
  if ($exitCode -eq 0) {
    throw "Archive sabotage did not fail the corrective migration"
  }
  if (($output -join "`n") -notmatch
    'Legacy ai_prescreen archive verification failed') {
    throw "Archive sabotage failed for an unexpected reason"
  }
}

function Invoke-GateCloseClaimProof {
  param([Parameter(Mandatory)][string]$Database)

  $claimJob = Start-Job -ArgumentList $ContainerName, $Database -ScriptBlock {
    param($JobContainer, $JobDatabase)
    $jobOutput = & docker exec $JobContainer psql -X -qAt `
      -v ON_ERROR_STOP=1 -U postgres -d $JobDatabase `
      -f "/rehearsal/package/sql/gate-claim-hold.sql" 2>&1
    if ($LASTEXITCODE -ne 0) {
      throw ($jobOutput -join "`n")
    }
    return @($jobOutput)
  }

  try {
    $claimReady = $false
    for ($attempt = 0; $attempt -lt 40; $attempt++) {
      $activity = Invoke-Docker -Quiet -DockerArguments @(
        "exec", $ContainerName, "psql", "-X", "-qAt",
        "-U", "postgres", "-d", $Database,
        "-c", @"
select count(*)
from pg_stat_activity
where application_name = 'phase2-gate-claim-hold'
  and state = 'active'
  and query ilike '%pg_sleep%';
"@
      )
      if ((@($activity) | Select-Object -Last 1) -eq "1") {
        $claimReady = $true
        break
      }
      Start-Sleep -Milliseconds 200
    }
    if (-not $claimReady) {
      throw "Gate-lock claim session did not reach its lock-holding wait state"
    }

    $gateStopwatch = [Diagnostics.Stopwatch]::StartNew()
    Invoke-Docker -Quiet -DockerArguments @(
      "exec", $ContainerName, "psql", "-X", "-q",
      "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", $Database,
      "-c", @"
update public.profile_review_agent_settings
set shadow_enabled = false
where environment = 'development';
"@
    ) | Out-Null
    $gateStopwatch.Stop()

    if ($gateStopwatch.ElapsedMilliseconds -lt 4000) {
      throw "Database gate closed in $($gateStopwatch.ElapsedMilliseconds) ms while a claim transaction was still active"
    }

    $completedJob = Wait-Job -Job $claimJob -Timeout 30
    if (-not $completedJob -or $claimJob.State -ne "Completed") {
      throw "Gate-lock claim session did not complete"
    }
    $claimOutput = @(Receive-Job -Job $claimJob -ErrorAction Stop)
    $claimOutput | ForEach-Object { Write-Host $_ }
    if (($claimOutput -join "`n") -notmatch
      '99800000-0000-0000-0000-000000000003') {
      throw "Gate-lock claim did not return the intended queued run"
    }

    $assertionOutput = Invoke-Docker -Quiet -DockerArguments @(
      "exec", $ContainerName, "psql", "-X", "-qAt",
      "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", $Database,
      "-c", @"
select
  setting.shadow_enabled::text || '|' ||
  (
    select count(*)::text
    from public.profile_review_agent_runs run
    where run.profile_revision_id =
      '99800000-0000-0000-0000-000000000003'
      and run.status = 'running'
  ) || '|' ||
  (
    select count(*)::text
    from public.profile_review_agent_events event_record
    join public.profile_review_agent_runs run
      on run.id = event_record.run_id
    where run.profile_revision_id =
      '99800000-0000-0000-0000-000000000003'
      and event_record.event_type = 'run.claimed'
  )
from public.profile_review_agent_settings setting
where setting.environment = 'development';
"@
    )
    if ((@($assertionOutput) | Select-Object -Last 1) -ne "false|1|1") {
      throw "Gate-lock claim postcondition failed: $($assertionOutput -join ' ')"
    }

    return $gateStopwatch.ElapsedMilliseconds
  }
  finally {
    if ($claimJob.State -eq "Running") {
      Stop-Job -Job $claimJob
    }
    Remove-Job -Job $claimJob -Force -ErrorAction SilentlyContinue
  }
}

function Invoke-TrueConcurrencyProof {
  param([Parameter(Mandatory)][string]$Database)

  Invoke-SqlFile -Database $Database `
    -ContainerPath "/rehearsal/package/sql/concurrency-fixture.sql" `
    -Quiet | Out-Null

  $claimJob = Start-Job -ArgumentList $ContainerName, $Database -ScriptBlock {
    param($JobContainer, $JobDatabase)
    $jobOutput = & docker exec $JobContainer psql -X -qAt `
      -v ON_ERROR_STOP=1 -U postgres -d $JobDatabase `
      -f "/rehearsal/package/sql/concurrency-claim-a.sql" 2>&1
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
where application_name = 'phase2-concurrency-claim-a'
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
      throw "Claim session A did not reach its lock-holding wait state"
    }

    $stopwatch = [Diagnostics.Stopwatch]::StartNew()
    $claimBOutput = Invoke-Docker -Quiet -DockerArguments @(
      "exec", $ContainerName, "psql", "-X", "-qAt",
      "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", $Database,
      "-f", "/rehearsal/package/sql/concurrency-claim-b.sql"
    )
    $stopwatch.Stop()

    if ($stopwatch.ElapsedMilliseconds -ge 5000) {
      throw "Session B blocked for $($stopwatch.ElapsedMilliseconds) ms instead of skipping the locked run"
    }
    if (($claimBOutput -join "`n") -notmatch '"run_id"') {
      throw "Session B did not claim the second eligible run"
    }

    $completedJob = Wait-Job -Job $claimJob -Timeout 30
    if (-not $completedJob -or $claimJob.State -ne "Completed") {
      throw "Claim session A did not complete"
    }
    Receive-Job -Job $claimJob -ErrorAction Stop | ForEach-Object {
      Write-Host $_
    }
  }
  finally {
    if ($claimJob.State -eq "Running") {
      Stop-Job -Job $claimJob
    }
    Remove-Job -Job $claimJob -Force -ErrorAction SilentlyContinue
  }

  $enqueueJobs = @()
  $enqueueJobs += Start-Job `
    -ArgumentList $ContainerName, $Database `
    -ScriptBlock {
      param($JobContainer, $JobDatabase)
      $jobOutput = & docker exec $JobContainer psql -X -qAt `
        -v ON_ERROR_STOP=1 -U postgres -d $JobDatabase `
        -f "/rehearsal/package/sql/concurrency-enqueue.sql" 2>&1
      if ($LASTEXITCODE -ne 0) {
        throw ($jobOutput -join "`n")
      }
      return @($jobOutput)
    }
  $enqueueJobs += Start-Job `
    -ArgumentList $ContainerName, $Database `
    -ScriptBlock {
      param($JobContainer, $JobDatabase)
      $jobOutput = & docker exec $JobContainer psql -X -qAt `
        -v ON_ERROR_STOP=1 -U postgres -d $JobDatabase `
        -f "/rehearsal/package/sql/concurrency-enqueue.sql" 2>&1
      if ($LASTEXITCODE -ne 0) {
        throw ($jobOutput -join "`n")
      }
      return @($jobOutput)
    }
  try {
    foreach ($job in $enqueueJobs) {
      $completedJob = Wait-Job -Job $job -Timeout 30
      if (-not $completedJob -or $job.State -ne "Completed") {
        throw "Concurrent enqueue session did not complete"
      }
      Receive-Job -Job $job -ErrorAction Stop | ForEach-Object {
        Write-Host $_
      }
    }
  }
  finally {
    foreach ($job in $enqueueJobs) {
      if ($job.State -eq "Running") {
        Stop-Job -Job $job
      }
      Remove-Job -Job $job -Force -ErrorAction SilentlyContinue
    }
  }

  $gateCloseElapsedMs = Invoke-GateCloseClaimProof -Database $Database

  Invoke-SqlFile -Database $Database `
    -ContainerPath "/rehearsal/package/sql/concurrency-assertions.sql" `
    -Quiet | Out-Null

  return [pscustomobject]@{
    SkipLockedElapsedMs = $stopwatch.ElapsedMilliseconds
    GateCloseElapsedMs = $gateCloseElapsedMs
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
$frozenNames = [string[]]@($frozenItems | ForEach-Object { $_.Name })
$phase2Names = [string[]]@($phase2Items | ForEach-Object { $_.Name })

$scenarioResults = [ordered]@{}
$sideEffectFingerprint = $null
$concurrencyElapsedMs = $null
$gateCloseElapsedMs = $null
$postgresVersion = $null
$legacyArchiveEvidence = $null
$noLegacyEvidence = $null
$sabotageFailureEvidence = $null
$sabotageRecoveryEvidence = $null

try {
  & docker info --format "{{.ServerVersion}}" | Out-Null
  if ($LASTEXITCODE -ne 0) {
    throw "Docker is unavailable"
  }

  $existing = & docker ps -a `
    --filter "name=^/$ContainerName$" `
    --format "{{.Names}}"
  if ($LASTEXITCODE -ne 0) {
    throw "Could not inspect the exact rehearsal container name"
  }
  if ($existing) {
    throw "Container '$ContainerName' already exists; choose a unique name"
  }

  Invoke-Docker -Quiet -DockerArguments @(
    "run", "--detach", "--pull", "never", "--network", "none",
    "--name", $ContainerName,
    "--label", "caprilinks.scope=profile-review-phase2-rehearsal",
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
    "/rehearsal/migrations", "/rehearsal/package",
    "/rehearsal/tests"
  ) | Out-Null
  Invoke-Docker -Quiet -DockerArguments @(
    "cp", "$migrationsRoot\.", "${ContainerName}:/rehearsal/migrations"
  ) | Out-Null
  Invoke-Docker -Quiet -DockerArguments @(
    "cp", "$PSScriptRoot\.", "${ContainerName}:/rehearsal/package"
  ) | Out-Null
  Invoke-Docker -Quiet -DockerArguments @(
    "cp",
    (Join-Path $testsRoot "profile_review_agent_phase2.sql"),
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

  Write-Host "SCENARIO fresh_install"
  Initialize-Database -Database "phase2_fresh_install"
  Invoke-MigrationRange -Database "phase2_fresh_install" -Names $migrationNames
  Invoke-SqlFile -Database "phase2_fresh_install" `
    -ContainerPath "/rehearsal/package/sql/postdeploy-assertions.sql" `
    -Quiet | Out-Null
  Invoke-SqlFile -Database "phase2_fresh_install" `
    -ContainerPath "/rehearsal/tests/profile_review_agent_phase2.sql" `
    -Quiet | Out-Null
  Assert-Equal `
    -Actual (Invoke-PendingMigrations `
      -Database "phase2_fresh_install" -Names $migrationNames) `
    -Expected 0 `
    -Message "Fresh-install repeated deployment must have zero pending migrations"
  $scenarioResults.fresh_install = "passed"

  Write-Host "SCENARIO production_baseline_upgrade"
  Initialize-Database -Database "phase2_production_baseline"
  Invoke-MigrationRange -Database "phase2_production_baseline" `
    -Names ([string[]]$migrationNames[0..18])
  Invoke-MigrationRange -Database "phase2_production_baseline" `
    -Names ([string[]]$migrationNames[19..67])
  $baselineFingerprint = Get-SideEffectFingerprint `
    -Database "phase2_production_baseline"
  Invoke-MigrationRange -Database "phase2_production_baseline" `
    -Names $phase2Names
  $upgradedFingerprint = Get-SideEffectFingerprint `
    -Database "phase2_production_baseline"
  Assert-Equal -Actual $upgradedFingerprint -Expected $baselineFingerprint `
    -Message "Phase 2 changed an out-of-scope operational domain"
  Invoke-SqlFile -Database "phase2_production_baseline" `
    -ContainerPath "/rehearsal/package/sql/postdeploy-assertions.sql" `
    -Quiet | Out-Null
  $sideEffectFingerprint = $upgradedFingerprint
  $scenarioResults.production_baseline_upgrade = "passed"

  Write-Host "BUILD frozen_68_template"
  Initialize-Database -Database "phase2_old68_template"
  Invoke-MigrationRange -Database "phase2_old68_template" -Names $frozenNames

  Write-Host "SCENARIO representative_legacy"
  Clone-Database -Template "phase2_old68_template" `
    -Database "phase2_representative_legacy"
  Invoke-SqlFile -Database "phase2_representative_legacy" `
    -ContainerPath "/rehearsal/package/sql/legacy-fixture.sql" `
    -Quiet | Out-Null
  $legacyBefore = Get-SideEffectFingerprint `
    -Database "phase2_representative_legacy"
  Invoke-MigrationRange -Database "phase2_representative_legacy" `
    -Names $phase2Names
  $legacyAfter = Get-SideEffectFingerprint `
    -Database "phase2_representative_legacy"
  Assert-Equal -Actual $legacyAfter -Expected $legacyBefore `
    -Message "Legacy correction changed data outside ai_prescreen"
  Invoke-SqlFile -Database "phase2_representative_legacy" `
    -ContainerPath "/rehearsal/package/sql/legacy-archive-assertions.sql" `
    -Quiet | Out-Null
  Invoke-SqlFile -Database "phase2_representative_legacy" `
    -ContainerPath "/rehearsal/package/sql/postdeploy-assertions.sql" `
    -Quiet | Out-Null
  $legacyEvidenceOutput = Invoke-Docker -Quiet -DockerArguments @(
    "exec", $ContainerName, "psql", "-X", "-qAt",
    "-v", "ON_ERROR_STOP=1", "-U", "postgres",
    "-d", "phase2_representative_legacy",
    "-c", @"
select jsonb_build_object(
  'source_rows', source_count,
  'archived_rows', archive_count,
  'verified_rows', (
    select count(*)
    from public.profile_review_agent_legacy_results archived
    where archived.archive_batch_id = batch.id
  ),
  'remaining_source_rows', (
    select count(*)
    from public.business_ai_profile_revisions
    where ai_prescreen is not null
  ),
  'source_digest', source_digest,
  'archive_digest', archive_digest,
  'verified', verified_at is not null,
  'completed', completed_at is not null
)::text
from public.profile_review_agent_legacy_archive_batches batch
where status = 'completed'
  and source_count = 4
order by completed_at desc, id
limit 1;
"@
  )
  $legacyArchiveEvidence = (
    @($legacyEvidenceOutput) |
      Where-Object { $_ -match '^\{' } |
      Select-Object -Last 1
  ) | ConvertFrom-Json
  if ($null -eq $legacyArchiveEvidence) {
    throw "Representative legacy archive evidence was not returned"
  }
  $scenarioResults.representative_legacy = "passed"

  Write-Host "SCENARIO no_legacy_and_repeat"
  Clone-Database -Template "phase2_old68_template" `
    -Database "phase2_no_legacy"
  $noLegacyBefore = Get-SideEffectFingerprint -Database "phase2_no_legacy"
  Invoke-MigrationRange -Database "phase2_no_legacy" -Names $phase2Names
  $noLegacyAfter = Get-SideEffectFingerprint -Database "phase2_no_legacy"
  Assert-Equal -Actual $noLegacyAfter -Expected $noLegacyBefore `
    -Message "No-legacy upgrade changed an out-of-scope operational domain"
  Invoke-SqlFile -Database "phase2_no_legacy" `
    -ContainerPath "/rehearsal/package/sql/no-legacy-assertions.sql" `
    -Quiet | Out-Null
  $batchCountBeforeOutput = Invoke-Docker -Quiet -DockerArguments @(
    "exec", $ContainerName, "psql", "-X", "-qAt",
    "-U", "postgres", "-d", "phase2_no_legacy",
    "-c", "select count(*) from public.profile_review_agent_legacy_archive_batches;"
  )
  $batchCountBefore = @($batchCountBeforeOutput) | Select-Object -Last 1
  foreach ($name in $phase2Names) {
    Invoke-RawMigration -Database "phase2_no_legacy" -FileName $name
  }
  $batchCountAfterOutput = Invoke-Docker -Quiet -DockerArguments @(
    "exec", $ContainerName, "psql", "-X", "-qAt",
    "-U", "postgres", "-d", "phase2_no_legacy",
    "-c", "select count(*) from public.profile_review_agent_legacy_archive_batches;"
  )
  $batchCountAfter = @($batchCountAfterOutput) | Select-Object -Last 1
  Assert-Equal -Actual $batchCountAfter -Expected $batchCountBefore `
    -Message "Raw Phase 2 repeat changed archive batch state"
  Assert-Equal `
    -Actual (Invoke-PendingMigrations `
      -Database "phase2_no_legacy" -Names $migrationNames) `
    -Expected 0 `
    -Message "History-aware repeat must have zero pending migrations"
  $noLegacyEvidenceOutput = Invoke-Docker -Quiet -DockerArguments @(
    "exec", $ContainerName, "psql", "-X", "-qAt",
    "-v", "ON_ERROR_STOP=1", "-U", "postgres",
    "-d", "phase2_no_legacy",
    "-c", @"
select jsonb_build_object(
  'source_rows', source_count,
  'archived_rows', archive_count,
  'archive_batches', (
    select count(*)
    from public.profile_review_agent_legacy_archive_batches
  ),
  'pending_migrations', 0,
  'raw_repeat_changed_batch_count', false
)::text
from public.profile_review_agent_legacy_archive_batches
where status = 'completed'
  and source_count = 0
order by completed_at desc, id
limit 1;
"@
  )
  $noLegacyEvidence = (
    @($noLegacyEvidenceOutput) |
      Where-Object { $_ -match '^\{' } |
      Select-Object -Last 1
  ) | ConvertFrom-Json
  if ($null -eq $noLegacyEvidence) {
    throw "No-legacy repeat evidence was not returned"
  }
  $scenarioResults.no_legacy_and_repeat = "passed"

  Write-Host "SCENARIO overlapping_multi_tenant_and_concurrency"
  Clone-Database -Template "phase2_old68_template" `
    -Database "phase2_multi_tenant"
  Invoke-MigrationRange -Database "phase2_multi_tenant" -Names $phase2Names
  Invoke-SqlFile -Database "phase2_multi_tenant" `
    -ContainerPath "/rehearsal/package/sql/postdeploy-assertions.sql" `
    -Quiet | Out-Null
  Invoke-SqlFile -Database "phase2_multi_tenant" `
    -ContainerPath "/rehearsal/tests/profile_review_agent_phase2.sql" `
    -Quiet | Out-Null
  $concurrencyProof = Invoke-TrueConcurrencyProof `
    -Database "phase2_multi_tenant"
  $concurrencyElapsedMs = $concurrencyProof.SkipLockedElapsedMs
  $gateCloseElapsedMs = $concurrencyProof.GateCloseElapsedMs
  $scenarioResults.overlapping_multi_tenant_and_concurrency = "passed"

  Write-Host "SCENARIO archive_sabotage_and_recovery"
  Clone-Database -Template "phase2_old68_template" `
    -Database "phase2_archive_sabotage"
  Invoke-SqlFile -Database "phase2_archive_sabotage" `
    -ContainerPath "/rehearsal/package/sql/legacy-fixture.sql" `
    -Quiet | Out-Null
  Invoke-MigrationRange -Database "phase2_archive_sabotage" `
    -Names ([string[]]$phase2Names[0..2])
  Invoke-SqlFile -Database "phase2_archive_sabotage" `
    -ContainerPath "/rehearsal/package/sql/install-archive-sabotage.sql" `
    -Quiet | Out-Null
  Invoke-ExpectedArchiveFailure -Database "phase2_archive_sabotage"
  Invoke-SqlFile -Database "phase2_archive_sabotage" `
    -ContainerPath "/rehearsal/package/sql/sabotage-failure-assertions.sql" `
    -Quiet | Out-Null
  $sabotageFailureOutput = Invoke-Docker -Quiet -DockerArguments @(
    "exec", $ContainerName, "psql", "-X", "-qAt",
    "-v", "ON_ERROR_STOP=1", "-U", "postgres",
    "-d", "phase2_archive_sabotage",
    "-c", @"
select jsonb_build_object(
  'source_rows_intact', (
    select count(*)
    from public.business_ai_profile_revisions
    where ai_prescreen is not null
  ),
  'archive_batches_after_failure', (
    select count(*)
    from public.profile_review_agent_legacy_archive_batches
  ),
  'archive_rows_after_failure', (
    select count(*)
    from public.profile_review_agent_legacy_results
  ),
  'failed_version_history_rows', (
    select count(*)
    from supabase_migrations.schema_migrations
    where version = '202607280006'
  )
)::text;
"@
  )
  $sabotageFailureEvidence = (
    @($sabotageFailureOutput) |
      Where-Object { $_ -match '^\{' } |
      Select-Object -Last 1
  ) | ConvertFrom-Json
  Invoke-SqlFile -Database "phase2_archive_sabotage" `
    -ContainerPath "/rehearsal/package/sql/remove-archive-sabotage.sql" `
    -Quiet | Out-Null
  Invoke-MigrationAtomic -Database "phase2_archive_sabotage" `
    -FileName $phase2Names[3]
  Invoke-SqlFile -Database "phase2_archive_sabotage" `
    -ContainerPath "/rehearsal/package/sql/legacy-archive-assertions.sql" `
    -Quiet | Out-Null
  Invoke-SqlFile -Database "phase2_archive_sabotage" `
    -ContainerPath "/rehearsal/package/sql/postdeploy-assertions.sql" `
    -Quiet | Out-Null
  $sabotageRecoveryOutput = Invoke-Docker -Quiet -DockerArguments @(
    "exec", $ContainerName, "psql", "-X", "-qAt",
    "-v", "ON_ERROR_STOP=1", "-U", "postgres",
    "-d", "phase2_archive_sabotage",
    "-c", @"
select jsonb_build_object(
  'source_rows', source_count,
  'archived_rows', archive_count,
  'remaining_source_rows', (
    select count(*)
    from public.business_ai_profile_revisions
    where ai_prescreen is not null
  ),
  'source_digest', source_digest,
  'archive_digest', archive_digest,
  'migration_history_rows', (
    select count(*)
    from supabase_migrations.schema_migrations
    where version = '202607280006'
  )
)::text
from public.profile_review_agent_legacy_archive_batches
where status = 'completed'
  and source_count = 4
order by completed_at desc, id
limit 1;
"@
  )
  $sabotageRecoveryEvidence = (
    @($sabotageRecoveryOutput) |
      Where-Object { $_ -match '^\{' } |
      Select-Object -Last 1
  ) | ConvertFrom-Json
  if ($null -eq $sabotageFailureEvidence -or
      $null -eq $sabotageRecoveryEvidence) {
    throw "Archive sabotage evidence was not returned"
  }
  $scenarioResults.archive_sabotage_and_recovery = "passed"

  $evidence = [ordered]@{
    generated_at_utc = [DateTime]::UtcNow.ToString("o")
    scope = "disposable-local-only"
    production_accessed = $false
    staging_accessed = $false
    persistent_supabase_project_accessed = $false
    image = $Image
    postgres_version = $postgresVersion
    migration_count = 72
    frozen_prefix_count = 68
    phase2_suffix_count = 4
    versions_unique = $true
    frozen_manifest_sha256 = (
      Get-FileHash -Algorithm SHA256 -LiteralPath $frozenManifestPath
    ).Hash.ToLowerInvariant()
    phase2_manifest_sha256 = (
      Get-FileHash -Algorithm SHA256 -LiteralPath $phase2ManifestPath
    ).Hash.ToLowerInvariant()
    phase2_migrations = @(
      $phase2Items | ForEach-Object {
        [ordered]@{
          name = $_.Name
          sha256 = $_.Hash
        }
      }
    )
    ordinal_positions = [ordered]@{
      subscription_status_preflight = 21
      unusual_email_preflight_0040 = 25
      observability_foundation = 26
      billing_write_lock = 68
      phase2_capability = 69
      phase2_foundation = 70
      legacy_archive_foundation = 71
      legacy_archive_execute = 72
    }
    database_shadow_gates_enabled_after_migration = 0
    automatic_agent_triggers_installed = 0
    created_agent_runs_after_migration = 0
    active_pro_catalog_rows = 0
    billing_writes_remained_locked = $true
    side_effect_fingerprint_sha256 = $sideEffectFingerprint
    skip_locked_session_b_elapsed_ms = $concurrencyElapsedMs
    gate_close_waited_for_claim_ms = $gateCloseElapsedMs
    archive_sabotage_failed_before_clear = $true
    archive_sabotage_forward_retry_passed = $true
    representative_legacy_archive = $legacyArchiveEvidence
    no_legacy_repeat = $noLegacyEvidence
    sabotage_failure_rollback = $sabotageFailureEvidence
    sabotage_forward_recovery = $sabotageRecoveryEvidence
    focused_database_assertions = 102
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

  Write-Host "PHASE2_REHEARSAL_OK postgres=$postgresVersion migrations=72 assertions=102"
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
