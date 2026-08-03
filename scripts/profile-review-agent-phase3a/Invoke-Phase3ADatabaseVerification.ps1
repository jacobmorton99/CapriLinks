[CmdletBinding()]
param(
  [string]$ContainerName = "caprilinks-profile-review-phase3a-$PID",
  [string]$Image = "public.ecr.aws/supabase/postgres@sha256:9faa7279bcf1fd6834e65dc876b11e39cb53030bcb3d653beb7e5668200acbb5",
  [string]$EvidencePath = ""
)

$ErrorActionPreference = "Stop"
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$migrationsRoot = Join-Path $projectRoot "supabase\migrations"
$phase2Root = Join-Path $projectRoot "scripts\profile-review-agent-phase2"
$phase2TestPath = Join-Path $projectRoot "supabase\tests\profile_review_agent_phase2.sql"
$frozenManifestPath = Join-Path $phase2Root "frozen-68-migration-order.sha256"
$phase2ManifestPath = Join-Path $phase2Root "phase2-migration-order.sha256"
$phase3aManifestPath = Join-Path $PSScriptRoot "phase3a-migration-order.sha256"
$containerCreated = $false
$ephemeralPassword = [Guid]::NewGuid().ToString("N")

if ($ContainerName -notmatch '^caprilinks-profile-review-phase3a-[A-Za-z0-9_.-]+$') {
  throw "ContainerName must use the caprilinks-profile-review-phase3a- prefix and safe characters"
}

if ([string]::IsNullOrWhiteSpace($EvidencePath)) {
  $EvidencePath = Join-Path $projectRoot `
    "artifacts\profile-review-agent-phase3a\postgres17-verification-result.json"
}

function Invoke-Docker {
  param([Parameter(Mandatory)][string[]]$DockerArguments, [switch]$Quiet, [switch]$AllowFailure)
  $output = & docker @DockerArguments
  if ($LASTEXITCODE -ne 0 -and -not $AllowFailure) {
    throw "docker $($DockerArguments -join ' ') failed with exit code $LASTEXITCODE"
  }
  if (-not $Quiet) { $output | ForEach-Object { Write-Host $_ } }
  return @($output)
}

function Invoke-SqlFileCapturingStderr {
  # PowerShell 5.1 wraps a native command's stderr lines in NativeCommandError
  # objects when redirected with 2>&1 directly, even on success. Doing the
  # merge inside the container's own shell avoids that entirely: from
  # PowerShell's perspective this is a single native command producing only
  # stdout, so both the pgTAP "not ok" result rows and the psql client's own
  # fatal "ERROR: ..." text land in the same captured output untouched.
  param([Parameter(Mandatory)][string]$Database, [Parameter(Mandatory)][string]$ContainerPath)
  $shellCommand = "psql -X -v ON_ERROR_STOP=1 -U postgres -d $Database -f $ContainerPath 2>&1"
  return Invoke-Docker -Quiet -AllowFailure -DockerArguments @(
    "exec", $ContainerName, "sh", "-c", $shellCommand
  )
}

function Read-MigrationManifest {
  param([Parameter(Mandatory)][string]$Path, [Parameter(Mandatory)][int]$ExpectedCount)
  if (-not (Test-Path -LiteralPath $Path)) { throw "Migration manifest is missing: $Path" }
  $items = @(
    Get-Content -LiteralPath $Path |
      Where-Object { $_ -and -not $_.StartsWith("#") } |
      ForEach-Object {
        $parts = $_ -split "\|", 2
        if ($parts.Count -ne 2) { throw "Invalid migration manifest line in ${Path}: $_" }
        [pscustomobject]@{ Name = $parts[0]; Hash = $parts[1].ToLowerInvariant() }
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
    [Parameter(Mandatory)][object[]]$Phase2Items,
    [Parameter(Mandatory)][object[]]$Phase3AItems
  )
  $repositoryNames = [string[]](
    Get-ChildItem -LiteralPath $migrationsRoot -Filter "*.sql" | ForEach-Object { $_.Name }
  )
  [Array]::Sort($repositoryNames, [StringComparer]::Ordinal)

  $expectedNames = [string[]]@(
    @($FrozenItems | ForEach-Object { $_.Name }) +
    @($Phase2Items | ForEach-Object { $_.Name }) +
    @($Phase3AItems | ForEach-Object { $_.Name })
  )

  if ($repositoryNames.Count -ne 73) {
    throw "Expected exactly 73 migrations; found $($repositoryNames.Count)"
  }
  for ($index = 0; $index -lt 73; $index++) {
    if (-not [StringComparer]::Ordinal.Equals($repositoryNames[$index], $expectedNames[$index])) {
      throw "Migration order mismatch at position $($index + 1): expected $($expectedNames[$index]), found $($repositoryNames[$index])"
    }
  }
  if ($repositoryNames[72] -ne "202607280007_profile_review_agent_runtime_safety_corrections.sql") {
    throw "The Phase 3A corrective migration is not at ordinal position 73"
  }

  foreach ($item in @($FrozenItems) + @($Phase2Items) + @($Phase3AItems)) {
    $path = Join-Path $migrationsRoot $item.Name
    if (-not (Test-Path -LiteralPath $path)) { throw "Manifest migration is missing: $($item.Name)" }
    $actualHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $path).Hash.ToLowerInvariant()
    if ($actualHash -ne $item.Hash) {
      throw "SHA-256 mismatch for $($item.Name): expected $($item.Hash), found $actualHash"
    }
  }
  return $repositoryNames
}

function New-RehearsalDatabase {
  param([Parameter(Mandatory)][string]$Database)
  Invoke-Docker -Quiet -DockerArguments @("exec", $ContainerName, "createdb", "-U", "postgres", "-T", "template0", $Database) | Out-Null
  Invoke-Docker -Quiet -DockerArguments @(
    "exec", $ContainerName, "pg_restore", "-U", "postgres", "-d", $Database,
    "--no-owner", "--no-privileges", "/tmp/supabase-system-schema.dump"
  ) | Out-Null
  $historySql = @"
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (
  version text primary key, statements text[], name text
);
"@
  Invoke-Docker -Quiet -DockerArguments @(
    "exec", $ContainerName, "psql", "-X", "-q", "-v", "ON_ERROR_STOP=1",
    "-U", "postgres", "-d", $Database, "-c", $historySql
  ) | Out-Null
}

function Invoke-MigrationsAtomic {
  param([Parameter(Mandatory)][string]$Database, [Parameter(Mandatory)][string[]]$FileNames)
  foreach ($name in $FileNames) {
    $stem = [IO.Path]::GetFileNameWithoutExtension($name)
    $parts = $stem -split "_", 2
    if ($parts.Count -ne 2 -or $parts[0] -notmatch '^\d+$') { throw "Invalid migration filename: $name" }
    $historySql = "insert into supabase_migrations.schema_migrations(version, name, statements) values ('$($parts[0])', '$($parts[1])', array[]::text[]);"
    Write-Host "APPLY database=$Database file=$name"
    Invoke-Docker -Quiet -DockerArguments @(
      "exec", $ContainerName, "psql", "-X", "-q", "-v", "ON_ERROR_STOP=1", "--single-transaction",
      "-U", "postgres", "-d", $Database, "-f", "/rehearsal/migrations/$name", "-c", $historySql
    ) | Out-Null
  }
}

function Invoke-SqlFile {
  param(
    [Parameter(Mandatory)][string]$Database,
    [Parameter(Mandatory)][string]$ContainerPath,
    [switch]$TuplesOnly, [switch]$Quiet, [switch]$AllowFailure
  )
  Write-Host "SQL database=$Database file=$ContainerPath"
  $arguments = @("exec", $ContainerName, "psql", "-X", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", $Database)
  if ($TuplesOnly) { $arguments += @("-qAt") }
  $arguments += @("-f", $ContainerPath)
  return Invoke-Docker -DockerArguments $arguments -Quiet:$Quiet -AllowFailure:$AllowFailure
}

function Get-Fingerprint {
  param([Parameter(Mandatory)][string]$Database)
  $output = Invoke-SqlFile -Database $Database -ContainerPath "/rehearsal/phase3a/sql/fingerprint.sql" -TuplesOnly -Quiet
  $fingerprint = @($output | Where-Object { $_ -match '^[0-9a-f]{64}$' }) | Select-Object -Last 1
  if (-not $fingerprint) { throw "Could not obtain the Phase 3A side-effect fingerprint" }
  return $fingerprint
}

function Invoke-ConcurrentFenceProof {
  param([Parameter(Mandatory)][string]$Database)

  $fenceJob = Start-Job -ArgumentList $ContainerName, $Database -ScriptBlock {
    param($JobContainer, $JobDatabase)
    $jobOutput = & docker exec $JobContainer psql -X -qAt -v ON_ERROR_STOP=1 -U postgres -d $JobDatabase `
      -f "/rehearsal/phase3a/sql/concurrency-fence-a.sql" 2>&1
    if ($LASTEXITCODE -ne 0) { throw ($jobOutput -join "`n") }
    return @($jobOutput)
  }

  try {
    $ready = $false
    for ($attempt = 0; $attempt -lt 40; $attempt++) {
      $activity = Invoke-Docker -Quiet -DockerArguments @(
        "exec", $ContainerName, "psql", "-X", "-qAt", "-U", "postgres", "-d", $Database,
        "-c", "select count(*) from pg_stat_activity where application_name = 'phase3a-fence-a' and state = 'active' and query ilike '%pg_sleep%';"
      )
      if ((@($activity) | Select-Object -Last 1) -eq "1") { $ready = $true; break }
      Start-Sleep -Milliseconds 200
    }
    if (-not $ready) {
      $earlyOutput = @(Receive-Job -Job $fenceJob -Keep -ErrorAction SilentlyContinue)
      throw "Phase 3A fence session A did not reach its lock-holding wait; state=$($fenceJob.State); output=$($earlyOutput -join ' ')"
    }

    $stopwatch = [Diagnostics.Stopwatch]::StartNew()
    Invoke-Docker -Quiet -DockerArguments @(
      "exec", $ContainerName, "psql", "-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", $Database,
      "-f", "/rehearsal/phase3a/sql/concurrency-fence-b.sql"
    ) | Out-Null
    $stopwatch.Stop()

    if ($stopwatch.ElapsedMilliseconds -lt 1500) {
      throw "Session B did not block on the same-run provider-dispatch fence (elapsed $($stopwatch.ElapsedMilliseconds) ms)"
    }

    $completedJob = Wait-Job -Job $fenceJob -Timeout 30
    if (-not $completedJob -or $fenceJob.State -ne "Completed") { throw "Phase 3A fence session A did not complete" }
    Receive-Job -Job $fenceJob -ErrorAction Stop | ForEach-Object { Write-Host $_ }

    $results = Invoke-Docker -Quiet -DockerArguments @(
      "exec", $ContainerName, "psql", "-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", $Database,
      "-c", "select key || '=' || value from phase3a_rehearsal.state where key in ('fence_a','fence_b') order by key;"
    )
    $resultText = ($results -join "`n")
    if ($resultText -notmatch 'fence_a=[0-9a-f-]{36}' -or $resultText -notmatch 'fence_b=NULL') {
      throw "Concurrent fence acquisition did not yield exactly one winning token: $resultText"
    }

    return $stopwatch.ElapsedMilliseconds
  }
  finally {
    if ($fenceJob.State -eq "Running") { Stop-Job -Job $fenceJob }
    Remove-Job -Job $fenceJob -Force -ErrorAction SilentlyContinue
  }
}

$frozenItems = @(Read-MigrationManifest -Path $frozenManifestPath -ExpectedCount 68)
$phase2Items = @(Read-MigrationManifest -Path $phase2ManifestPath -ExpectedCount 4)
$phase3aItems = @(Read-MigrationManifest -Path $phase3aManifestPath -ExpectedCount 1)
$migrationNames = [string[]](
  Assert-MigrationInventory -FrozenItems $frozenItems -Phase2Items $phase2Items -Phase3AItems $phase3aItems
)
$prefix72Names = [string[]]($migrationNames[0..71])

$scenarioResults = [ordered]@{}
$postgresVersion = $null
$fingerprintBefore = $null
$fingerprintAfter = $null
$fenceBlockedElapsedMs = $null
$finalSummary = $null

try {
  & docker info --format "{{.ServerVersion}}" | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "Docker is unavailable" }

  $existing = & docker ps -a --filter "name=^/$ContainerName$" --format "{{.Names}}"
  if ($LASTEXITCODE -ne 0) { throw "Could not inspect the exact Phase 3A container name" }
  if ($existing) { throw "Container '$ContainerName' already exists; choose a unique name" }

  Invoke-Docker -Quiet -DockerArguments @(
    "run", "--detach", "--pull", "never", "--network", "none", "--name", $ContainerName,
    "--label", "caprilinks.scope=profile-review-phase3a-verification",
    "-e", "POSTGRES_PASSWORD=$ephemeralPassword", $Image
  ) | Out-Null
  $containerCreated = $true

  $health = ""
  for ($attempt = 0; $attempt -lt 45; $attempt++) {
    $healthOutput = Invoke-Docker -Quiet -DockerArguments @(
      "inspect", "--format", "{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}", $ContainerName
    )
    $health = @($healthOutput) | Select-Object -Last 1
    if ($health -eq "healthy") { break }
    Start-Sleep -Seconds 1
  }
  if ($health -ne "healthy") { throw "Disposable PostgreSQL 17 container did not become healthy" }

  Invoke-Docker -Quiet -DockerArguments @(
    "exec", $ContainerName, "mkdir", "-p", "/rehearsal/migrations", "/rehearsal/phase2", "/rehearsal/phase3a/sql", "/rehearsal/tests"
  ) | Out-Null
  Invoke-Docker -Quiet -DockerArguments @("cp", "$migrationsRoot\.", "${ContainerName}:/rehearsal/migrations") | Out-Null
  Invoke-Docker -Quiet -DockerArguments @("cp", "$phase2Root\.", "${ContainerName}:/rehearsal/phase2") | Out-Null
  Invoke-Docker -Quiet -DockerArguments @("cp", "$PSScriptRoot\sql\.", "${ContainerName}:/rehearsal/phase3a/sql") | Out-Null
  Invoke-Docker -Quiet -DockerArguments @("cp", $phase2TestPath, "${ContainerName}:/rehearsal/tests/profile_review_agent_phase2.sql") | Out-Null

  Invoke-Docker -Quiet -DockerArguments @(
    "exec", $ContainerName, "pg_dump", "-U", "postgres", "-d", "postgres", "--schema-only", "-Fc",
    "-f", "/tmp/supabase-system-schema.dump"
  ) | Out-Null

  $versionOutput = Invoke-Docker -Quiet -DockerArguments @(
    "exec", $ContainerName, "psql", "-X", "-qAt", "-U", "postgres", "-d", "postgres",
    "-c", "select current_setting('server_version');"
  )
  $postgresVersion = @($versionOutput) | Select-Object -Last 1
  if ($postgresVersion -notmatch '^17\.') { throw "Pinned container is not PostgreSQL 17: $postgresVersion" }

  # Scenario 1: reconfirm the frozen 72-migration prefix is untouched and its
  # Phase 2 pgTAP contract still passes 102/102 before migration 007 exists.
  Write-Host "SCENARIO baseline_72_migration_regression"
  $baselineDb = "phase3a_baseline_72"
  New-RehearsalDatabase -Database $baselineDb
  Invoke-MigrationsAtomic -Database $baselineDb -FileNames $prefix72Names
  $baselineTap = Invoke-SqlFile -Database $baselineDb -ContainerPath "/rehearsal/tests/profile_review_agent_phase2.sql" -Quiet
  $baselineTapText = $baselineTap -join "`n"
  if ($baselineTapText -match '(?m)^\s*not ok\b' -or $baselineTapText -match 'Looks like you failed' -or $baselineTapText -notmatch '1\.\.102') {
    throw "Phase 2 pgTAP regression suite did not pass all 102 assertions at the unmodified 72-migration prefix"
  }
  $scenarioResults.baseline_72_migration_phase2_pgtap_102_of_102 = "passed"

  # Scenario 2: apply the exact 73-migration package and prove the historical
  # Phase 2 pgTAP suite's deviation is fully explained by the two documented
  # Blocker 2/3 corrections (retired unfenced entrypoints, unlocked rerun),
  # not an unexplained regression.
  Write-Host "SCENARIO exact_73_migration_apply"
  $database = "phase3a_profile_review"
  New-RehearsalDatabase -Database $database
  Invoke-MigrationsAtomic -Database $database -FileNames $migrationNames
  $historyCount = Invoke-Docker -Quiet -DockerArguments @(
    "exec", $ContainerName, "psql", "-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", $database,
    "-c", "select count(*) from supabase_migrations.schema_migrations;"
  )
  if ((@($historyCount) | Select-Object -Last 1) -ne "73") { throw "Disposable database did not record exactly 73 migrations" }
  Invoke-SqlFile -Database $database -ContainerPath "/rehearsal/phase3a/sql/postdeploy-assertions.sql" -Quiet | Out-Null
  $scenarioResults.exact_73_migration_apply = "passed"

  Write-Host "SQL database=$database file=/rehearsal/tests/profile_review_agent_phase2.sql (failure-tolerant capture)"
  $post007Tap = Invoke-SqlFileCapturingStderr -Database $database -ContainerPath "/rehearsal/tests/profile_review_agent_phase2.sql"
  $post007TapText = $post007Tap -join "`n"
  $expectedNotOk = @(33, 47, 58, 63, 64, 65)
  $observedNotOk = @(
    [regex]::Matches($post007TapText, '(?m)^\s*not ok (\d+)') |
      ForEach-Object { [int]$_.Groups[1].Value }
  ) | Sort-Object -Unique
  if (@(Compare-Object -ReferenceObject $expectedNotOk -DifferenceObject $observedNotOk -SyncWindow 0).Count -ne 0) {
    throw "Post-migration-007 pgTAP deviation did not match the exactly-expected six retired-entrypoint assertions (33,47,58,63,64,65); observed: $($observedNotOk -join ',')"
  }
  if ($post007TapText -notmatch 'permission denied for function mark_profile_review_agent_provider_started') {
    throw "Post-migration-007 pgTAP run did not hit the expected retired-entrypoint permission boundary"
  }
  $scenarioResults.phase2_pgtap_deviation_fully_explained_by_migration_007 = "passed"

  # Scenario 3: Blocker 1 — atomic submit+enqueue, including rollback-on-failure.
  Write-Host "SCENARIO atomic_submit_and_enqueue"
  Invoke-SqlFile -Database $database -ContainerPath "/rehearsal/phase3a/sql/fixture.sql" -Quiet | Out-Null
  $fingerprintBefore = Get-Fingerprint -Database $database
  Invoke-SqlFile -Database $database -ContainerPath "/rehearsal/phase3a/sql/submit-enqueue.sql" -Quiet | Out-Null
  $scenarioResults.atomic_submit_and_enqueue = "passed"

  Invoke-SqlFile -Database $database -ContainerPath "/rehearsal/phase3a/sql/queue-claim.sql" -Quiet | Out-Null

  # Scenario 4: Blocker 2 — one-shot provider-dispatch fence under real
  # two-session concurrency.
  Write-Host "SCENARIO one_shot_provider_dispatch_fence"
  $fenceBlockedElapsedMs = Invoke-ConcurrentFenceProof -Database $database
  $scenarioResults.one_shot_provider_dispatch_fence_concurrency = "passed"

  # Scenario 5: Blocker 2b — database gate recheck at completion.
  Write-Host "SCENARIO database_gate_recheck_at_completion"
  Invoke-SqlFile -Database $database -ContainerPath "/rehearsal/phase3a/sql/gate-recheck-at-completion.sql" -Quiet | Out-Null
  $scenarioResults.database_gate_recheck_at_completion = "passed"

  # Scenario 6: Blocker 4 — input frozen from the submitted revision.
  Write-Host "SCENARIO mutable_business_name_guard"
  Invoke-SqlFile -Database $database -ContainerPath "/rehearsal/phase3a/sql/mutable-name-guard.sql" -Quiet | Out-Null
  $scenarioResults.mutable_business_name_guard = "passed"

  # Scenario 7: Blocker 5 — actual-model/provider identity persisted on failure.
  Write-Host "SCENARIO actual_model_persisted_on_failure"
  Invoke-SqlFile -Database $database -ContainerPath "/rehearsal/phase3a/sql/actual-model-on-failure.sql" -Quiet | Out-Null
  $scenarioResults.actual_model_persisted_on_failure = "passed"

  # Scenario 8: Blocker 3 — manual rerun reachability, authorization, and the
  # terminal-parent guard.
  Write-Host "SCENARIO manual_rerun_authorization"
  Invoke-SqlFile -Database $database -ContainerPath "/rehearsal/phase3a/sql/manual-rerun.sql" -Quiet | Out-Null
  $scenarioResults.manual_rerun_authorization = "passed"

  Invoke-SqlFile -Database $database -ContainerPath "/rehearsal/phase3a/sql/cleanup-terminal-state.sql" -Quiet | Out-Null

  $fingerprintAfter = Get-Fingerprint -Database $database
  if ($fingerprintAfter -ne $fingerprintBefore) {
    throw "Phase 3A changed an out-of-scope public/auth table"
  }
  $scenarioResults.out_of_scope_side_effect_fingerprint = "passed"

  $finalOutput = Invoke-SqlFile -Database $database -ContainerPath "/rehearsal/phase3a/sql/final-assertions.sql" -TuplesOnly -Quiet
  $summaryLine = @($finalOutput | ForEach-Object { $_.Trim() } | Where-Object { $_ -match '^\{' }) | Select-Object -First 1
  if (-not $summaryLine) { throw "Phase 3A final assertions did not return a JSON summary" }
  $finalSummary = $summaryLine | ConvertFrom-Json
  $scenarioResults.final_boundary_assertions = "passed"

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
    migration_count = 73
    frozen_prefix_count = 68
    phase2_suffix_count = 4
    phase3a_suffix_count = 1
    versions_unique = $true
    manifests_reused_without_modification = $true
    frozen_manifest_sha256 = (Get-FileHash -Algorithm SHA256 -LiteralPath $frozenManifestPath).Hash.ToLowerInvariant()
    phase2_manifest_sha256 = (Get-FileHash -Algorithm SHA256 -LiteralPath $phase2ManifestPath).Hash.ToLowerInvariant()
    phase3a_manifest_sha256 = (Get-FileHash -Algorithm SHA256 -LiteralPath $phase3aManifestPath).Hash.ToLowerInvariant()
    baseline_72_migration_phase2_pgtap_assertions = 102
    post_migration_007_pgtap_expected_deviations = $expectedNotOk
    post_migration_007_pgtap_observed_deviations = $observedNotOk
    public_table_inventory_count = 76
    permitted_agent_table_count = 8
    fingerprinted_out_of_scope_public_table_count = 65
    side_effect_fingerprint_before_sha256 = $fingerprintBefore
    side_effect_fingerprint_after_sha256 = $fingerprintAfter
    side_effect_fingerprint_matched = ($fingerprintBefore -eq $fingerprintAfter)
    fence_session_b_blocked_elapsed_ms = $fenceBlockedElapsedMs
    database_shadow_gates_enabled_after_verification = [int]$finalSummary.enabled_database_gates
    billing_writes_remained_locked = [bool]$finalSummary.billing_writes_remained_locked
    active_pro_rows = [int]$finalSummary.active_pro_rows
    manual_rerun_grant_present = [bool]$finalSummary.manual_rerun_grant_present
    retired_unfenced_entrypoints_locked = [bool]$finalSummary.retired_unfenced_entrypoints_locked
    phase3a_runs_total = [int]$finalSummary.phase3a_runs_total
    phase3a_runs_succeeded = [int]$finalSummary.phase3a_runs_succeeded
    phase3a_runs_failed = [int]$finalSummary.phase3a_runs_failed
    phase3a_manual_reruns_queued = [int]$finalSummary.phase3a_manual_reruns_queued
    scenarios = $scenarioResults
    result = "passed"
  }

  $evidenceDirectory = Split-Path -Parent $EvidencePath
  if (-not (Test-Path -LiteralPath $evidenceDirectory)) { [IO.Directory]::CreateDirectory($evidenceDirectory) | Out-Null }
  [IO.File]::WriteAllText(
    $EvidencePath,
    ($evidence | ConvertTo-Json -Depth 8) + [Environment]::NewLine,
    [Text.UTF8Encoding]::new($false)
  )

  Write-Host "PHASE3A_DATABASE_VERIFICATION_OK postgres=$postgresVersion migrations=73 provider_calls=0"
  Write-Host "EVIDENCE $EvidencePath"
}
finally {
  if ($containerCreated) {
    & docker rm -f $ContainerName | Out-Null
    if ($LASTEXITCODE -ne 0) { Write-Warning "Could not remove exact disposable container '$ContainerName'" }
  }
}
